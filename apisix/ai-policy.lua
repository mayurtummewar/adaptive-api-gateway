return function(conf, ctx)
    local core = require("apisix.core")
    local http = require("resty.http")
    local max_inspected_bytes = 16384
    local args = ngx.var.args or ""
    local uri = ngx.var.uri or "/"
    local path = string.gsub(uri, "^/api", "")
    local query_args = ngx.req.get_uri_args()
    local catalog_query_keys = {
        search = true,
        category = true,
        min_price = true,
        max_price = true,
        page = true,
        page_size = true,
        sort = true
    }
    local is_catalog_listing = uri == "/api/products"
    local query_count = 0
    for key in pairs(query_args) do
        if not is_catalog_listing or not catalog_query_keys[key] then
            query_count = query_count + 1
        end
    end
    local headers = ngx.req.get_headers()
    local header_count = 0
    for _ in pairs(headers) do
        header_count = header_count + 1
    end

    ngx.req.read_body()
    local body = ngx.req.get_body_data() or ""
    local body_file = ngx.req.get_body_file()
    if body == "" and body_file then
        local file, file_err = io.open(body_file, "rb")
        if not file then
            ngx.log(ngx.ERR, "Cannot inspect request body: ", file_err or "unknown error")
            return ngx.exit(503)
        end
        body = file:read(max_inspected_bytes + 1) or ""
        file:close()
    end
    if #body + #args + #uri + 16 > max_inspected_bytes then
        ngx.status = 413
        ngx.say("Request exceeds the AI inspection limit")
        return ngx.exit(413)
    end

    local function redact_sensitive(value)
        if type(value) ~= "table" then
            return value
        end
        local redacted = {}
        for key, item in pairs(value) do
            local normalized_key = string.lower(tostring(key))
            if string.find(normalized_key, "password", 1, true)
                or string.find(normalized_key, "token", 1, true)
                or string.find(normalized_key, "secret", 1, true)
                or string.find(normalized_key, "authorization", 1, true)
                or string.find(normalized_key, "email", 1, true) then
                redacted[key] = "[REDACTED]"
            else
                redacted[key] = redact_sensitive(item)
            end
        end
        return redacted
    end

    local is_auth_route = string.find(uri, "^/api/auth/") ~= nil
    local body_for_model = body
    if body ~= "" then
        local decoded_body = core.json.decode(body)
        if type(decoded_body) == "table" then
            local encoded_body = core.json.encode(redact_sensitive(decoded_body))
            if encoded_body then
                body_for_model = encoded_body
            elseif is_auth_route then
                body_for_model = ""
            end
        elseif is_auth_route then
            body_for_model = ""
        end
    end
    local query_for_model = is_auth_route and "" or args
    local request_text = table.concat({
        ngx.req.get_method(),
        uri,
        query_for_model,
        body_for_model
    }, "\n")
    local user_agent = headers["user-agent"] or ""
    local traffic = ngx.shared.ai_traffic
    if not traffic then
        ngx.log(ngx.ERR, "AI traffic counter dictionary is not configured")
        return ngx.exit(503)
    end
    local client_key = ngx.var.remote_addr or "unknown"
    local now = ngx.now()
    local request_count, count_err = traffic:incr("count:" .. client_key, 1, 0, 10)
    if not request_count then
        ngx.log(ngx.ERR, "Cannot update AI request counter: ", count_err or "unknown error")
        return ngx.exit(503)
    end
    local previous_request_time = traffic:get("last:" .. client_key)
    local interarrival_ms = 0
    if previous_request_time then
        interarrival_ms = math.max(0, (now - previous_request_time) * 1000)
    end
    local time_saved, time_err = traffic:set("last:" .. client_key, now, 60)
    if not time_saved then
        ngx.log(ngx.ERR, "Cannot update AI request timestamp: ", time_err or "unknown error")
        return ngx.exit(503)
    end

    local payload = core.json.encode({
        path_length = #path,
        query_length = #args,
        query_param_count = query_count,
        header_count = math.min(header_count, 8),
        user_agent_length = #user_agent,
        request_body_bytes = #body,
        interarrival_ms = interarrival_ms,
        requests_last_10s = request_count,
        request_text = request_text
    })
    local client = http.new()
    client:set_timeout(1000)
    local response, err = client:request_uri("http://ai-engine:8000/score", {
        method = "POST",
        body = payload,
        headers = { ["Content-Type"] = "application/json" }
    })
    if not response then
        ngx.log(ngx.ERR, "AI security service unavailable: ", err or "unknown error")
        return ngx.exit(503)
    end
    if response.status ~= 200 then
        ngx.log(ngx.ERR, "AI security service returned status ", response.status)
        return ngx.exit(503)
    end
    local decision, decode_err = core.json.decode(response.body)
    if not decision then
        ngx.log(ngx.ERR, "Invalid AI security response: ", decode_err or "unknown error")
        return ngx.exit(503)
    end
    ngx.header["X-AI-Decision"] = decision.decision
    ngx.header["X-AI-Score"] = tostring(decision.suspicious_probability or "")
    if decision.decision == "BLOCK" then
        ngx.status = 403
        ngx.say("Request blocked by AI security policy")
        return ngx.exit(403)
    end
    if decision.decision == "RATE LIMIT" then
        ngx.header["Retry-After"] = "10"
        ngx.status = 429
        ngx.say("Request rate limited by AI security policy")
        return ngx.exit(429)
    end
end
