"""Model discovery endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.schemas import ModelInfoOut

router = APIRouter(tags=["models"])


@router.get("/models", response_model=list[ModelInfoOut])
async def list_available_models(
    settings: Annotated[Settings, Depends(get_settings)],
) -> list[ModelInfoOut]:
    """Return all configured provider models available to the client."""
    return [
        ModelInfoOut(
            provider=spec.provider,
            model=spec.model,
            label=spec.label,
            description=spec.description,
            is_default=(
                spec.provider == settings.default_provider
                and spec.model == settings.default_model
            ),
        )
        for spec in settings.available_models()
    ]
