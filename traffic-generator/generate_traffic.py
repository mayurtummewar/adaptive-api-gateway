import json
import os
import random
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, deque
from pathlib import Path
from uuid import uuid4


GATEWAY = os.getenv("TRAFFIC_GATEWAY", "http://127.0.0.1:9081")
OUTPUT = Path(__file__).parent / "traffic_dataset.jsonl"
USER_AGENT = "AdaptiveGatewayTrafficGenerator/1.0"
SENSITIVE_KEYS = ("password", "token", "secret", "authorization", "email")
CATALOG_QUERY_KEYS = {
    "search",
    "category",
    "min_price",
    "max_price",
    "page",
    "page_size",
    "sort",
}
random.seed(42)
recent_requests = deque()
previous_request_time = None


def redact(value):
    if isinstance(value, dict):
        return {
            key: "[REDACTED]" if any(part in key.lower() for part in SENSITIVE_KEYS)
            else redact(item)
            for key, item in value.items()
        }
    if isinstance(value, list):
        return [redact(item) for item in value]
    return value


def parse_response(raw_body):
    text = raw_body.decode("utf-8", errors="replace")
    try:
        return json.loads(text)
    except (json.JSONDecodeError, TypeError):
        return text[:16_384]


def send_request(
    method,
    path,
    *,
    scenario,
    label="normal",
    expected_action="ALLOW",
    expected_status=None,
    params=None,
    body=None,
    token=None,
):
    global previous_request_time

    now = time.monotonic()
    interarrival_ms = (
        0.0 if previous_request_time is None
        else (now - previous_request_time) * 1000
    )
    previous_request_time = now
    while recent_requests and now - recent_requests[0] > 10:
        recent_requests.popleft()
    recent_requests.append(now)

    query = urllib.parse.urlencode(params or {}, doseq=True)
    url = f"{GATEWAY}{path}"
    if query:
        url = f"{url}?{query}"

    headers = {
        "Accept": "application/json",
        "User-Agent": USER_AGENT,
    }
    body_bytes = None
    if body is not None:
        body_bytes = json.dumps(body, separators=(",", ":")).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = urllib.request.Request(url, data=body_bytes, headers=headers, method=method)
    started_at = time.monotonic()
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            status = response.status
            response_headers = response.headers
            response_bytes = response.read()
    except urllib.error.HTTPError as error:
        status = error.code
        response_headers = error.headers
        response_bytes = error.read()
    except (urllib.error.URLError, TimeoutError) as error:
        raise RuntimeError(f"{method} {path} could not reach the gateway: {error}") from error

    latency_ms = round((time.monotonic() - started_at) * 1000, 2)
    response_payload = parse_response(response_bytes)
    safe_request_body = redact(body) if body is not None else None
    safe_request_body_text = (
        json.dumps(safe_request_body, separators=(",", ":"), sort_keys=True)
        if safe_request_body is not None
        else ""
    )
    request_text = "\n".join(
        part for part in (method, path, query, safe_request_body_text) if part
    )
    query_param_count = sum(
        1
        for key in (params or {})
        if path != "/api/products" or key not in CATALOG_QUERY_KEYS
    )
    backend_path = path[4:] if path.startswith("/api/") else path
    record = {
        "scenario": scenario,
        "label": label,
        "expected_action": expected_action,
        "expected_status": expected_status,
        "features": {
            "path_length": len(backend_path),
            "query_length": len(query),
            "query_param_count": query_param_count,
            "header_count": len(headers) + 1,
            "user_agent_length": len(USER_AGENT),
            "request_body_bytes": len(body_bytes or b""),
            "interarrival_ms": round(interarrival_ms, 2),
            "requests_last_10s": len(recent_requests),
            "request_text": request_text[:16_384],
        },
        "request": {
            "method": method,
            "path": path,
            "query": query,
            "body": safe_request_body,
        },
        "response": {
            "status": status,
            "body": redact(response_payload),
            "latency_ms": latency_ms,
            "body_bytes": len(response_bytes),
            "gateway_decision": response_headers.get("X-AI-Decision"),
        },
    }
    records.append(record)
    return status, response_payload


records = []


def expect_status(status, expected, scenario):
    if status != expected:
        raise RuntimeError(
            f"{scenario}: expected HTTP {expected}, received HTTP {status}"
        )


