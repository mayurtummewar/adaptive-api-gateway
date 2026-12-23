import os
from collections.abc import Generator

from sqlalchemy import create_engine
from sqlalchemy import text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


DATABASE_URL = os.getenv("DATABASE_URL")
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL environment variable is required")

engine = create_engine(DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


# Identity, catalog and commerce containers start together and each initializes
# the schema. A transaction-scoped advisory lock makes them take turns, since
# concurrent CREATE TABLE statements for the same table can fail.
_SCHEMA_LOCK_KEY = 726_001


def init_schema() -> None:
    """Create tables and apply compatibility changes. Models must be imported first."""
    with engine.begin() as connection:
        connection.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": _SCHEMA_LOCK_KEY})
        Base.metadata.create_all(bind=connection)
        connection.execute(text("ALTER TABLE carts ADD COLUMN IF NOT EXISTS user_id INTEGER"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id INTEGER"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS address VARCHAR(250)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS apartment VARCHAR(250)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS city VARCHAR(100)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS region VARCHAR(100)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS postal_code VARCHAR(20)"))
        connection.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS country VARCHAR(100)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_name VARCHAR(150)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_address VARCHAR(250)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_address_extra VARCHAR(250)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_city VARCHAR(100)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_region VARCHAR(100)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_postal_code VARCHAR(20)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_country VARCHAR(100)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_phone VARCHAR(30)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method VARCHAR(40)"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS status_updated_at TIMESTAMP"))
        connection.execute(text("ALTER TABLE orders ADD COLUMN IF NOT EXISTS status_history JSONB NOT NULL DEFAULT '[]'::jsonb"))


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
