"""FastAPI application entry point."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.config import get_settings
from app.db import MongoManager
from app.routers import chat, health, models, shares


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        mongo = MongoManager(settings)
        app.state.mongo = mongo
        await mongo.connect()
        try:
            yield
        finally:
            await mongo.close()

    app = FastAPI(
        title="KAIRO AI Chat API",
        version="0.1.0",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router, prefix="/api")
    app.include_router(models.router, prefix="/api")
    app.include_router(chat.router, prefix="/api")
    app.include_router(shares.router, prefix="/api")

    @app.exception_handler(PyMongoError)
    async def pymongo_exception_handler(_request: Request, _exc: PyMongoError) -> JSONResponse:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "detail": (
                    "Database temporarily unavailable. Ensure MongoDB Atlas Network Access "
                    "allows cloud connections (0.0.0.0/0)."
                )
            },
        )

    return app


app = create_app()
