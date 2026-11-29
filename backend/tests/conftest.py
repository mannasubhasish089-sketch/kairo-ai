"""Pytest fixtures and in-memory fake MongoDB collection for backend tests."""

import re
from copy import deepcopy
from types import SimpleNamespace
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient

from app.config import Settings, get_settings
from app.db import get_mongo_manager
from app.main import create_app
from app.services.shares import ShareRepository, get_share_repo
from app.services.threads import ThreadRepository, get_thread_repo


class FakeCursor:
    """In-memory async cursor supporting sort and to_list."""

    def __init__(self, docs: list[dict[str, Any]]) -> None:
        self._docs = docs

    def sort(self, field: str, direction: int) -> "FakeCursor":
        reverse = direction < 0
        self._docs.sort(key=lambda d: d[field], reverse=reverse)
        return self

    async def to_list(self, length: int = 200) -> list[dict[str, Any]]:
        return [deepcopy(d) for d in self._docs[:length]]


class FakeMongoCollection:
    """In-memory fake of PyMongo's AsyncCollection for fast deterministic tests."""

    def __init__(self) -> None:
        self._docs: list[dict[str, Any]] = []

    def _matches(self, doc: dict[str, Any], query: dict[str, Any]) -> bool:
        for key, val in query.items():
            if key == "$or" and isinstance(val, list):
                if not any(self._matches(doc, sub_q) for sub_q in val):
                    return False
            elif "." in key and isinstance(val, dict) and "$regex" in val:
                parent, child = key.split(".", 1)
                items = doc.get(parent, [])
                flags = re.IGNORECASE if "i" in val.get("$options", "") else 0
                if not isinstance(items, list) or not any(
                    re.search(val["$regex"], str(item.get(child, "")), flags)
                    for item in items
                    if isinstance(item, dict)
                ):
                    return False
            elif isinstance(val, dict) and "$regex" in val:
                flags = re.IGNORECASE if "i" in val.get("$options", "") else 0
                if not re.search(val["$regex"], str(doc.get(key, "")), flags):
                    return False
            elif doc.get(key) != val:
                return False
        return True

    def find(self, query: dict[str, Any] | None = None) -> FakeCursor:
        q = query or {}
        matched = [deepcopy(d) for d in self._docs if self._matches(d, q)]
        return FakeCursor(matched)

    async def find_one(self, query: dict[str, Any]) -> dict[str, Any] | None:
        for d in self._docs:
            if self._matches(d, query):
                return deepcopy(d)
        return None

    async def insert_one(self, doc: dict[str, Any]) -> SimpleNamespace:
        self._docs.append(deepcopy(doc))
        return SimpleNamespace(inserted_id=doc.get("thread_id"))

    async def find_one_and_update(
        self,
        query: dict[str, Any],
        update: dict[str, Any],
        return_document: bool = False,
    ) -> dict[str, Any] | None:
        for d in self._docs:
            if self._matches(d, query):
                if "$set" in update:
                    for k, v in update["$set"].items():
                        d[k] = deepcopy(v)
                return deepcopy(d) if return_document else None
        return None

    async def update_one(self, query: dict[str, Any], update: dict[str, Any]) -> SimpleNamespace:
        for d in self._docs:
            if self._matches(d, query):
                if "$push" in update:
                    for k, v in update["$push"].items():
                        d.setdefault(k, []).append(deepcopy(v))
                if "$set" in update:
                    for k, v in update["$set"].items():
                        d[k] = deepcopy(v)
                return SimpleNamespace(modified_count=1)
        return SimpleNamespace(modified_count=0)

    async def delete_one(self, query: dict[str, Any]) -> SimpleNamespace:
        for idx, d in enumerate(self._docs):
            if self._matches(d, query):
                del self._docs[idx]
                return SimpleNamespace(deleted_count=1)
        return SimpleNamespace(deleted_count=0)


class FakeMongoManager:
    """In-memory MongoManager stub for health check testing."""

    def __init__(self, healthy: bool = True) -> None:
        self.healthy = healthy

    async def ping(self) -> bool:
        return self.healthy


@pytest.fixture
def fake_collection() -> FakeMongoCollection:
    return FakeMongoCollection()


@pytest.fixture
def fake_shares_collection() -> FakeMongoCollection:
    return FakeMongoCollection()


@pytest.fixture
def fake_mongo() -> FakeMongoManager:
    return FakeMongoManager(healthy=True)


@pytest.fixture
def test_settings() -> Settings:
    return Settings(
        mongodb_uri="mongodb://fake",
        mongodb_db_name="test_db",
        gemini_api_key="test-gemini",
        groq_api_key="test-groq",
        openrouter_api_key="",
        sarvam_api_key="",
        default_provider="groq",
        default_model="qwen/qwen3.8-27b",
    )


@pytest.fixture
async def client(
    fake_collection: FakeMongoCollection,
    fake_shares_collection: FakeMongoCollection,
    fake_mongo: FakeMongoManager,
    test_settings: Settings,
):
    app = create_app()
    app.dependency_overrides[get_settings] = lambda: test_settings
    app.dependency_overrides[get_mongo_manager] = lambda: fake_mongo
    app.dependency_overrides[get_thread_repo] = lambda: ThreadRepository(fake_collection)
    app.dependency_overrides[get_share_repo] = lambda: ShareRepository(
        fake_shares_collection, fake_collection
    )

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test",
    ) as ac:
        yield ac

    app.dependency_overrides.clear()
