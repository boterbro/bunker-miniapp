"""
Проверка initData от Telegram Web App (HMAC-SHA256).
Токен бота только на бэкенде.
"""
import hashlib
import hmac
import json
from urllib.parse import parse_qsl

from config import TOKEN


def validate_init_data(init_data: str) -> bool:
    """
    Проверяет подпись initData от Telegram Web App.
    https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
    """
    if not init_data or not TOKEN:
        return False
    try:
        params = dict(parse_qsl(init_data))
        hash_val = params.pop("hash", None)
        if not hash_val:
            return False
        data_check = "\n".join(f"{k}={v}" for k, v in sorted(params.items()))
        secret = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
        computed = hmac.new(secret, data_check.encode(), hashlib.sha256).hexdigest()
        return hmac.compare_digest(computed, hash_val)
    except Exception:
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
