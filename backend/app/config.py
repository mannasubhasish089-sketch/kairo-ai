"""Application configuration and priority-ordered model catalog."""

from functools import lru_cache

from pydantic import BaseModel
from pydantic_settings import BaseSettings, SettingsConfigDict


class ModelSpec(BaseModel):
    """Metadata describing a supported AI provider model."""

    provider: str
    model: str
    label: str
    description: str


# Ranked by overall output quality & capability (highest priority first, no numeric prefixes).
MODEL_CATALOG: tuple[ModelSpec, ...] = (
    ModelSpec(
        provider="sarvam",
        model="glm5.3",
        label="GLM-5.3 (Sarvam)",
        description="Flagship Reasoning · Deepest coding, analysis & 1M context",
    ),
    ModelSpec(
        provider="sarvam",
        model="sarvam-105b",
        label="Sarvam 105B",
        description="Flagship Multilingual · Best Bengali & Indian languages + deep reasoning (128K)",
    ),
    ModelSpec(
        provider="groq",
        model="openai/gpt-oss-120b",
        label="GPT-OSS 120B (Groq)",
        description="High Capability · 120B open reasoning on ultra-fast Groq LPU",
    ),
    ModelSpec(
        provider="gemini",
        model="gemini-3.8-flash",
        label="Gemini 3.8 Flash",
        description="Balanced Pro-Speed · Strong multimodal & general reasoning",
    ),
    ModelSpec(
        provider="groq",
        model="qwen/qwen3.8-27b",
        label="Qwen 3.8 27B (Groq)",
        description="Fast Balanced · Crisp coding & direct everyday answers on Groq",
    ),
    ModelSpec(
        provider="sarvam",
        model="sarvam-105b-conversations",
        label="Sarvam 105B Conversational",
        description="Natural Dialogue · Fluid real-time Bengali & multilingual chat",
    ),
    ModelSpec(
        provider="sarvam",
        model="deepseekv4.1-flash-1017",
        label="DeepSeek V4.1 Flash (Sarvam)",
        description="Long-Context Flash · Efficient reasoning across 1M context",
    ),
    ModelSpec(
        provider="sarvam",
        model="gemma4",
        label="Gemma 4 31B (Sarvam)",
        description="Fast Direct · Low-latency answers with 256K context",
    ),
    ModelSpec(
        provider="groq",
        model="openai/gpt-oss-20b",
        label="GPT-OSS 20B (Groq)",
        description="Lightweight Reasoning · Quick everyday tasks on Groq",
    ),
    ModelSpec(
        provider="sarvam",
        model="glm5.3-flash",
        label="GLM-5.3 Flash (Sarvam)",
        description="Ultra-Fast · Speed-focused 1M context responses",
    ),
    ModelSpec(
        provider="gemini",
        model="gemini-flash-lite-latest",
        label="Gemini Flash-Lite",
        description="Ultra-Lite · Lowest-latency quick prompts",
    ),
    ModelSpec(
        provider="openrouter",
        model="openrouter/free",
        label="OpenRouter Free",
        description="Community Free · Auto-routed community models",
    ),
)


class Settings(BaseSettings):
    """Runtime settings loaded from environment variables or .env file."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    mongodb_uri: str = ""
    mongodb_db_name: str = "my_project_chat"
    gemini_api_key: str = ""
    groq_api_key: str = ""
    openrouter_api_key: str = ""
    sarvam_api_key: str = ""
    default_provider: str = "groq"
    default_model: str = "qwen/qwen3.8-27b"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def provider_api_key(self, provider: str) -> str:
        mapping = {
            "gemini": self.gemini_api_key,
            "groq": self.groq_api_key,
            "openrouter": self.openrouter_api_key,
            "sarvam": self.sarvam_api_key,
        }
        return mapping.get(provider, "").strip()

    def configured_providers(self) -> list[str]:
        return [
            p
            for p in ("sarvam", "groq", "gemini", "openrouter")
            if self.provider_api_key(p)
        ]

    def available_models(self) -> list[ModelSpec]:
        configured = set(self.configured_providers())
        return [spec for spec in MODEL_CATALOG if spec.provider in configured]


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()
