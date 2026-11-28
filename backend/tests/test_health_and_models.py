"""Tests for health and model discovery endpoints."""

from httpx import AsyncClient

from tests.conftest import FakeMongoManager


async def test_health_ok(client: AsyncClient) -> None:
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert data["database"] == "connected"
    assert data["configured_providers"] == ["groq", "gemini"]


async def test_health_degraded_when_db_down(
    client: AsyncClient,
    fake_mongo: FakeMongoManager,
) -> None:
    fake_mongo.healthy = False
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "degraded"
    assert data["database"] == "disconnected"


async def test_list_models_filters_by_configured_keys(client: AsyncClient) -> None:
    resp = await client.get("/api/models")
    assert resp.status_code == 200
    models = resp.json()
    providers = {m["provider"] for m in models}
    assert providers == {"groq", "gemini"}
    defaults = [m for m in models if m["is_default"]]
    assert len(defaults) == 1
    assert defaults[0]["model"] == "qwen/qwen3.8-27b"


async def test_models_ordered_by_priority_without_numeric_prefixes(
    client: AsyncClient,
    test_settings,
) -> None:
    test_settings.sarvam_api_key = "test-sarvam"
    test_settings.openrouter_api_key = "test-or"
    resp = await client.get("/api/models")
    assert resp.status_code == 200
    models = resp.json()

    model_ids = [m["model"] for m in models]
    assert model_ids[0] == "glm5.3"
    assert model_ids[1] == "sarvam-105b"
    assert model_ids.index("openai/gpt-oss-120b") < model_ids.index("openai/gpt-oss-20b")
    assert model_ids.index("gemini-3.8-flash") < model_ids.index("gemini-flash-lite-latest")
    assert model_ids[-1] == "openrouter/free"

    for m in models:
        assert not m["label"][0].isdigit()
        assert not m["description"][0].isdigit()
