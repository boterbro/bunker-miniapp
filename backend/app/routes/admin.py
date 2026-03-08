"""API админ-панели: только для user_id из ADMIN_USER_IDS."""
import os
import subprocess
import sys
from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File
from pydantic import BaseModel

from config import DB_PATH, DATA_DIR, UPLOAD_DB_SECRET
from database.db import db
from app.deps import get_user_id, require_admin
from app.telegram_send import send_telegram_message
from mechanics.events import get_event_chances, EVENTS_CONFIG

router = APIRouter()


@router.get("/me")
def admin_me(user_id: int = Depends(get_user_id)):
    """Проверка доступа: 200 — админ, иначе 403. В 403 возвращается your_user_id для проверки в .env."""
    from config import ADMIN_USER_IDS
    if user_id not in ADMIN_USER_IDS:
        raise HTTPException(
            status_code=403,
            detail={"code": "not_admin", "your_user_id": user_id, "hint": "Add this number to ADMIN_USER_IDS in .env and restart backend"},
        )
    return {"is_admin": True, "user_id": user_id}


@router.get("/event-chances")
def admin_event_chances(admin_id: int = Depends(require_admin), user_id: int | None = None):
    """Текущие шансы событий. Без user_id — шансы текущего пользователя (админа). С ?user_id= — шансы указанного игрока."""
    target = user_id if user_id is not None else admin_id
    chances = get_event_chances(target)
    return {
        "chances": [{"name": name, "chance_percent": chance} for name, chance in chances],
        "events_list": [{"id": e["id"], "name": e["name"]} for e in EVENTS_CONFIG],
    }


class ResetCooldownBody(BaseModel):
    user_id: int | None = None


@router.post("/reset-event-cooldown")
def admin_reset_event_cooldown(body: ResetCooldownBody, admin_id: int = Depends(require_admin)):
    """Сбросить кулдаун кнопки «Событие». Без user_id — сброс для текущего пользователя."""
    target = body.user_id if body.user_id is not None else admin_id
    db.clear_last_manual_event_ts(target)
    return {"ok": True, "user_id": target}


@router.get("/players")
def admin_list_players(_: int = Depends(require_admin)):
    """Список всех зарегистрированных игроков: user_id, username."""
    players = db.list_players()
    return {"players": players}


@router.get("/player/{target_user_id}")
def admin_get_player(target_user_id: int, _: int = Depends(require_admin)):
    """Данные игрока: задачи, статы персонажа, инвентарь."""
    player = db.get_player(target_user_id)
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")
    tasks = db.get_tasks_for_user(target_user_id)
    inventory = db.get_inventory(target_user_id)
    spent = player.get("slots_total_spent") or 0
    won = player.get("slots_total_won") or 0
    return {
        "user_id": target_user_id,
        "username": player.get("username") or "",
        "profile_name": player.get("profile_name") or "",
        "coins": player.get("coins", 0),
        "health": player.get("health", 10),
        "hunger": player.get("hunger", 10),
        "thirst": player.get("thirst", 10),
        "tasks": tasks,
        "inventory": inventory,
        "slots_spins_count": player.get("slots_spins_count") or 0,
        "slots_total_spent": spent,
        "slots_total_won": won,
        "slots_net": won - spent,
    }


class AdminUpdatePlayerBody(BaseModel):
    coins: int | None = None
    health: int | None = None
    hunger: int | None = None
    thirst: int | None = None


@router.post("/player/{target_user_id}/reset-slots-stats")
def admin_reset_slots_stats(target_user_id: int, _: int = Depends(require_admin)):
    """Сбросить статистику слотов у игрока (спины, потрачено, выиграно) — как у нового, для проверки рулетки."""
    ok = db.reset_slots_stats(target_user_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Player not found")
    return {"ok": True, "user_id": target_user_id}


class BroadcastBody(BaseModel):
    message: str


@router.post("/broadcast")
def admin_broadcast(body: BroadcastBody, _: int = Depends(require_admin)):
    """Отправить сообщение в чат с ботом всем пользователям (публичная рассылка)."""
    text = (body.message or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="message required")
    token = os.getenv("BOT_TOKEN", "").strip()
    if not token:
        raise HTTPException(status_code=500, detail="BOT_TOKEN not set")
    players = db.list_players()
    sent = 0
    for p in players:
        chat_id = p.get("user_id")
        if chat_id and send_telegram_message(chat_id, text, token):
            sent += 1
    return {"ok": True, "sent": sent, "total": len(players)}


@router.patch("/player/{target_user_id}")
def admin_update_player(target_user_id: int, body: AdminUpdatePlayerBody, _: int = Depends(require_admin)):
    """Изменить монеты и статы персонажа игрока."""
    ok = db.set_player_stats(
        target_user_id,
        coins=body.coins,
        health=body.health,
        hunger=body.hunger,
        thirst=body.thirst,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Player not found")
    player = db.get_player(target_user_id)
    return {
        "ok": True,
        "coins": player.get("coins", 0),
        "health": player.get("health", 10),
        "hunger": player.get("hunger", 10),
        "thirst": player.get("thirst", 10),
    }


@router.post("/upload-merge-db")
async def upload_merge_db(
    x_db_secret: str | None = Header(None, alias="X-DB-Secret"),
    file: UploadFile = File(...),
):
    """Загрузить файл БД (bunker_5.db), сохранить и слить с текущей. Требуется заголовок X-DB-Secret = UPLOAD_DB_SECRET из .env."""
    if not UPLOAD_DB_SECRET or x_db_secret != UPLOAD_DB_SECRET:
        raise HTTPException(status_code=403, detail="Invalid or missing X-DB-Secret")
    out_path = os.path.join(DATA_DIR, "bunker_5.db")
    backup_path = os.path.join(DATA_DIR, "bunker.db.bak")
    try:
        content = await file.read()
        if len(content) < 100:
            raise HTTPException(status_code=400, detail="File too small to be a valid DB")
        with open(out_path, "wb") as f:
            f.write(content)
        if os.path.isfile(DB_PATH):
            import shutil
            shutil.copy2(DB_PATH, backup_path)
        backend_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        script = os.path.join(backend_dir, "scripts", "merge_db.py")
        if not os.path.isfile(script):
            raise HTTPException(status_code=500, detail="merge_db.py not found")
        proc = subprocess.run(
            [sys.executable, script, DB_PATH, out_path],
            cwd=backend_dir,
            capture_output=True,
            text=True,
            timeout=60,
        )
        if proc.returncode != 0:
            raise HTTPException(status_code=500, detail=f"Merge failed: {proc.stderr or proc.stdout}")
        return {"ok": True, "message": "DB merged. Restart bunker: sudo systemctl restart bunker"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
