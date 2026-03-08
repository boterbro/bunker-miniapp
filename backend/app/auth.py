"""
Проверка initData от Telegram Web App (HMAC-SHA256).
Токен бота только на бэкенде.
"""
import hashlib
import hmac
import json
import logging
from urllib.parse import parse_qsl

from config import TOKEN

log = logging.getLogger(__name__)


def validate_init_data(init_data: str) -> bool:
    """
    Проверяет подпись initData от Telegram Web App.
    https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    """
    if not init_data or not TOKEN:
        if not TOKEN:
            log.warning("auth: BOT_TOKEN не задан в config")
        return False
    try:
        params = dict(parse_qsl(init_data))
        hash_val = params.pop("hash", None)
        if not hash_val:
            log.warning("auth: в initData нет hash")
            return False
        data_check = "\n".join(f"{k}={v}" for k, v in sorted(params.items()))
        secret = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
        computed = hmac.new(secret, data_check.encode(), hashlib.sha256).hexdigest().lower()
        hash_val_lower = hash_val.strip().lower()
        if not hmac.compare_digest(computed, hash_val_lower):
            log.warning("auth: подпись initData не совпала (проверь BOT_TOKEN в backend/.env)")
            return False
        return True
    except Exception as e:
        log.warning("auth: ошибка проверки initData: %s", e)
        return False


def get_user_id_from_init_data(init_data: str) -> int | None:
    """Из валидного initData извлекает user_id. Без проверки подписи не вызывать."""
    if not validate_init_data(init_data):
        return None
    try:
        params = dict(parse_qsl(init_data))
        user_str = params.get("user")
        if not user_str:
            return None
        user = json.loads(user_str)
        return int(user.get("id"))
    except Exception:
        return None


def get_display_name_from_init_data(init_data: str) -> str:
    """
    Из валидного initData извлекает отображаемое имя: @username или first_name + last_name.
    Возвращает пустую строку при ошибке или отсутствии данных.
    """
    if not init_data or not validate_init_data(init_data):
        return ""
    try:
        params = dict(parse_qsl(init_data))
        user_str = params.get("user")
        if not user_str:
            return ""
        user = json.loads(user_str)
        username = (user.get("username") or "").strip()
        if username:
            return f"@{username}" if not username.startswith("@") else username
        first = (user.get("first_name") or "").strip()
        last = (user.get("last_name") or "").strip()
        return " ".join(filter(None, [first, last])).strip() or ""
    except Exception:
        return ""
