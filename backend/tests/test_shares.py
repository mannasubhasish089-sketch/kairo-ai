"""Tests for Chat and Image public snapshot sharing endpoints."""

from httpx import AsyncClient

from tests.test_threads_and_chat import _parse_sse


async def test_chat_share_single_and_full_snapshots_survive_thread_deletion(
    client: AsyncClient,
    monkeypatch,
) -> None:
    replies = iter([["First answer"], ["Second answer"]])

    async def fake_stream(provider, model, messages, settings):
        for token in next(replies):
            yield token

    monkeypatch.setattr("app.routers.chat.stream_chat_completion", fake_stream)

    r1 = await client.post("/api/chat/stream", json={"message": "First question"})
    thread_id = _parse_sse(r1.text)[0][1]["thread_id"]

    r2 = await client.post(
        "/api/chat/stream",
        json={"thread_id": thread_id, "message": "Second question"},
    )
    second_msg_id = _parse_sse(r2.text)[-1][1]["message_id"]

    # Create a single-response share targeting the second turn
    single_resp = await client.post(
        "/api/shares",
        json={
            "kind": "chat",
            "scope": "single",
            "thread_id": thread_id,
            "target_id": second_msg_id,
        },
    )
    assert single_resp.status_code == 201
    single_data = single_resp.json()
    assert single_data["kind"] == "chat"
    assert single_data["scope"] == "single"
    assert single_data["delete_token"]
    assert [m["content"] for m in single_data["messages"]] == [
        "Second question",
        "Second answer",
    ]

    # Create a full-chat share
    full_resp = await client.post(
        "/api/shares",
        json={
            "kind": "chat",
            "scope": "full",
            "thread_id": thread_id,
            "target_id": second_msg_id,
        },
    )
    assert full_resp.status_code == 201
    full_data = full_resp.json()
    assert [m["content"] for m in full_data["messages"]] == [
        "First question",
        "First answer",
        "Second question",
        "Second answer",
    ]

    # Deleting the source thread keeps existing snapshot links working
    del_thread = await client.delete(f"/api/threads/{thread_id}")
    assert del_thread.status_code == 204

    public_resp = await client.get(f"/api/shares/{single_data['share_id']}")
    assert public_resp.status_code == 200
    public_data = public_resp.json()
    assert "delete_token" not in public_data
    assert [m["content"] for m in public_data["messages"]] == [
        "Second question",
        "Second answer",
    ]


async def test_image_share_single_full_and_revoke_token_enforcement(
    client: AsyncClient,
) -> None:
    img1_resp = await client.post(
        "/api/images/history",
        json={
            "prompt": "Emerald floating library at twilight",
            "src": "data:image/png;base64,IMGONE",
            "thumbnail": "data:image/jpeg;base64,THUMB1",
            "model": "gpt-image-2.6-flare",
            "model_label": "GPT Image 2.6 Flare",
            "ratio": "16:9",
        },
    )
    assert img1_resp.status_code == 200
    tid = img1_resp.json()["thread_id"]
    img1_id = img1_resp.json()["images"][0]["id"]

    img2_resp = await client.post(
        "/api/images/history",
        json={
            "thread_id": tid,
            "prompt": "Minimal glass dome under aurora",
            "src": "data:image/png;base64,IMGTWO",
            "thumbnail": "data:image/jpeg;base64,THUMB2",
            "model": "gemini-3.1-flash-image",
            "model_label": "Gemini 3.1 Flash",
            "ratio": "1:1",
        },
    )
    assert img2_resp.status_code == 200
    img2_id = img2_resp.json()["images"][1]["id"]

    # Share single image
    single_img_share = await client.post(
        "/api/shares",
        json={
            "kind": "image",
            "scope": "single",
            "thread_id": tid,
            "target_id": img1_id,
        },
    )
    assert single_img_share.status_code == 201
    created_single = single_img_share.json()
    assert len(created_single["images"]) == 1
    assert created_single["images"][0]["prompt"] == "Emerald floating library at twilight"

    # Share full image gallery
    full_img_share = await client.post(
        "/api/shares",
        json={
            "kind": "image",
            "scope": "full",
            "thread_id": tid,
            "target_id": img2_id,
        },
    )
    assert full_img_share.status_code == 201
    created_full = full_img_share.json()
    assert len(created_full["images"]) == 2

    # Revoking requires valid delete token
    share_id = created_single["share_id"]
    bad_del = await client.delete(f"/api/shares/{share_id}")
    assert bad_del.status_code == 403

    wrong_del = await client.delete(
        f"/api/shares/{share_id}",
        headers={"X-Share-Delete-Token": "wrong-token"},
    )
    assert wrong_del.status_code == 403

    ok_del = await client.delete(
        f"/api/shares/{share_id}",
        headers={"X-Share-Delete-Token": created_single["delete_token"]},
    )
    assert ok_del.status_code == 204

    after_del = await client.get(f"/api/shares/{share_id}")
    assert after_del.status_code == 404


async def test_inline_fallback_share_works_without_thread_id(client: AsyncClient) -> None:
    resp = await client.post(
        "/api/shares",
        json={
            "kind": "chat",
            "scope": "single",
            "messages": [
                {"role": "user", "content": "Explain SSE"},
                {"role": "assistant", "content": "Server-Sent Events stream text updates."},
            ],
        },
    )
    assert resp.status_code == 201
    share_id = resp.json()["share_id"]

    fetched = await client.get(f"/api/shares/{share_id}")
    assert fetched.status_code == 200
    assert fetched.json()["title"] == "Explain SSE"
    assert len(fetched.json()["messages"]) == 2
