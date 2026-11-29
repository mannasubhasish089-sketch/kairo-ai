"""Pydantic V2 request and response schemas."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

MessageRole = Literal["user", "assistant"]
ThreadKind = Literal["chat", "image"]


class MessageOut(BaseModel):
    """Single message inside a chat thread."""

    id: str
    role: MessageRole
    content: str
    provider: str | None = None
    model: str | None = None
    created_at: datetime


class ImageItemOut(BaseModel):
    """Single generated image entry inside an image history session."""

    id: str
    prompt: str
    src: str
    thumbnail: str | None = None
    model: str
    model_label: str
    ratio: str = "1:1"
    created_at: datetime


class ThreadSummary(BaseModel):
    """Compact thread metadata for sidebar navigation."""

    thread_id: str
    kind: ThreadKind = "chat"
    title: str
    preview_image: str | None = None
    created_at: datetime
    updated_at: datetime
    message_count: int = 0


class ThreadDetail(ThreadSummary):
    """Full thread including message history or generated image gallery."""

    messages: list[MessageOut] = Field(default_factory=list)
    images: list[ImageItemOut] = Field(default_factory=list)


class ImageRecordRequest(BaseModel):
    """Payload to persist a generated image and full prompt into history."""

    model_config = ConfigDict(str_strip_whitespace=True)

    thread_id: str | None = Field(default=None, max_length=128)
    prompt: str = Field(min_length=1, max_length=32000)
    src: str = Field(min_length=1, max_length=12_000_000)
    thumbnail: str | None = Field(default=None, max_length=300_000)
    model: str = Field(min_length=1, max_length=128)
    model_label: str = Field(min_length=1, max_length=160)
    ratio: str = Field(default="1:1", min_length=1, max_length=24)


class ImageDeleteResponse(BaseModel):
    """Result after removing a single image from an image history session."""

    thread_id: str
    image_id: str
    deleted_thread: bool = False
    thread: ThreadDetail | None = None


class RenameThreadRequest(BaseModel):
    """Payload to rename an existing thread."""

    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(min_length=1, max_length=120)


class ChatStreamRequest(BaseModel):
    """Payload to send a chat prompt and stream assistant tokens."""

    model_config = ConfigDict(str_strip_whitespace=True)

    thread_id: str | None = Field(default=None, max_length=128)
    message: str = Field(min_length=1, max_length=32000)
    provider: str | None = Field(default=None, max_length=32)
    model: str | None = Field(default=None, max_length=128)
    regenerate: bool = False


class ModelInfoOut(BaseModel):
    """Model catalog entry returned by /api/models."""

    provider: str
    model: str
    label: str
    description: str
    is_default: bool = False


class HealthResponse(BaseModel):
    """Health check payload."""

    status: Literal["ok", "degraded"]
    database: Literal["connected", "disconnected"]
    configured_providers: list[str]


class TranscribeResponse(BaseModel):
    """Speech-to-text transcription payload."""

    text: str


class TtsRequest(BaseModel):
    """Payload for backend neural Text-to-Speech synthesis."""

    model_config = ConfigDict(str_strip_whitespace=True)

    text: str = Field(min_length=1, max_length=2500)
    voice_id: str = Field(min_length=1, max_length=96)
    rate: float = Field(default=1.0, ge=0.5, le=2.0)


ShareScope = Literal["single", "full"]


class ShareMessageIn(BaseModel):
    """Client fallback message item when creating a share without a saved thread."""

    model_config = ConfigDict(str_strip_whitespace=True)

    id: str | None = Field(default=None, max_length=128)
    role: MessageRole
    content: str = Field(min_length=1, max_length=64000)
    provider: str | None = Field(default=None, max_length=32)
    model: str | None = Field(default=None, max_length=128)
    created_at: datetime | None = None


class ShareImageIn(BaseModel):
    """Client fallback image item when creating a share without a saved image thread."""

    model_config = ConfigDict(str_strip_whitespace=True)

    id: str | None = Field(default=None, max_length=128)
    prompt: str = Field(min_length=1, max_length=32000)
    src: str = Field(min_length=1, max_length=12_000_000)
    thumbnail: str | None = Field(default=None, max_length=300_000)
    model: str = Field(min_length=1, max_length=128)
    model_label: str = Field(min_length=1, max_length=160)
    ratio: str = Field(default="1:1", min_length=1, max_length=24)
    created_at: datetime | None = None


class CreateShareRequest(BaseModel):
    """Payload to create a read-only public snapshot share link."""

    model_config = ConfigDict(str_strip_whitespace=True)

    kind: ThreadKind
    scope: ShareScope = "single"
    thread_id: str | None = Field(default=None, max_length=128)
    target_id: str | None = Field(default=None, max_length=128)
    title: str | None = Field(default=None, max_length=120)
    messages: list[ShareMessageIn] = Field(default_factory=list, max_length=500)
    images: list[ShareImageIn] = Field(default_factory=list, max_length=50)


class SharePublicOut(BaseModel):
    """Public read-only snapshot returned for a shared chat or image link."""

    share_id: str
    kind: ThreadKind
    scope: ShareScope
    title: str
    created_at: datetime
    messages: list[MessageOut] = Field(default_factory=list)
    images: list[ImageItemOut] = Field(default_factory=list)


class ShareCreateResponse(SharePublicOut):
    """Created share snapshot including creator-only revoke token."""

    delete_token: str

