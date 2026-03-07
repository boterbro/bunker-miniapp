"""Обработка напоминаний: вызов по крону, отправка в Telegram."""
import logging
import os
from datetime import datetime

from fastapi import APIRouter, Header, HTTPException

from database.db import db
from app.telegram_send import send_telegram_message

router = APIRouter()
logger = logging.getLogger(__name__)


@router.post("/process")
def process_reminders(
    x_cron_secret: str | None = Header(None, alias="X-Cron-Secret"),
):
    """
    Найти задачи с remind_at <= now, отправить напоминание в Telegram каждому пользователю,
    сбросить remind_at. Вызывать по крону раз в 1–5 минут.
    В .env задай CRON_SECRET и передавай в заголовке X-Cron-Secret.
    """
    secret = os.getenv("CRON_SECRET", "").strip()
    if secret and x_cron_secret != secret:
        raise HTTPException(status_code=403, detail="Invalid or missing X-Cron-Secret")
    token = os.getenv("BOT_TOKEN", "").strip()
    if not token:
        logger.warning("Reminders: BOT_TOKEN not set")
        return {"ok": False, "sent": 0, "due_count": 0, "error": "BOT_TOKEN not set"}
    now_iso = datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%S")
    tasks = db.get_tasks_due_reminder(now_iso)
    logger.info("Reminders: now_iso=%s, due_count=%s", now_iso, len(tasks))
    sent = 0
    for t in tasks:
        text = f"⏰ Напоминание: «{t['title']}»"
        ok = send_telegram_message(t["user_id"], text, token)
        if ok:
            db.clear_remind_at(t["id"])
            sent += 1
        else:
            logger.warning("Reminders: send failed for task_id=%s user_id=%s", t["id"], t["user_id"])
    return {"ok": True, "sent": sent, "due_count": len(tasks)}
