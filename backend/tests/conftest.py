"""Test fixtures. Tests run against a real PostgreSQL database (TEST_DATABASE_URL)."""

import os

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://lendloop:lendloop@localhost:5432/lendloop_test"
)

from collections.abc import Callable, Iterator  # noqa: E402
from datetime import date, timedelta  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.db import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Category  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def _schema() -> Iterator[None]:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture(autouse=True)
def _clean_tables() -> Iterator[None]:
    yield
    with engine.begin() as conn:
        conn.execute(
            text("TRUNCATE reviews, loans, items, categories, users RESTART IDENTITY CASCADE")
        )


@pytest.fixture
def db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def category(db: Session) -> Category:
    cat = Category(name="Tools", slug="tools", icon="🔧")
    db.add(cat)
    db.commit()
    return cat


@pytest.fixture
def make_user(client: TestClient) -> Callable[..., dict]:
    """Register a user and return {"id", "headers", "email"}."""
    counter = {"n": 0}

    def _make(name: str | None = None) -> dict:
        counter["n"] += 1
        email = f"user{counter['n']}@example.com"
        res = client.post(
            "/api/auth/register",
            json={
                "email": email,
                "password": "supersecret1",
                "full_name": name or f"User {counter['n']}",
                "neighbourhood": "Bangsar",
            },
        )
        assert res.status_code == 201, res.text
        headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
        me = client.get("/api/auth/me", headers=headers).json()
        return {"id": me["id"], "headers": headers, "email": email}

    return _make


@pytest.fixture
def make_item(client: TestClient, category: Category) -> Callable[..., dict]:
    def _make(owner: dict, **overrides) -> dict:
        payload = {
            "title": "Cordless drill",
            "description": "18V with two batteries",
            "category_id": category.id,
            "condition": "good",
            "max_loan_days": 7,
        } | overrides
        res = client.post("/api/items", json=payload, headers=owner["headers"])
        assert res.status_code == 201, res.text
        return res.json()

    return _make


@pytest.fixture
def dates() -> Callable[[int, int], dict]:
    def _dates(start_in: int = 1, length: int = 3) -> dict:
        start = date.today() + timedelta(days=start_in)
        return {
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=length - 1)).isoformat(),
        }

    return _dates
