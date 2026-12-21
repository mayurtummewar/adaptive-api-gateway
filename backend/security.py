"""Password hashing and JWT helpers for the identity role."""
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

import jwt

JWT_ALGORITHM = "HS256"
TOKEN_LIFETIME = timedelta(hours=8)

# The value earlier versions silently fell back to. It is public, so refuse it.
_KNOWN_INSECURE_SECRETS = {"local-development-secret-change-me"}
_MIN_SECRET_LENGTH = 32

# scrypt parameters. Stored hashes do not encode them, so changing these would
# invalidate every existing password; add a versioned format before doing so.
_SCRYPT_N = 2**14
_SCRYPT_R = 8
_SCRYPT_P = 1


def _load_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET", "")
    if not secret:
        raise RuntimeError("JWT_SECRET environment variable is required")
    if secret in _KNOWN_INSECURE_SECRETS or secret.startswith("replace-with"):
        raise RuntimeError("JWT_SECRET is a placeholder value; set a random secret")
    if len(secret) < _MIN_SECRET_LENGTH:
        raise RuntimeError(f"JWT_SECRET must be at least {_MIN_SECRET_LENGTH} characters")
    return secret


JWT_SECRET = _load_jwt_secret()


def _scrypt(password: str, salt: bytes) -> bytes:
    return hashlib.scrypt(
        password.encode("utf-8"), salt=salt, n=_SCRYPT_N, r=_SCRYPT_R, p=_SCRYPT_P
    )


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    return f"scrypt${salt.hex()}${_scrypt(password, salt).hex()}"


def verify_password(password: str, encoded: str) -> bool:
    try:
        algorithm, salt_hex, digest_hex = encoded.split("$")
        if algorithm != "scrypt":
            return False
        expected = _scrypt(password, bytes.fromhex(salt_hex))
        return hmac.compare_digest(expected, bytes.fromhex(digest_hex))
    except (ValueError, TypeError):
        return False


# Verified against when the email is unknown, so a login attempt costs the same
# whether or not the account exists (prevents timing-based account discovery).
DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(16))


def issue_token(user_id: int, email: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode(
        {"sub": str(user_id), "email": email, "iat": now, "exp": now + TOKEN_LIFETIME},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )


def decode_token(token: str) -> dict:
    """Return the verified payload; raises jwt.PyJWTError if invalid or expired."""
    return jwt.decode(
        token,
        JWT_SECRET,
        algorithms=[JWT_ALGORITHM],
        options={"require": ["exp", "sub"]},
    )
