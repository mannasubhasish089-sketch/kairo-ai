"""Tests for thread CRUD and SSE chat streaming endpoints."""

import json
from typing import Any

from httpx import AsyncClient

from app.services.llm import LLMProviderError


def _parse_sse(raw: str) -> list[tuple[str, dict[str, Any]]]:
    events: list[tuple[str, dict[str, Any]]] = []
    for block in raw.strip().split("\n\n"):
        if not block.strip():
            continue
        event_name = ""
        data_json = "{}"
        for line in block.splitlines():
            if line.startswith("event:"):
                event_name = line[6:].strip()
            elif line.startswith("data:"):
                data_json = line[5:].strip()
        events.append((event_name, json.loads(data_json)))
    return events


async def test_chat_stream_creates_thread_and_persists_messages(
    client: AsyncClient,
    monkeypatch,
) -> None:
    captured_calls: list[tuple[str, str, list[dict[str, str]]]] = []

    async def fake_stream(provider, model, messages, settings):
        captured_calls.append((provider, model, messages))
        for token in ["Hello ", "from ", "Python!"]:
            yield token

    monkeypatch.setattr("app.routers.chat.stream_chat_completion", fake_stream)

    resp = await client.post(
        "/api/chat/stream",
        json={"message": "Build a FastAPI app with streaming support"},
    )
    assert resp.status_code == 200
    assert resp.headers["content-type"].startswith("text/event-stream")

    events = _parse_sse(resp.text)
    assert events[0][0] == "meta"
    thread_id = events[0][1]["thread_id"]
    assert events[0][1]["provider"] == "groq"

    deltas = [data["content"] for ev, data in events if ev == "delta"]
    assert deltas == ["Hello ", "from ", "Python!"]

    assert events[-1][0] == "done"
    assert events[-1][1]["content"] == "Hello from Python!"

    # Verify thread appears in list and detail endpoints
    list_resp = await client.get("/api/threads")
    assert list_resp.status_code == 200
    threads = list_resp.json()
    assert len(threads) == 1
    assert threads[0]["thread_id"] == thread_id
    assert threads[0]["message_count"] == 2

    detail_resp = await client.get(f"/api/threads/{thread_id}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert [m["role"] for m in detail["messages"]] == ["user", "assistant"]
    assert detail["messages"][1]["content"] == "Hello from Python!"


async def test_chat_stream_sends_history_and_supports_regenerate(
    client: AsyncClient,
    monkeypatch,
) -> None:
    turn_histories: list[list[dict[str, str]]] = []
    replies = iter([["First reply"], ["Second reply"], ["Regenerated reply"]])

    async def fake_stream(provider, model, messages, settings):
        turn_histories.append(messages)
        for token in next(replies):
            yield token

    monkeypatch.setattr("app.routers.chat.stream_chat_completion", fake_stream)

    first = await client.post("/api/chat/stream", json={"message": "Hi"})
    thread_id = _parse_sse(first.text)[0][1]["thread_id"]

    await client.post(
        "/api/chat/stream",
        json={"thread_id": thread_id, "message": "How are you?"},
    )
    assert turn_histories[1] == [
        {"role": "user", "content": "Hi"},
        {"role": "assistant", "content": "First reply"},
        {"role": "user", "content": "How are you?"},
    ]

    regen = await client.post(
        "/api/chat/stream",
        json={"thread_id": thread_id, "message": "How are you?", "regenerate": True},
    )
    assert regen.status_code == 200
    assert turn_histories[2] == [
        {"role": "user", "content": "Hi"},
        {"role": "assistant", "content": "First reply"},
        {"role": "user", "content": "How are you?"},
    ]

    detail = (await client.get(f"/api/threads/{thread_id}")).json()
    assert [m["content"] for m in detail["messages"]] == [
        "Hi",
        "First reply",
        "How are you?",
        "Regenerated reply",
    ]


async def test_thread_search_rename_and_delete(
    client: AsyncClient,
    monkeypatch,
) -> None:
    async def fake_stream(provider, model, messages, settings):
        yield "Done"

    monkeypatch.setattr("app.routers.chat.stream_chat_completion", fake_stream)

    r1 = await client.post("/api/chat/stream", json={"message": "C++ pointers guide"})
    tid1 = _parse_sse(r1.text)[0][1]["thread_id"]
    await client.post("/api/chat/stream", json={"message": "Python async basics"})

    # Regex special chars like C++ must be escaped cleanly in search
    search_resp = await client.get("/api/threads", params={"q": "C++"})
    assert search_resp.status_code == 200
    assert len(search_resp.json()) == 1
    assert search_resp.json()[0]["thread_id"] == tid1

    rename_resp = await client.patch(
        f"/api/threads/{tid1}",
        json={"title": "  Modern C++ Notes  "},
    )
    assert rename_resp.status_code == 200
    assert rename_resp.json()["title"] == "Modern C++ Notes"

    bad_rename = await client.patch(f"/api/threads/{tid1}", json={"title": "   "})
    assert bad_rename.status_code == 422

    del_resp = await client.delete(f"/api/threads/{tid1}")
    assert del_resp.status_code == 204

    missing = await client.get(f"/api/threads/{tid1}")
    assert missing.status_code == 404


async def test_stream_errors_handled_cleanly(
    client: AsyncClient,
    monkeypatch,
) -> None:
    bad_provider = await client.post(
        "/api/chat/stream",
        json={"message": "Hello", "provider": "openrouter", "model": "openrouter/free"},
    )
    assert bad_provider.status_code == 400

    async def failing_stream(provider, model, messages, settings):
        raise LLMProviderError(429, "Rate limit reached")
        yield ""

    monkeypatch.setattr("app.routers.chat.stream_chat_completion", failing_stream)

    resp = await client.post("/api/chat/stream", json={"message": "Hello"})
    assert resp.status_code == 200
    events = _parse_sse(resp.text)
    assert events[-1][0] == "error"
    assert "Rate limit reached" in events[-1][1]["detail"]


async def test_transcribe_speech_endpoints(
    client: AsyncClient,
    monkeypatch,
) -> None:
    empty_resp = await client.post(
        "/api/transcribe",
        files={"file": ("empty.webm", b"", "audio/webm")},
    )
    assert empty_resp.status_code == 400

    async def fake_transcribe(file_bytes, filename, content_type, settings):
        assert len(file_bytes) > 0
        assert filename == "voice.webm"
        return "Hello world from speech"

    monkeypatch.setattr("app.routers.chat.transcribe_audio", fake_transcribe)

    ok_resp = await client.post(
        "/api/transcribe",
        files={"file": ("voice.webm", b"fake-audio-bytes", "audio/webm")},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json() == {"text": "Hello world from speech"}

    async def fake_transcribe_with_lang(file_bytes, filename, content_type, settings, language=None):
        assert len(file_bytes) > 0
        assert language == "bn"
        return "বাংলা টেস্ট"

    monkeypatch.setattr("app.routers.chat.transcribe_audio", fake_transcribe_with_lang)
    bn_resp = await client.post(
        "/api/transcribe",
        files={"file": ("voice.webm", b"fake-audio-bytes", "audio/webm")},
        data={"language": "bn"},
    )
    assert bn_resp.status_code == 200
    assert bn_resp.json() == {"text": "বাংলা টেস্ট"}

    async def failing_transcribe(file_bytes, filename, content_type, settings):
        raise LLMProviderError(429, "Transcription rate limited")

    monkeypatch.setattr("app.routers.chat.transcribe_audio", failing_transcribe)
    err_resp = await client.post(
        "/api/transcribe",
        files={"file": ("voice.webm", b"fake-audio-bytes", "audio/webm")},
    )
    assert err_resp.status_code == 429
    assert "Transcription rate limited" in err_resp.json()["detail"]


async def test_sarvam_chat_stt_fallback_and_tts_endpoint(
    client: AsyncClient,
    test_settings,
    monkeypatch,
) -> None:
    test_settings.sarvam_api_key = "test-sarvam"

    async def fake_sarvam_stream(provider, model, messages, settings):
        assert provider == "sarvam"
        assert model == "sarvam-105b"
        yield "নমস্কার"

    monkeypatch.setattr("app.routers.chat.stream_chat_completion", fake_sarvam_stream)
    chat_resp = await client.post(
        "/api/chat/stream",
        json={"message": "Hi", "provider": "sarvam", "model": "sarvam-105b"},
    )
    assert chat_resp.status_code == 200
    events = _parse_sse(chat_resp.text)
    assert events[-1][0] == "done"
    assert events[-1][1]["content"] == "নমস্কার"

    # Sarvam STT preferred when configured, with clean fallback to Groq Whisper if Sarvam fails
    from app.services import llm as llm_svc

    async def failing_sarvam_stt(**kwargs):
        raise LLMProviderError(503, "Temporary busy")

    async def ok_groq_stt(**kwargs):
        assert kwargs["clean_lang"] == "bn"
        return "বাংলা ফলব্যাক"

    monkeypatch.setattr(llm_svc, "_transcribe_with_sarvam", failing_sarvam_stt)
    monkeypatch.setattr(llm_svc, "_transcribe_with_groq", ok_groq_stt)
    fallback_text = await llm_svc.transcribe_audio(
        b"audio-bytes", "voice.webm", "audio/webm;codecs=opus", test_settings, language="bn"
    )
    assert fallback_text == "বাংলা ফলব্যাক"

    async def fake_tts(text, voice_id, rate, settings):
        assert text == "স্বাগতম"
        assert voice_id == "sarvam:roopa_bn_conversational"
        assert rate == 1.1
        return b"ID3-fake-mp3"

    monkeypatch.setattr("app.routers.chat.synthesize_speech", fake_tts)
    tts_resp = await client.post(
        "/api/tts",
        json={"text": "স্বাগতম", "voice_id": "sarvam:roopa_bn_conversational", "rate": 1.1},
    )
    assert tts_resp.status_code == 200
    assert tts_resp.headers["content-type"].startswith("audio/mpeg")
    assert tts_resp.content == b"ID3-fake-mp3"


async def test_image_history_crud_and_search(client: AsyncClient) -> None:
    long_prompt = (
        "A cinematic ultra-detailed futuristic skyscraper district in heavy monsoon rain "
        "with glowing holographic neon reflections on wet obsidian pavement twilight"
    )
    resp = await client.post(
        "/api/images/history",
        json={
            "prompt": long_prompt,
            "src": "data:image/png;base64,AAAA",
            "thumbnail": "data:image/jpeg;base64,BBBB",
            "model": "gpt-image-2.6-flare",
            "model_label": "GPT Image 2.6 Flare (Flagship · OpenAI)",
            "ratio": "16:9",
        },
    )
    assert resp.status_code == 200
    detail = resp.json()
    tid = detail["thread_id"]
    assert detail["kind"] == "image"
    assert len(detail["title"]) <= 54
    assert detail["title"].endswith("…")
    assert detail["preview_image"] == "data:image/jpeg;base64,BBBB"
    assert detail["images"][0]["prompt"] == long_prompt
    assert detail["images"][0]["src"] == "data:image/png;base64,AAAA"

    # Second image in same image session updates preview and count
    resp2 = await client.post(
        "/api/images/history",
        json={
            "thread_id": tid,
            "prompt": "Minimalist glass pavilion at dawn",
            "src": "data:image/png;base64,CCCC",
            "thumbnail": "data:image/jpeg;base64,DDDD",
            "model": "gemini-3.1-flash-image",
            "model_label": "Gemini 3.1 Flash (High Detail · Google)",
            "ratio": "1:1",
        },
    )
    assert resp2.status_code == 200
    detail2 = resp2.json()
    assert detail2["message_count"] == 2
    assert detail2["preview_image"] == "data:image/jpeg;base64,DDDD"

    # Searching a keyword from the end of the long prompt finds this image session
    search_resp = await client.get("/api/threads", params={"q": "twilight"})
    assert search_resp.status_code == 200
    items = search_resp.json()
    assert len(items) == 1
    assert items[0]["kind"] == "image"
    assert items[0]["thread_id"] == tid
    assert items[0]["message_count"] == 2

    # Fetching detail restores full prompt + full images
    got = await client.get(f"/api/threads/{tid}")
    assert got.status_code == 200
    assert got.json()["images"][0]["prompt"] == long_prompt
    first_img_id = got.json()["images"][0]["id"]
    second_img_id = got.json()["images"][1]["id"]

    # Delete one individual image -> thread stays with remaining image and updated preview
    del_one = await client.delete(f"/api/images/history/{tid}/{second_img_id}")
    assert del_one.status_code == 200
    del_one_data = del_one.json()
    assert del_one_data["deleted_thread"] is False
    assert del_one_data["thread"]["message_count"] == 1
    assert del_one_data["thread"]["preview_image"] == "data:image/jpeg;base64,BBBB"

    # Delete the final remaining image -> removes the entire empty image history thread
    del_last = await client.delete(f"/api/images/history/{tid}/{first_img_id}")
    assert del_last.status_code == 200
    assert del_last.json()["deleted_thread"] is True
    assert del_last.json()["thread"] is None

    missing = await client.get(f"/api/threads/{tid}")
    assert missing.status_code == 404
