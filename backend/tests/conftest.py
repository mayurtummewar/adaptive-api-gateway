"""Auth tests run against a real PostgreSQL named by DATABASE_URL.

Example:
    DATABASE_URL=postgresql+psycopg://user:pass@localhost:5432/ecommerce_test pytest

Every test uses a unique email address, so the database is never wiped, but use
a throwaway database rather than your development one.
"""
import os
import sys
from pathlib import Path
from uuid import uuid4

import pytest

if not os.getenv("DATABASE_URL"):
    pytest.exit("DATABASE_URL must point at a PostgreSQL database for the tests", returncode=2)
os.environ.setdefault("JWT_SECRET", "test-only-secret-" + "k" * 32)
os.environ.setdefault("SERVICE_ROLE", "all")
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402

import app as app_module  # noqa: E402
from database import SessionLocal  # noqa: E402
from models import User  # noqa: E402


@pytest.fixture(scope="session")
def client():
    with TestClient(app_module.app) as test_client:
        yield test_client


@pytest.fixture
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def email():
    return f"user-{uuid4().hex[:12]}@example.com"


@pytest.fixture
def signup_payload(email):
    return {"full_name": "Asha Patil", "email": email, "password": "correct-horse-1"}


def fetch_user(db, email):
    db.expire_all()
    return db.query(User).filter(User.email == email).one_or_none()
