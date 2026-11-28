"""Thread persistence and conversation/image history state service."""

import re
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any

from fastapi import Depends

from app.db import MongoManager, get_mongo_manager
from app.schemas import ImageDeleteResponse, ImageItemOut, MessageOut, ThreadDetail, ThreadSummary


def utc_now() -> datetime:
    """Return timezone-aware UTC timestamp."""
    return datetime.now(UTC)


def derive_thread_title(prompt: str, max_length: int = 54) -> str:
    """Create a concise readable title from the user's opening prompt."""
    collapsed = " ".join(prompt.strip().split())
    if len(collapsed) <= max_length:
        return collapsed or "New Chat"
    cut = collapsed[: max_length - 1].rsplit(" ", 1)[0].strip()
    if len(cut) < 12:
        cut = collapsed[: max_length - 1].strip()
    return f"{cut}…"


class ThreadRepository:
    """Repository encapsulating chat and image thread CRUD operations over MongoDB."""

    def __init__(self, collection: Any) -> None:
        self._col = collection

    @staticmethod
    def _to_message_out(doc: dict[str, Any]) -> MessageOut:
        return MessageOut(
            id=doc["id"],
            role=doc["role"],
            content=doc["content"],
            provider=doc.get("provider"),
            model=doc.get("model"),
            created_at=doc["created_at"],
        )

    @staticmethod
    def _to_image_out(doc: dict[str, Any]) -> ImageItemOut:
        return ImageItemOut(
            id=doc["id"],
            prompt=doc["prompt"],
            src=doc["src"],
            thumbnail=doc.get("thumbnail"),
            model=doc["model"],
            model_label=doc.get("model_label", doc["model"]),
            ratio=doc.get("ratio", "1:1"),
            created_at=doc["created_at"],
        )

    @classmethod
    def _to_detail(cls, doc: dict[str, Any]) -> ThreadDetail:
        kind = doc.get("kind", "chat")
        messages = [cls._to_message_out(m) for m in doc.get("messages", [])]
        images = [cls._to_image_out(img) for img in doc.get("images", [])]
        count = len(images) if kind == "image" else len(messages)
        return ThreadDetail(
            thread_id=doc["thread_id"],
            kind=kind,
            title=doc["title"],
            preview_image=doc.get("preview_image"),
            created_at=doc["created_at"],
            updated_at=doc["updated_at"],
            message_count=count,
            messages=messages,
            images=images,
        )

    @staticmethod
    def _to_summary(doc: dict[str, Any]) -> ThreadSummary:
        kind = doc.get("kind", "chat")
        count = (
            len(doc.get("images", []))
            if kind == "image"
            else len(doc.get("messages", []))
        )
        return ThreadSummary(
            thread_id=doc["thread_id"],
            kind=kind,
            title=doc["title"],
            preview_image=doc.get("preview_image"),
            created_at=doc["created_at"],
            updated_at=doc["updated_at"],
            message_count=count,
        )

    async def list_threads(self, search: str | None = None) -> list[ThreadSummary]:
        """List saved chat and image threads ordered by most recently updated."""
        query: dict[str, Any] = {}
        if search and search.strip():
            escaped = re.escape(search.strip())
            regex_cond = {"$regex": escaped, "$options": "i"}
            query["$or"] = [
                {"title": regex_cond},
                {"images.prompt": regex_cond},
                {"messages.content": regex_cond},
            ]

        cursor = self._col.find(query).sort("updated_at", -1)
        docs = await cursor.to_list(length=200)
        return [self._to_summary(doc) for doc in docs]

    async def get_thread(self, thread_id: str) -> ThreadDetail | None:
        """Fetch a single thread by ID with full message or image history."""
        doc = await self._col.find_one({"thread_id": thread_id})
        if doc is None:
            return None
        return self._to_detail(doc)

    async def rename_thread(self, thread_id: str, title: str) -> ThreadSummary | None:
        """Update the title of an existing thread."""
        now = utc_now()
        doc = await self._col.find_one_and_update(
            {"thread_id": thread_id},
            {"$set": {"title": title.strip(), "updated_at": now}},
            return_document=True,
        )
        if doc is None:
            return None
        return self._to_summary(doc)

    async def delete_thread(self, thread_id: str) -> bool:
        """Delete a thread by ID; returns True if deleted."""
        result = await self._col.delete_one({"thread_id": thread_id})
        return result.deleted_count > 0

    async def prepare_user_turn(
        self,
        thread_id: str | None,
        message: str,
        regenerate: bool = False,
    ) -> ThreadDetail:
        """Create a new chat thread or append/prepare a turn for streaming."""
        now = utc_now()
        if thread_id:
            existing = await self._col.find_one({"thread_id": thread_id})
            if existing is not None and existing.get("kind", "chat") == "chat":
                messages = list(existing.get("messages", []))
                if regenerate:
                    while messages and messages[-1].get("role") == "assistant":
                        messages.pop()
                    if not messages or messages[-1].get("role") != "user":
                        messages.append(
                            {
                                "id": uuid.uuid4().hex,
                                "role": "user",
                                "content": message,
                                "created_at": now,
                            }
                        )
                else:
                    messages.append(
                        {
                            "id": uuid.uuid4().hex,
                            "role": "user",
                            "content": message,
                            "created_at": now,
                        }
                    )

                updated = await self._col.find_one_and_update(
                    {"thread_id": thread_id},
                    {"$set": {"messages": messages, "updated_at": now}},
                    return_document=True,
                )
                return self._to_detail(updated)

        new_id = thread_id or uuid.uuid4().hex
        doc = {
            "thread_id": new_id,
            "kind": "chat",
            "title": derive_thread_title(message),
            "created_at": now,
            "updated_at": now,
            "messages": [
                {
                    "id": uuid.uuid4().hex,
                    "role": "user",
                    "content": message,
                    "created_at": now,
                }
            ],
            "images": [],
        }
        await self._col.insert_one(doc)
        return self._to_detail(doc)

    async def append_assistant_message(
        self,
        thread_id: str,
        content: str,
        provider: str,
        model: str,
    ) -> MessageOut:
        """Persist the generated assistant message to the thread."""
        now = utc_now()
        msg_doc = {
            "id": uuid.uuid4().hex,
            "role": "assistant",
            "content": content,
            "provider": provider,
            "model": model,
            "created_at": now,
        }
        await self._col.update_one(
            {"thread_id": thread_id},
            {"$push": {"messages": msg_doc}, "$set": {"updated_at": now}},
        )
        return self._to_message_out(msg_doc)

    async def record_image_generation(
        self,
        *,
        thread_id: str | None,
        prompt: str,
        src: str,
        thumbnail: str | None,
        model: str,
        model_label: str,
        ratio: str,
    ) -> ThreadDetail:
        """Create or update an Image Studio history thread preserving the full prompt and image."""
        now = utc_now()
        preview = thumbnail or (src if len(src) <= 250_000 else None)
        image_doc = {
            "id": uuid.uuid4().hex,
            "prompt": prompt,
            "src": src,
            "thumbnail": preview,
            "model": model,
            "model_label": model_label,
            "ratio": ratio,
            "created_at": now,
        }

        if thread_id:
            existing = await self._col.find_one({"thread_id": thread_id})
            if existing is not None and existing.get("kind") == "image":
                existing_images = list(existing.get("images", []))
                current_bytes = sum(
                    len(img.get("src", "")) + len(img.get("thumbnail") or "")
                    for img in existing_images
                )
                incoming_bytes = len(src) + len(preview or "")
                # Roll over to a fresh history entry before approaching MongoDB's 16 MB BSON limit.
                if current_bytes + incoming_bytes <= 11_000_000:
                    images = [*existing_images, image_doc]
                    updated = await self._col.find_one_and_update(
                        {"thread_id": thread_id},
                        {
                            "$set": {
                                "images": images,
                                "preview_image": preview or existing.get("preview_image"),
                                "updated_at": now,
                            }
                        },
                        return_document=True,
                    )
                    return self._to_detail(updated)

        new_id = uuid.uuid4().hex
        doc = {
            "thread_id": new_id,
            "kind": "image",
            "title": derive_thread_title(prompt),
            "preview_image": preview,
            "created_at": now,
            "updated_at": now,
            "messages": [],
            "images": [image_doc],
        }
        await self._col.insert_one(doc)
        return self._to_detail(doc)

    async def delete_image_item(self, thread_id: str, image_id: str) -> ImageDeleteResponse | None:
        """Delete one generated image from a thread, or delete the thread if none remain."""
        existing = await self._col.find_one({"thread_id": thread_id})
        if existing is None or existing.get("kind") != "image":
            return None

        current_images = list(existing.get("images", []))
        remaining = [img for img in current_images if img.get("id") != image_id]
        if len(remaining) == len(current_images):
            return None

        if not remaining:
            await self._col.delete_one({"thread_id": thread_id})
            return ImageDeleteResponse(
                thread_id=thread_id,
                image_id=image_id,
                deleted_thread=True,
                thread=None,
            )

        now = utc_now()
        latest = remaining[-1]
        preview = latest.get("thumbnail") or (
            latest.get("src") if len(latest.get("src", "")) <= 250_000 else None
        )
        updated = await self._col.find_one_and_update(
            {"thread_id": thread_id},
            {
                "$set": {
                    "images": remaining,
                    "preview_image": preview,
                    "updated_at": now,
                }
            },
            return_document=True,
        )
        return ImageDeleteResponse(
            thread_id=thread_id,
            image_id=image_id,
            deleted_thread=False,
            thread=self._to_detail(updated),
        )


def get_thread_repo(
    mongo: Annotated[MongoManager, Depends(get_mongo_manager)],
) -> ThreadRepository:
    """FastAPI dependency returning a ThreadRepository backed by MongoDB."""
    return ThreadRepository(mongo.get_threads_collection())
