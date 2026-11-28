"""Health check endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.config import Settings, get_settings
from app.db import MongoManager, get_mongo_manager
from app.schemas import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse)
async def health_check(
    mongo: Annotated[MongoManager, Depends(get_mongo_manager)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> HealthResponse:
    """Return service health, MongoDB connectivity, and configured AI providers."""
    db_ok = await mongo.ping()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        database="connected" if db_ok else "disconnected",
        configured_providers=settings.configured_providers(),
    )
