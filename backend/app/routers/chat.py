"""Thread management and real-time SSE streaming chat endpoints."""

import asyncio
import json
import logging
from collections.abc import AsyncIterator
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response, StreamingResponse
from pymongo.errors import PyMongoError

from app.config import Settings, get_settings
from app.schemas import (
    ChatStreamRequest,
    ImageDeleteResponse,
    ImageRecordRequest,
    RenameThreadRequest,
    ThreadDetail,
    ThreadSummary,
    TranscribeResponse,
    TtsRequest,
)
from app.services.llm import (
    LLMProviderError,
    resolve_provider_and_model,
    stream_chat_completion,
    synthesize_speech,
    transcribe_audio,
)
from app.services.threads import ThreadRepository, get_thread_repo

logger = logging.getLogger(__name__)
router = APIRouter(tags=["chat"])


def _sse_event(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


@router.get("/threads", response_model=list[ThreadSummary])
async def list_threads(
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
    q: Annotated[str | None, Query(max_length=120)] = None,
) -> list[ThreadSummary]:
    """List threads ordered by most recently updated."""
    return await repo.list_threads(search=q)


@router.get("/threads/{thread_id}", response_model=ThreadDetail)
async def get_thread(
    thread_id: str,
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
) -> ThreadDetail:
    """Return full conversation messages for a thread."""
    thread = await repo.get_thread(thread_id)
    if thread is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thread not found")
    return thread


@router.patch("/threads/{thread_id}", response_model=ThreadSummary)
async def rename_thread(
    thread_id: str,
    payload: RenameThreadRequest,
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
) -> ThreadSummary:
    """Rename an existing chat thread."""
    updated = await repo.rename_thread(thread_id, payload.title)
    if updated is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thread not found")
    return updated


@router.delete("/threads/{thread_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_thread(
    thread_id: str,
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
) -> None:
    """Delete a thread permanently."""
    deleted = await repo.delete_thread(thread_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Thread not found")


@router.post("/chat/stream")
async def chat_stream(
    payload: ChatStreamRequest,
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> StreamingResponse:
    """Persist user prompt and stream assistant tokens via Server-Sent Events."""
    try:
        provider, model = resolve_provider_and_model(
            payload.provider, payload.model, settings
        )
    except LLMProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    thread = await repo.prepare_user_turn(
        thread_id=payload.thread_id,
        message=payload.message,
        regenerate=payload.regenerate,
    )
    history = [{"role": m.role, "content": m.content} for m in thread.messages]

    async def event_generator() -> AsyncIterator[str]:
        yield _sse_event(
            "meta",
            {
                "thread_id": thread.thread_id,
                "title": thread.title,
                "provider": provider,
                "model": model,
            },
        )

        chunks: list[str] = []
        try:
            async for delta in stream_chat_completion(provider, model, history, settings):
                chunks.append(delta)
                yield _sse_event("delta", {"content": delta})

            full_text = "".join(chunks).strip()
            if not full_text:
                yield _sse_event("error", {"detail": "Model returned an empty response."})
                return

            saved = await repo.append_assistant_message(
                thread_id=thread.thread_id,
                content=full_text,
                provider=provider,
                model=model,
            )
            yield _sse_event(
                "done",
                {
                    "thread_id": thread.thread_id,
                    "message_id": saved.id,
                    "content": saved.content,
                    "provider": provider,
                    "model": model,
                },
            )
        except asyncio.CancelledError:
            partial = "".join(chunks).strip()
            if partial:
                await repo.append_assistant_message(
                    thread_id=thread.thread_id,
                    content=partial,
                    provider=provider,
                    model=model,
                )
            raise
        except LLMProviderError as exc:
            yield _sse_event("error", {"detail": exc.message, "status_code": exc.status_code})
        except (httpx.HTTPError, PyMongoError, ValueError) as exc:
            logger.exception("Chat streaming failed")
            yield _sse_event("error", {"detail": f"Streaming failed: {exc}"})

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


MAX_AUDIO_BYTES = 25 * 1024 * 1024


@router.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_speech(
    settings: Annotated[Settings, Depends(get_settings)],
    file: Annotated[UploadFile, File()],
    language: Annotated[str | None, Form()] = None,
) -> TranscribeResponse:
    """Transcribe uploaded voice audio (auto-detect by default or forced language code)."""
    audio_bytes = await file.read(MAX_AUDIO_BYTES + 1)
    if not audio_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Audio recording is empty.",
        )
    if len(audio_bytes) > MAX_AUDIO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Audio file exceeds the 25 MB limit.",
        )

    clean_lang = (language or "").strip().lower()
    try:
        extra_kwargs = {"language": clean_lang} if clean_lang and clean_lang != "auto" else {}
        text = await transcribe_audio(
            file_bytes=audio_bytes,
            filename=file.filename or "recording.webm",
            content_type=file.content_type or "audio/webm",
            settings=settings,
            **extra_kwargs,
        )
    except LLMProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except httpx.HTTPError as exc:
        logger.exception("Audio transcription request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Transcription request failed: {exc}",
        ) from exc

    return TranscribeResponse(text=text)


@router.post("/tts")
async def synthesize_speech_endpoint(
    payload: TtsRequest,
    settings: Annotated[Settings, Depends(get_settings)],
) -> Response:
    """Synthesize speech audio via Sarvam Bulbul and return MP3 bytes."""
    try:
        audio_bytes = await synthesize_speech(
            text=payload.text,
            voice_id=payload.voice_id,
            rate=payload.rate,
            settings=settings,
        )
    except LLMProviderError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except httpx.HTTPError as exc:
        logger.exception("TTS synthesis request failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Text-to-speech request failed: {exc}",
        ) from exc

    return Response(content=audio_bytes, media_type="audio/mpeg")


@router.post("/images/history", response_model=ThreadDetail)
async def save_image_history(
    payload: ImageRecordRequest,
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
) -> ThreadDetail:
    """Persist a generated image and its full prompt into MongoDB history."""
    return await repo.record_image_generation(
        thread_id=payload.thread_id,
        prompt=payload.prompt,
        src=payload.src,
        thumbnail=payload.thumbnail,
        model=payload.model,
        model_label=payload.model_label,
        ratio=payload.ratio,
    )


@router.delete("/images/history/{thread_id}/{image_id}", response_model=ImageDeleteResponse)
async def delete_image_history_item(
    thread_id: str,
    image_id: str,
    repo: Annotated[ThreadRepository, Depends(get_thread_repo)],
) -> ImageDeleteResponse:
    """Delete a single image from an image history thread."""
    result = await repo.delete_image_item(thread_id, image_id)
    if result is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")
    return result
