"""Async MongoDB Atlas lifecycle and dependency helpers."""

import certifi
from fastapi import Request
from pymongo import DESCENDING, AsyncMongoClient
from pymongo.asynchronous.collection import AsyncCollection
from pymongo.asynchronous.database import AsyncDatabase
from pymongo.errors import PyMongoError

from app.config import Settings


class MongoManager:
    """Manages an AsyncMongoClient instance for the FastAPI application."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self.client: AsyncMongoClient | None = None
        self.db: AsyncDatabase | None = None

    async def connect(self) -> bool:
        """Initialize client, verify Atlas connectivity, and ensure indexes."""
        if not self._settings.mongodb_uri:
            return False

        client_kwargs: dict[str, object] = {"serverSelectionTimeoutMS": 5000}
        lower_uri = self._settings.mongodb_uri.lower()
        if "mongodb+srv://" in lower_uri or "tls=true" in lower_uri or "ssl=true" in lower_uri:
            client_kwargs["tlsCAFile"] = certifi.where()

        self.client = AsyncMongoClient(
            self._settings.mongodb_uri,
            **client_kwargs,
        )
        self.db = self.client[self._settings.mongodb_db_name]
        try:
            await self.db.command({"ping": 1})
            threads = self.db["threads"]
            await threads.create_index("thread_id", unique=True)
            await threads.create_index([("updated_at", DESCENDING)])
            shares = self.db["shared_links"]
            await shares.create_index("share_id", unique=True)
            await shares.create_index([("created_at", DESCENDING)])
            return True
        except PyMongoError:
            return False

    async def ping(self) -> bool:
        """Check whether the database connection is alive."""
        if self.db is None:
            return False
        try:
            await self.db.command({"ping": 1})
            return True
        except PyMongoError:
            return False

    async def close(self) -> None:
        """Close the MongoDB client cleanly."""
        if self.client is not None:
            await self.client.close()
            self.client = None
            self.db = None

    def get_threads_collection(self) -> AsyncCollection:
        """Return the threads collection or raise if DB is uninitialized."""
        if self.db is None:
            raise RuntimeError("Database connection is not initialized")
        return self.db["threads"]

    def get_shares_collection(self) -> AsyncCollection:
        """Return the shared_links collection or raise if DB is uninitialized."""
        if self.db is None:
            raise RuntimeError("Database connection is not initialized")
        return self.db["shared_links"]


def get_mongo_manager(request: Request) -> MongoManager:
    """Dependency returning the application's MongoManager."""
    return request.app.state.mongo
