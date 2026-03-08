"""Зависимости FastAPI: получение user_id из проверенного initData."""
import logging
from fastapi import Depends, Header, HTTPException

from app.auth import get_user_id_from_init_data
from config import ADMIN_USER_IDS

log = logging.getLogger(__name__)


def get_telegram_init_data(
    x_telegram_init_data: str | None = Header(None, alias="X-Telegram-Init-Data"),
) -> str:
    """Возвращает заголовок X-Telegram-Init-Data (может быть пустым)."""
    return x_telegram_init_data or ""


def get_user_id(
    x_telegram_init_data: str | None = Header(None, alias="X-Telegram-Init-Data"),
) -> int:
    """Требует заголовок X-Telegram-Init-Data с initData; возвращает user_id или 401."""
    if not x_telegram_init_data:
        log.warning("401: заголовок X-Telegram-Init-Data отсутствует")
        raise HTTPException(status_code=401, detail="Missing X-Telegram-Init-Data")
    user_id = get_user_id_from_init_data(x_telegram_init_data)
    if user_id is None:
        log.warning("401: initData не прошёл проверку (неверная подпись или токен)")
        raise HTTPException(status_code=401, detail="Invalid init data")
    return user_id


def require_admin(user_id: int = Depends(get_user_id)) -> int:
    """Только для админов (user_id в ADMIN_USER_IDS). Иначе 403."""
    if user_id not in ADMIN_USER_IDS:
        raise HTTPException(status_code=403, detail="Admin only")
    return user_id
