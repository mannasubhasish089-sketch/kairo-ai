"""Public snapshot sharing endpoints for Chat and Image Studio."""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status

from app.schemas import CreateShareRequest, ShareCreateResponse, SharePublicOut
from app.services.shares import ShareRepository, ShareRepositoryError, get_share_repo

router = APIRouter(tags=["shares"])


@router.post("/shares", response_model=ShareCreateResponse, status_code=status.HTTP_201_CREATED)
async def create_share_link(
    payload: CreateShareRequest,
    repo: Annotated[ShareRepository, Depends(get_share_repo)],
) -> ShareCreateResponse:
    """Create a persistent read-only public snapshot link."""
    try:
        return await repo.create_share(payload)
    except ShareRepositoryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.detail) from exc


@router.get("/shares/{share_id}", response_model=SharePublicOut)
async def get_shared_snapshot(
    share_id: str,
    repo: Annotated[ShareRepository, Depends(get_share_repo)],
) -> SharePublicOut:
    """Fetch a read-only shared chat or image snapshot by share ID."""
    snapshot = await repo.get_share(share_id)
    if snapshot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shared link not found or has been deleted.",
        )
    return snapshot


@router.delete("/shares/{share_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_shared_snapshot(
    share_id: str,
    repo: Annotated[ShareRepository, Depends(get_share_repo)],
    delete_token: Annotated[str | None, Header(alias="X-Share-Delete-Token")] = None,
) -> None:
    """Revoke an existing public share link using the creator's delete token."""
    outcome = await repo.delete_share(share_id, delete_token)
    if outcome == "not_found":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shared link not found.",
        )
    if outcome == "forbidden":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing share delete token.",
        )
