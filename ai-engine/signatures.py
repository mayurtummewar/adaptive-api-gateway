import re
from urllib.parse import unquote_plus


SIGNATURES = (
    (
        "sql_injection",
        re.compile(
            r"\bunion\s+select\b|\bor\s+1\s*=\s*1\b|\bsleep\s*\(|"
            r"\bbenchmark\s*\(|\binformation_schema\b",
            re.IGNORECASE,
        ),
    ),
    (
        "cross_site_scripting",
        re.compile(
            r"<\s*script\b|javascript\s*:|\bon(?:error|load)\s*=",
            re.IGNORECASE,
        ),
    ),
    (
        "path_traversal",
        re.compile(r"\.\.(?:/|\\)|%2e%2e(?:%2f|%5c)", re.IGNORECASE),
    ),
    (
        "command_injection",
        re.compile(
            r"(?:;\s*|\|\|\s*|&&\s*)(?:whoami|id|curl|wget|bash|sh|cmd|powershell)\b|"
            r"\$\([^)]{1,120}\)|`[^`]{1,120}`",
            re.IGNORECASE,
        ),
    ),
    (
        "privilege_escalation",
        re.compile(
            r"""(?:"(?:role|is_admin|is_superuser)"\s*:\s*"""
            r"""(?:"admin"|true|1)|(?:role|is_admin|is_superuser)\s*="""
            r"""\s*(?:admin|true|1))""",
            re.IGNORECASE,
        ),
    ),
)


def detect_attack_signature(request_text: str) -> str | None:
    normalized = request_text
    for _ in range(2):
        decoded = unquote_plus(normalized)
        if decoded == normalized:
            break
        normalized = decoded

    for name, pattern in SIGNATURES:
        if pattern.search(normalized):
            return name
    return None
