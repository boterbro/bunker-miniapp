"""Отправка сообщений в Telegram от имени бота (напоминания, рассылка)."""
import json
import logging
import urllib.parse
import urllib.request

logger = logging.getLogger(__name__)


def send_telegram_message(chat_id: int, text: str, token: str) -> bool:
    """Отправить сообщение в чат. chat_id для лички = user_id. Уведомление со звуком/вибрацией (disable_notification=False)."""
    if not token or not text:
        return False
    url = f"https://api.telegram.org/bot{token}/sendMessage"
    data = urllib.parse.urlencode({
        "chat_id": chat_id,
        "text": text,
        "disable_notification": "false",
    }).encode()
    req = urllib.request.Request(url, data=data, method="POST", headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            if resp.status != 200:
                return False
            body = resp.read().decode()
            try:
                out = json.loads(body)
                if not out.get("ok", False):
                    logger.warning("Telegram API ok=false: %s", out.get("description", body[:200]))
                    return False
                return True
            except json.JSONDecodeError:
                return True
    except Exception as e:
        logger.warning("Telegram send failed: %s", e)
        return False
