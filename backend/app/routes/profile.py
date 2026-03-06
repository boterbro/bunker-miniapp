"""API профиля и просроченных задач."""
from datetime import date

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from database.db import db
from app.auth import get_display_name_from_init_data
from app.deps import get_telegram_init_data, get_user_id

router = APIRouter()


class UpdateProfileBody(BaseModel):
    profile_name: str | None = None
    timezone: str | None = None
    email: str | None = None


@router.get("")
def get_profile(
    user_id: int = Depends(get_user_id),
    init_data: str = Depends(get_telegram_init_data),
):
    """Профиль: username, profile_name, timezone, email, created_at. Создаёт игрока при первом заходе."""
    player = db.get_player(user_id)
    display_name = get_display_name_from_init_data(init_data)
    if not player:
        db.create_player(user_id, display_name)
        player = db.get_player(user_id)
    elif not (player.get("username") or "").strip() and display_name:
        db.set_username(user_id, display_name)
        player = db.get_player(user_id)
    profile = db.get_profile(user_id)
    if not profile:
        return {
            "username": "",
            "profile_name": "",
            "timezone": "Europe/Moscow",
            "email": "",
            "created_at": "",
        }
    return profile


@router.patch("")
def update_profile(body: UpdateProfileBody, user_id: int = Depends(get_user_id)):
    """Обновить профиль (только переданные поля)."""
    db.update_profile(
        user_id,
        profile_name=body.profile_name,
        timezone=body.timezone,
        email=body.email,
    )
    return {"ok": True}


@router.get("/overdue")
def overdue_tasks(user_id: int = Depends(get_user_id)):
    """Список просроченных активных задач (deadline < today)."""
    today = date.today().isoformat()
    tasks = db.get_tasks_for_user(user_id)
    overdue = [t for t in tasks if t["status"] == "active" and t["deadline"] < today]
    return {"tasks": overdue}
