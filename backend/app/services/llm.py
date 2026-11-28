"""Unified async streaming LLM, Speech-to-Text, and Text-to-Speech client."""

import base64
import json
import logging
from collections.abc import AsyncIterator
from typing import Any

import httpx

from app.config import Settings

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = (
    "You are a helpful, accurate, and concise AI assistant. "
    "Use clear Markdown structure and specify language tags on fenced code blocks."
)

SARVAM_STT_LANG_MAP = {
    "": "unknown",
    "auto": "unknown",
    "bn": "bn-IN",
    "en": "en-IN",
    "hi": "hi-IN",
}

SARVAM_TTS_VOICES: dict[str, tuple[str, str]] = {
    "sarvam:roopa_bn_conversational": ("roopa_bn_conversational", "bn-IN"),
    "sarvam:arnab_bn_conversation": ("arnab_bn_conversation", "bn-IN"),
    "sarvam:simran_en_conversation": ("simran_en_conversation", "en-IN"),
    "sarvam:shubh_en_narration": ("shubh_en_narration", "en-IN"),
    "sarvam:kabir_hi_conversational": ("kabir_hi_conversational", "hi-IN"),
}


class LLMProviderError(Exception):
    """Raised when an upstream AI provider returns an error or invalid config."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def _extract_error_message(raw_body: bytes, status_code: int) -> str:
    text = raw_body.decode("utf-8", errors="replace").strip()
    try:
        parsed = json.loads(text)
    except (json.JSONDecodeError, TypeError):
        parsed = None
    if isinstance(parsed, dict):
        err = parsed.get("error")
        if isinstance(err, dict) and err.get("message"):
            return str(err["message"])
        if parsed.get("message"):
            return str(parsed["message"])
        if parsed.get("detail"):
            return str(parsed["detail"])
    return text[:240] or f"Provider returned HTTP {status_code}"


async def _stream_openai_compatible(
    url: str,
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
    extra_headers: dict[str, str] | None = None,
    max_tokens: int = 4096,
) -> AsyncIterator[str]:
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "User-Agent": "KairoAI/1.0",
    }
    if extra_headers:
        headers.update(extra_headers)

    payload = {
        "model": model,
        "messages": [{"role": "system", "content": SYSTEM_PROMPT}, *messages],
        "stream": True,
        "max_tokens": max_tokens,
    }

    timeout = httpx.Timeout(connect=10.0, read=90.0, write=15.0, pool=10.0)
    async with (
        httpx.AsyncClient(timeout=timeout) as client,
        client.stream("POST", url, headers=headers, json=payload) as resp,
    ):
        if resp.status_code != 200:
            body = await resp.aread()
            raise LLMProviderError(resp.status_code, _extract_error_message(body, resp.status_code))

        async for line in resp.aiter_lines():
            if not line or not line.startswith("data:"):
                continue
            data_str = line[5:].strip()
            if data_str == "[DONE]":
                break
            try:
                chunk = json.loads(data_str)
            except json.JSONDecodeError:
                continue
            choices = chunk.get("choices") or []
            if not choices:
                continue
            delta = choices[0].get("delta") or {}
            token = delta.get("content")
            if token:
                yield token


async def _stream_gemini(
    api_key: str,
    model: str,
    messages: list[dict[str, str]],
) -> AsyncIterator[str]:
    clean_model = model.removeprefix("models/")
    url = (
        f"https://generativelanguage.googleapis.com/v1beta/models/"
        f"{clean_model}:streamGenerateContent?alt=sse&key={api_key}"
    )

    contents: list[dict[str, Any]] = []
    for msg in messages:
        role = "model" if msg["role"] == "assistant" else "user"
        contents.append({"role": role, "parts": [{"text": msg["content"]}]})

    payload = {
        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
        "contents": contents,
        "generationConfig": {"maxOutputTokens": 4096},
    }

    timeout = httpx.Timeout(connect=10.0, read=90.0, write=15.0, pool=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client, client.stream(
        "POST",
        url,
        headers={"Content-Type": "application/json"},
        json=payload,
    ) as resp:
        if resp.status_code != 200:
            body = await resp.aread()
            raise LLMProviderError(resp.status_code, _extract_error_message(body, resp.status_code))

        async for line in resp.aiter_lines():
            if not line or not line.startswith("data:"):
                continue
            data_str = line[5:].strip()
            if not data_str:
                continue
            try:
                chunk = json.loads(data_str)
            except json.JSONDecodeError:
                continue
            candidates = chunk.get("candidates") or []
            if not candidates:
                continue
            parts = (candidates[0].get("content") or {}).get("parts") or []
            for part in parts:
                if part.get("thought"):
                    continue
                text = part.get("text")
                if text:
                    yield text


def resolve_provider_and_model(
    requested_provider: str | None,
    requested_model: str | None,
    settings: Settings,
) -> tuple[str, str]:
    """Validate requested provider/model or fall back to configured defaults."""
    provider = (requested_provider or settings.default_provider).strip().lower()
    model = (requested_model or settings.default_model).strip()

    if provider not in {"sarvam", "groq", "gemini", "openrouter"}:
        raise LLMProviderError(400, f"Unsupported provider: {provider}")

    if not settings.provider_api_key(provider):
        configured = settings.configured_providers()
        if not configured:
            raise LLMProviderError(503, "No AI provider API key is configured on the server.")
        raise LLMProviderError(400, f"API key for provider '{provider}' is not configured.")

    return provider, model


async def stream_chat_completion(
    provider: str,
    model: str,
    messages: list[dict[str, str]],
    settings: Settings,
) -> AsyncIterator[str]:
    """Stream assistant tokens from the selected AI provider."""
    api_key = settings.provider_api_key(provider)
    if not api_key:
        raise LLMProviderError(400, f"API key for provider '{provider}' is not configured.")

    if provider == "sarvam":
        endpoint = (
            "https://api.sarvam.ai/v1/chat/completions"
            if model == "sarvam-105b-conversations"
            else "https://api.sarvam.ai/v2/chat/completions"
        )
        async for chunk in _stream_openai_compatible(
            endpoint,
            api_key,
            model,
            messages,
            extra_headers={"api-subscription-key": api_key},
            max_tokens=8192,
        ):
            yield chunk
        return

    if provider == "groq":
        async for chunk in _stream_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            api_key,
            model,
            messages,
        ):
            yield chunk
        return

    if provider == "openrouter":
        async for chunk in _stream_openai_compatible(
            "https://openrouter.ai/api/v1/chat/completions",
            api_key,
            model,
            messages,
            extra_headers={"X-Title": "KAIRO AI Workspace"},
        ):
            yield chunk
        return

    if provider == "gemini":
        async for chunk in _stream_gemini(api_key, model, messages):
            yield chunk
        return

    raise LLMProviderError(400, f"Unsupported provider: {provider}")


async def _transcribe_with_sarvam(
    file_bytes: bytes,
    filename: str,
    content_type: str,
    sarvam_key: str,
    clean_lang: str,
) -> str:
    clean_mime = (content_type or "audio/webm").split(";")[0].strip() or "audio/webm"
    lang_code = SARVAM_STT_LANG_MAP.get(clean_lang, "unknown")
    headers = {
        "api-subscription-key": sarvam_key,
        "User-Agent": "KairoAI/1.0",
    }
    files = {
        "file": (filename or "recording.webm", file_bytes, clean_mime),
    }
    data = {
        "model": "saaras:v4",
        "mode": "transcribe",
        "language_code": lang_code,
    }

    timeout = httpx.Timeout(connect=10.0, read=45.0, write=30.0, pool=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(
            "https://api.sarvam.ai/speech-to-text",
            headers=headers,
            files=files,
            data=data,
        )

    if resp.status_code != 200:
        raise LLMProviderError(resp.status_code, _extract_error_message(resp.content, resp.status_code))

    payload = resp.json()
    return str(payload.get("transcript") or "").strip()


async def _transcribe_with_groq(
    file_bytes: bytes,
    filename: str,
    content_type: str,
    groq_key: str,
    clean_lang: str,
) -> str:
    headers = {
        "Authorization": f"Bearer {groq_key}",
        "User-Agent": "KairoAI/1.0",
    }
    files = {
        "file": (filename or "recording.webm", file_bytes, content_type or "audio/webm"),
    }
    data: dict[str, str] = {
        "model": "whisper-large-v3-turbo",
        "response_format": "json",
        "temperature": "0",
    }
    if clean_lang and clean_lang != "auto":
        data["language"] = clean_lang

    timeout = httpx.Timeout(connect=10.0, read=60.0, write=30.0, pool=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(
            "https://api.groq.com/openai/v1/audio/transcriptions",
            headers=headers,
            files=files,
            data=data,
        )

    if resp.status_code != 200:
        raise LLMProviderError(resp.status_code, _extract_error_message(resp.content, resp.status_code))

    payload = resp.json()
    return str(payload.get("text") or "").strip()


async def transcribe_audio(
    file_bytes: bytes,
    filename: str,
    content_type: str,
    settings: Settings,
    language: str | None = None,
) -> str:
    """Transcribe speech using Sarvam Saaras v4 first for Indic/English, falling back to Groq Whisper."""
    clean_lang = (language or "").strip().lower()
    if (
        clean_lang
        and clean_lang != "auto"
        and (not clean_lang.isalpha() or not (2 <= len(clean_lang) <= 3))
    ):
        raise LLMProviderError(400, f"Unsupported speech language code: {language}")

    sarvam_key = settings.provider_api_key("sarvam")
    groq_key = settings.provider_api_key("groq")
    if not sarvam_key and not groq_key:
        raise LLMProviderError(400, "No speech-to-text API key (Sarvam or Groq) is configured.")

    if sarvam_key and clean_lang in SARVAM_STT_LANG_MAP:
        try:
            return await _transcribe_with_sarvam(
                file_bytes=file_bytes,
                filename=filename,
                content_type=content_type,
                sarvam_key=sarvam_key,
                clean_lang=clean_lang,
            )
        except (LLMProviderError, httpx.HTTPError) as exc:
            if not groq_key:
                if isinstance(exc, LLMProviderError):
                    raise
                raise LLMProviderError(502, f"Sarvam transcription failed: {exc}") from exc
            logger.warning("Sarvam STT fallback to Groq Whisper after error: %s", exc)

    if not groq_key:
        raise LLMProviderError(400, "GROQ_API_KEY is required for this speech language.")

    return await _transcribe_with_groq(
        file_bytes=file_bytes,
        filename=filename,
        content_type=content_type,
        groq_key=groq_key,
        clean_lang=clean_lang,
    )


async def synthesize_speech(
    text: str,
    voice_id: str,
    rate: float,
    settings: Settings,
) -> bytes:
    """Synthesize expressive neural speech via Sarvam Bulbul v4 Flash and return MP3 bytes."""
    api_key = settings.provider_api_key("sarvam")
    if not api_key:
        raise LLMProviderError(400, "SARVAM_API_KEY is not configured for Bulbul text-to-speech.")

    voice_spec = SARVAM_TTS_VOICES.get(voice_id)
    if not voice_spec:
        raise LLMProviderError(400, f"Unsupported Sarvam voice: {voice_id}")

    speaker, lang_code = voice_spec
    pace = min(2.0, max(0.5, float(rate)))
    capped_text = text.strip()[:2450]

    timeout = httpx.Timeout(connect=10.0, read=45.0, write=15.0, pool=10.0)
    async with httpx.AsyncClient(timeout=timeout) as client:
        resp = await client.post(
            "https://api.sarvam.ai/text-to-speech",
            headers={
                "api-subscription-key": api_key,
                "Content-Type": "application/json",
                "User-Agent": "KairoAI/1.0",
            },
            json={
                "text": capped_text,
                "language_code": lang_code,
                "model": "bulbul:v4-flash",
                "speaker": speaker,
                "pace": pace,
                "output_audio_codec": "mp3",
            },
        )

    if resp.status_code != 200:
        raise LLMProviderError(resp.status_code, _extract_error_message(resp.content, resp.status_code))

    payload = resp.json()
    audios = payload.get("audios") or []
    if not audios:
        raise LLMProviderError(502, "Sarvam text-to-speech returned empty audio.")

    return base64.b64decode(audios[0])