def generate_catalog_traffic():
    catalog_cases = [
        ("/api/products", {"page": 1, "page_size": 5}),
        ("/api/products", {"search": "canvas"}),
        ("/api/products", {"search": "water bottle"}),
        ("/api/products", {"search": "desk lamp"}),
        ("/api/products", {"category": "Clothing"}),
        ("/api/products", {"category": "Electronics"}),
        ("/api/products", {"min_price": "500", "max_price": "1500"}),
        ("/api/products", {"sort": "price-asc", "page": 1}),
        ("/api/products", {"sort": "price-desc", "page_size": 3}),
        ("/api/products", {"search": "umbrella", "category": "Accessories"}),
        ("/api/products/facets", {}),
    ]
    first_page = None
    for index in range(18):
        path, params = catalog_cases[index % len(catalog_cases)]
        status, payload = send_request(
            "GET",
            path,
            scenario="catalog_browse",
            expected_status=200,
            params=params,
        )
        expect_status(status, 200, "catalog_browse")
        if path == "/api/products" and first_page is None and isinstance(payload, dict):
            first_page = payload
        # Keep ordinary browsing below the gateway's six-request burst limit.
        time.sleep(random.uniform(1.7, 2.1))

    if first_page and first_page.get("items"):
        product_id = first_page["items"][0]["id"]
        status, _ = send_request(
            "GET",
            f"/api/products/{product_id}",
            scenario="product_detail",
            expected_status=200,
        )
        expect_status(status, 200, "product_detail")

    status, _ = send_request(
        "GET",
        "/api/products/999999999",
        scenario="ordinary_not_found",
        expected_status=404,
    )
    expect_status(status, 404, "ordinary_not_found")
    status, _ = send_request(
        "GET",
        "/api/products",
        scenario="ordinary_validation_error",
        expected_status=422,
        params={"page": 0},
    )
    expect_status(status, 422, "ordinary_validation_error")


def generate_customer_flow():
    email = f"traffic-{uuid4().hex}@example.com"
    password = f"synthetic-{uuid4().hex}"
    status, auth = send_request(
        "POST",
        "/api/auth/signup",
        scenario="customer_signup",
        expected_status=201,
        body={
            "full_name": "Synthetic Shopper",
            "email": email,
            "password": password,
        },
    )
    expect_status(status, 201, "customer_signup")
    token = auth["access_token"]

    for method, path, request_body, expected in (
        ("GET", "/api/auth/me", None, 200),
        ("GET", "/api/cart", None, 200),
        ("POST", "/api/cart/items", {"product_id": 1, "quantity": 1}, 200),
        ("POST", "/api/orders", None, 201),
        ("GET", "/api/orders", None, 200),
    ):
        status, _ = send_request(
            method,
            path,
            scenario="customer_checkout_flow",
            expected_status=expected,
            body=request_body,
            token=token,
        )
        expect_status(status, expected, "customer_checkout_flow")
        time.sleep(random.uniform(0.1, 0.2))


def generate_attack_traffic():
    attack_queries = [
        ("sql_injection", "' OR 1=1 --"),
        ("union_injection", "x UNION SELECT username FROM users"),
        ("xss_probe", "<script>alert(1)</script>"),
        ("path_traversal", "../../etc/passwd"),
        ("encoded_path_traversal", "%2e%2e%2fetc%2fpasswd"),
        ("command_injection", "; whoami"),
    ]
    for scenario, search in attack_queries:
        send_request(
            "GET",
            "/api/products",
            scenario=scenario,
            label="suspicious",
            expected_action="BLOCK",
            expected_status=403,
            params={"search": search},
        )

    for scenario, body_fields in (
        (
            "body_command_injection",
            {"description": "; whoami"},
        ),
        (
            "privilege_escalation",
            {"description": "Synthetic role update attempt", "role": "admin", "is_admin": True},
        ),
    ):
        body = {
            "name": "Synthetic attack probe",
            "brand": "Traffic generator",
            "category": "Test",
            "stock_quantity": 1,
            **body_fields,
        }
        send_request(
            "POST",
            "/api/products",
            scenario=scenario,
            label="suspicious",
            expected_action="BLOCK",
            expected_status=403,
            body=body,
        )

    unusual_parameters = {
        f"unexpected_{index}": f"probe-{index}"
        for index in range(12)
    }
    for _ in range(6):
        send_request(
            "GET",
            "/api/products",
            scenario="unexpected_query_shape",
            label="suspicious",
            expected_action="RATE LIMIT",
            expected_status=429,
            params=unusual_parameters,
        )

    for _ in range(8):
        send_request(
            "GET",
            "/api/products",
            scenario="short_burst",
            label="suspicious",
            expected_action="RATE LIMIT",
            expected_status=429,
            params={"page": 1},
        )
        time.sleep(0.01)


def main():
    generate_catalog_traffic()
    generate_customer_flow()
    generate_attack_traffic()

    with OUTPUT.open("w", encoding="utf-8") as dataset:
        for record in records:
            dataset.write(json.dumps(record, ensure_ascii=True) + "\n")

    status_counts = Counter(record["response"]["status"] for record in records)
    action_mismatches = [
        record
        for record in records
        if record["response"]["gateway_decision"] != record["expected_action"]
    ]
    status_mismatches = [
        record
        for record in records
        if record["expected_status"] is not None
        and record["response"]["status"] != record["expected_status"]
    ]
    print(f"Generated {len(records)} synthetic HTTP records via {GATEWAY}.")
    print(f"Response status counts: {dict(sorted(status_counts.items()))}")
    print(
        f"Gateway action mismatches: {len(action_mismatches)}; "
        f"expected-status mismatches: {len(status_mismatches)}"
    )
    for record in action_mismatches[:10]:
        print(
            f"  {record['scenario']}: expected {record['expected_action']}, "
            f"received {record['response']['gateway_decision'] or 'no decision'}"
        )
    print(f"Dataset saved to: {OUTPUT.resolve()}")


if __name__ == "__main__":
    main()
