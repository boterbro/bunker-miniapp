"""Зависимости FastAPI: получение user_id из проверенного initData."""
from fastapi import Header, HTTPException

from app.auth import get_user_id_from_init_data


def get_user_id(
    x_telegram_init_data: str | None = Header(None, alias="X-Telegram-Init-Data"),
) -> int:
    """Требует заголовок X-Telegram-Init-Data с initData; возвращает user_id или 401."""
    if not x_telegram_init_data:
        raise HTTPException(status_code=401, detail="Missing X-Telegram-Init-Data")
    user_id = get_user_id_from_init_data(x_telegram_init_data)
    if user_id is None:
        raise HTTPException(status_code=401, detail="Invalid init data")
    return user_id
