import hashlib
import threading
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from sqlalchemy import func, select

import security
from models import User
from tests.conftest import fetch_user


# ---------- signup ----------

def test_signup_persists_user_in_postgres(client, db, signup_payload):
    response = client.post("/auth/signup", json=signup_payload)
    assert response.status_code == 201
    body = response.json()
    assert body["token_type"] == "bearer" and body["access_token"]
    assert body["user"]["email"] == signup_payload["email"]
    assert body["user"]["full_name"] == "Asha Patil"
    assert "password" not in body["user"] and "password_hash" not in body["user"]

    row = fetch_user(db, signup_payload["email"])
    assert row is not None and row.id == body["user"]["id"]
    assert row.full_name == "Asha Patil"
    assert row.password_hash.startswith("scrypt$")
    assert signup_payload["password"] not in row.password_hash


def test_signup_normalizes_email_and_name(client, db, email):
    payload = {"full_name": "  Ravi Kumar  ", "email": email.upper(), "password": "correct-horse-1"}
    response = client.post("/auth/signup", json=payload)
    assert response.status_code == 201
    assert response.json()["user"]["email"] == email
    assert fetch_user(db, email).full_name == "Ravi Kumar"


def test_signup_duplicate_email_returns_409_regardless_of_case(client, signup_payload):
    assert client.post("/auth/signup", json=signup_payload).status_code == 201
    again = dict(signup_payload, email=signup_payload["email"].upper())
    response = client.post("/auth/signup", json=again)
    assert response.status_code == 409


def test_concurrent_duplicate_signups_create_exactly_one_user(client, db, signup_payload):
    statuses = []

    def attempt():
        statuses.append(client.post("/auth/signup", json=signup_payload).status_code)

    threads = [threading.Thread(target=attempt) for _ in range(8)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert sorted(statuses) == [201] + [409] * 7
    count = db.scalar(select(func.count()).select_from(User).where(User.email == signup_payload["email"]))
    assert count == 1


@pytest.mark.parametrize(
    "override",
    [
        {"email": "not-an-email"},
        {"email": "missing@tld"},
        {"password": "short"},
        {"password": "x" * 129},
        {"full_name": " a "},
        {"full_name": ""},
    ],
)
def test_signup_rejects_invalid_input_without_creating_user(client, db, signup_payload, override):
    payload = dict(signup_payload, **override)
    assert client.post("/auth/signup", json=payload).status_code == 422
    assert fetch_user(db, signup_payload["email"]) is None
    if "email" in override:
        assert fetch_user(db, override["email"]) is None


# ---------- login ----------

def test_login_succeeds_and_token_identifies_user(client, signup_payload):
    client.post("/auth/signup", json=signup_payload)
    response = client.post(
        "/auth/login",
        json={"email": signup_payload["email"], "password": signup_payload["password"]},
    )
    assert response.status_code == 200
    body = response.json()
    me = client.get("/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200
    assert me.json()["email"] == signup_payload["email"]


def test_login_email_is_case_and_whitespace_insensitive(client, signup_payload):
    client.post("/auth/signup", json=signup_payload)
    response = client.post(
        "/auth/login",
        json={"email": f"  {signup_payload['email'].upper()} ", "password": signup_payload["password"]},
    )
    assert response.status_code == 200


def test_login_wrong_password_and_unknown_email_are_indistinguishable(client, signup_payload):
    client.post("/auth/signup", json=signup_payload)
    wrong = client.post("/auth/login", json={"email": signup_payload["email"], "password": "wrong-password"})
    unknown = client.post("/auth/login", json={"email": "nobody-here@example.com", "password": "wrong-password"})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.json() == unknown.json()


def test_login_password_is_case_sensitive(client, signup_payload):
    client.post("/auth/signup", json=signup_payload)
    response = client.post(
        "/auth/login",
        json={"email": signup_payload["email"], "password": signup_payload["password"].upper()},
    )
    assert response.status_code == 401


def test_login_works_for_account_with_existing_stored_hash(client, db, email):
    """Hashes written by earlier versions of the service must keep working."""
    salt = bytes.fromhex("00112233445566778899aabbccddeeff")
    digest = hashlib.scrypt(b"legacy-pass-1", salt=salt, n=2**14, r=8, p=1)
    db.add(User(email=email, full_name="Legacy User", password_hash=f"scrypt${salt.hex()}${digest.hex()}"))
    db.commit()
    ok = client.post("/auth/login", json={"email": email, "password": "legacy-pass-1"})
    assert ok.status_code == 200


def test_login_with_malformed_stored_hash_fails_closed(client, db, email):
    db.add(User(email=email, full_name="Broken Hash", password_hash="garbage"))
    db.commit()
    assert client.post("/auth/login", json={"email": email, "password": "anything-1"}).status_code == 401


# ---------- tokens / me ----------

def _token(secret=None, **claims):
    now = datetime.now(timezone.utc)
    payload = {"sub": "1", "iat": now, "exp": now + timedelta(hours=1)}
    payload.update(claims)
    payload = {k: v for k, v in payload.items() if v is not None}
    return jwt.encode(payload, secret or security.JWT_SECRET, algorithm="HS256")


def test_me_requires_a_bearer_token(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Token abc"}).status_code == 401


def test_me_rejects_bad_tokens(client, signup_payload):
    user_id = client.post("/auth/signup", json=signup_payload).json()["user"]["id"]
    bad = {
        "garbage": "not.a.jwt",
        "wrong secret": _token(secret="z" * 40, sub=str(user_id)),
        "expired": _token(sub=str(user_id), exp=datetime.now(timezone.utc) - timedelta(seconds=5)),
        "no expiry": _token(sub=str(user_id), exp=None),
        "non-numeric subject": _token(sub="abc"),
        "unknown user": _token(sub="2147483000"),
    }
    for name, token in bad.items():
        response = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
        assert response.status_code == 401, name
    good = client.get("/auth/me", headers={"Authorization": f"Bearer {_token(sub=str(user_id))}"})
    assert good.status_code == 200


# ---------- configuration ----------

@pytest.mark.parametrize(
    "value",
    ["", "short", "local-development-secret-change-me", "replace-with-a-random-signing-secret"],
)
def test_jwt_secret_rejects_missing_short_or_placeholder_values(monkeypatch, value):
    monkeypatch.setenv("JWT_SECRET", value)
    with pytest.raises(RuntimeError):
        security._load_jwt_secret()


def test_password_hashes_are_salted():
    assert security.hash_password("same-password") != security.hash_password("same-password")
    assert security.verify_password("same-password", security.hash_password("same-password"))
