"""Snapshot-based public share link persistence service."""

import hashlib
import secrets
import uuid
from typing import Annotated, Any, Literal

from fastapi import Depends, HTTPException, status

from app.db import MongoManager, get_mongo_manager
from app.schemas import (
    CreateShareRequest,
    ShareCreateResponse,
    ShareImageIn,
    ShareMessageIn,
    SharePublicOut,
)
from app.services.threads import ThreadRepository, derive_thread_title, utc_now

MAX_SHARE_IMAGE_BYTES = 12_000_000


class ShareRepositoryError(Exception):
    """Domain error raised during share link creation or lookup."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _select_single_turn(messages: list[dict[str, Any]], target_id: str) -> list[dict[str, Any]]:
    """Return the target assistant message together with its preceding user prompt."""
    target_idx = next(
        (idx for idx, msg in enumerate(messages) if msg.get("id") == target_id),
        None,
    )
    if target_idx is None:
        return []

    target_msg = messages[target_idx]
    for prev_idx in range(target_idx - 1, -1, -1):
        if messages[prev_idx].get("role") == "user":
            return [messages[prev_idx], target_msg]
    return [target_msg]


def _normalize_client_message(msg: ShareMessageIn, fallback_time: Any) -> dict[str, Any]:
    return {
        "id": msg.id or uuid.uuid4().hex,
        "role": msg.role,
        "content": msg.content,
        "provider": msg.provider,
        "model": msg.model,
        "created_at": msg.created_at or fallback_time,
    }


def _normalize_client_image(img: ShareImageIn, fallback_time: Any) -> dict[str, Any]:
    preview = img.thumbnail or (img.src if len(img.src) <= 250_000 else None)
    return {
        "id": img.id or uuid.uuid4().hex,
        "prompt": img.prompt,
        "src": img.src,
        "thumbnail": preview,
        "model": img.model,
        "model_label": img.model_label,
        "ratio": img.ratio,
        "created_at": img.created_at or fallback_time,
    }


class ShareRepository:
    """Repository managing read-only public chat and image snapshot links."""

    def __init__(self, shares_collection: Any, threads_collection: Any) -> None:
        self._shares = shares_collection
        self._threads = threads_collection

    async def _resolve_chat_snapshot(
        self,
        payload: CreateShareRequest,
        now: Any,
    ) -> tuple[str, list[dict[str, Any]]]:
        thread_doc: dict[str, Any] | None = None
        if payload.thread_id:
            candidate = await self._threads.find_one({"thread_id": payload.thread_id})
            if candidate is not None and candidate.get("kind", "chat") == "chat":
                thread_doc = candidate

        source_msgs: list[dict[str, Any]] = []
        if thread_doc is not None and thread_doc.get("messages"):
            db_msgs = list(thread_doc["messages"])
            if payload.scope == "single" and payload.target_id:
                source_msgs = _select_single_turn(db_msgs, payload.target_id)
            elif payload.scope == "full":
                source_msgs = db_msgs

        if not source_msgs and payload.messages:
            normalized = [_normalize_client_message(m, now) for m in payload.messages]
            if payload.scope == "single" and payload.target_id:
                matched = _select_single_turn(normalized, payload.target_id)
                source_msgs = matched or normalized
            else:
                source_msgs = normalized

        if not source_msgs:
            raise ShareRepositoryError(
                status.HTTP_404_NOT_FOUND,
                "Could not find chat content to share.",
            )

        first_user = next((m for m in source_msgs if m.get("role") == "user"), None)
        fallback_seed = (first_user or source_msgs[0]).get("content", "Shared Chat")
        if payload.title:
            title = payload.title
        elif payload.scope == "single":
            title = derive_thread_title(fallback_seed)
        elif thread_doc is not None and thread_doc.get("title"):
            title = thread_doc["title"]
        else:
            title = derive_thread_title(fallback_seed)

        return title, source_msgs

    async def _resolve_image_snapshot(
        self,
        payload: CreateShareRequest,
        now: Any,
    ) -> tuple[str, list[dict[str, Any]]]:
        thread_doc: dict[str, Any] | None = None
        if payload.thread_id:
            candidate = await self._threads.find_one({"thread_id": payload.thread_id})
            if candidate is not None and candidate.get("kind") == "image":
                thread_doc = candidate

        source_imgs: list[dict[str, Any]] = []
        if thread_doc is not None and thread_doc.get("images"):
            db_imgs = list(thread_doc["images"])
            if payload.scope == "single" and payload.target_id:
                matched = [img for img in db_imgs if img.get("id") == payload.target_id]
                source_imgs = matched
            elif payload.scope == "full":
                source_imgs = db_imgs

        if not source_imgs and payload.images:
            normalized = [_normalize_client_image(img, now) for img in payload.images]
            if payload.scope == "single" and payload.target_id:
                matched = [img for img in normalized if img.get("id") == payload.target_id]
                source_imgs = matched or normalized[:1]
            else:
                source_imgs = normalized

        if not source_imgs:
            raise ShareRepositoryError(
                status.HTTP_404_NOT_FOUND,
                "Could not find generated image to share.",
            )

        total_bytes = sum(
            len(img.get("src", "")) + len(img.get("thumbnail") or "")
            for img in source_imgs
        )
        if total_bytes > MAX_SHARE_IMAGE_BYTES:
            raise ShareRepositoryError(
                status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                "Selected images exceed the share snapshot size limit. Try sharing a single image.",
            )

        if payload.title:
            title = payload.title
        elif payload.scope == "single":
            title = derive_thread_title(source_imgs[0].get("prompt", "Shared Image"))
        elif thread_doc is not None and thread_doc.get("title"):
            title = thread_doc["title"]
        else:
            title = derive_thread_title(source_imgs[0].get("prompt", "Shared Images"))

        return title, source_imgs

    async def create_share(self, payload: CreateShareRequest) -> ShareCreateResponse:
        """Create and persist a static read-only snapshot for chat or image content."""
        now = utc_now()
        if payload.kind == "chat":
            title, messages = await self._resolve_chat_snapshot(payload, now)
            images: list[dict[str, Any]] = []
        else:
            title, images = await self._resolve_image_snapshot(payload, now)
            messages = []

        share_id = secrets.token_urlsafe(12)
        delete_token = secrets.token_urlsafe(24)

        doc = {
            "share_id": share_id,
            "kind": payload.kind,
            "scope": payload.scope,
            "title": title,
            "created_at": now,
            "messages": messages,
            "images": images,
            "delete_token_hash": _hash_token(delete_token),
        }
        await self._shares.insert_one(doc)

        return ShareCreateResponse(
            share_id=share_id,
            kind=payload.kind,
            scope=payload.scope,
            title=title,
            created_at=now,
            messages=[ThreadRepository._to_message_out(m) for m in messages],
            images=[ThreadRepository._to_image_out(img) for img in images],
            delete_token=delete_token,
        )

    async def get_share(self, share_id: str) -> SharePublicOut | None:
        """Retrieve a public read-only snapshot by share_id without exposing tokens."""
        doc = await self._shares.find_one({"share_id": share_id})
        if doc is None:
            return None
        return SharePublicOut(
            share_id=doc["share_id"],
            kind=doc.get("kind", "chat"),
            scope=doc.get("scope", "single"),
            title=doc.get("title", "Shared Item"),
            created_at=doc["created_at"],
            messages=[ThreadRepository._to_message_out(m) for m in doc.get("messages", [])],
            images=[ThreadRepository._to_image_out(img) for img in doc.get("images", [])],
        )

    async def delete_share(
        self,
        share_id: str,
        delete_token: str | None,
    ) -> Literal["deleted", "not_found", "forbidden"]:
        """Revoke a public share link after verifying the creator's delete token."""
        doc = await self._shares.find_one({"share_id": share_id})
        if doc is None:
            return "not_found"

        expected_hash = doc.get("delete_token_hash", "")
        if not delete_token or not expected_hash:
            return "forbidden"
        if not secrets.compare_digest(expected_hash, _hash_token(delete_token)):
            return "forbidden"

        await self._shares.delete_one({"share_id": share_id})
        return "deleted"


def get_share_repo(
    mongo: Annotated[MongoManager, Depends(get_mongo_manager)],
) -> ShareRepository:
    """FastAPI dependency returning a ShareRepository backed by MongoDB."""
    if mongo.db is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database unavailable. Configure MONGODB_URI to create or view shared links.",
        )
    return ShareRepository(
        mongo.get_shares_collection(),
        mongo.get_threads_collection(),
    )
