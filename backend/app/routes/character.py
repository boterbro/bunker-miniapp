"""API персонажа: статы, инвентарь, магазин, событие, слоты."""
from datetime import date, datetime, timedelta
import random

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from config import get_user_date_after_0300
from database.db import db
from mechanics.economy import calculate_food_price
from mechanics.events import (
    EVENTS_CONFIG,
    select_event,
    apply_event_to_player,
)
from app.auth import get_display_name_from_init_data
from app.deps import get_telegram_init_data, get_user_id

router = APIRouter()

# Краткие подписи для последствий в истории
CONSEQUENCE_LABELS = {
    "health": "HP",
    "hunger": "голод",
    "thirst": "жажда",
    "soup": "суп",
    "water": "вода",
    "coins": "монет",
}


def _format_consequences(cons: dict) -> str:
    """Форматирует последствия для истории: (-2 HP, -3 суп, +15 монет)."""
    if not cons:
        return ""
    parts = []
    for key, delta in cons.items():
        label = CONSEQUENCE_LABELS.get(key, key)
        if delta < 0:
            parts.append(f"{delta} {label}")
        else:
            parts.append(f"+{delta} {label}")
    return "(" + ", ".join(parts) + ")"


def _get_food_price_for_player(user_id: int) -> int:
    """Цена супа/воды по количеству задач на сегодня."""
    player = db.get_player(user_id)
    if not player:
        return 15
    today_str = date.today().isoformat()
    fixed_date = player.get("day_planned_tasks_fixed_date")
    if fixed_date != today_str:
        planned = db.count_tasks_by_date(user_id, today_str)
        db.set_day_planned_tasks_fixed(user_id, planned, today_str)
        return calculate_food_price(planned)
    planned = player.get("day_planned_tasks") or 0
    return calculate_food_price(planned)


# Товары магазина: item_id -> (item_name, price или None для динамической цены)
SHOP_ITEMS = [
    {"id": "soup", "name": "Суп", "emoji": "🥫", "price_dynamic": True},
    {"id": "water", "name": "Вода", "emoji": "💧", "price_dynamic": True},
    {"id": "flashlight", "name": "Фонарик", "emoji": "🔦", "price": 25},
    {"id": "gasmask", "name": "Противогаз", "emoji": "😷", "price": 40},
    {"id": "trap", "name": "Ловушка", "emoji": "🐭", "price": 20},
    {"id": "toolkit", "name": "Ремкомплект", "emoji": "🛠", "price": 35},
    {"id": "medkit", "name": "Аптечка", "emoji": "🩹", "price": 100},
]

ITEM_ID_TO_DB_NAME = {
    "soup": "суп",
    "water": "вода",
    "flashlight": "фонарик",
    "gasmask": "противогаз",
    "trap": "ловушка",
    "toolkit": "ремкомплект",
    "medkit": "аптечка",
}


def _try_apply_night_phase(user_id: int) -> None:
    """Раз в сутки после 3:00 по времени пользователя: −2 голод, −2 жажда, затем одно автособытие."""
    player = db.get_player(user_id)
    if not player:
        return
    tz_str = player.get("timezone") or "Europe/Moscow"
    today = get_user_date_after_0300(tz_str)
    last_auto = player.get("last_auto_event_date") or ""
    if last_auto == today:
        return
    db.change_hunger(user_id, -2)
    db.change_thirst(user_id, -2)
    db.add_character_history(user_id, "night_event", f"Ночной сброс (-2 голод, -2 жажда)")
    event = select_event(user_id)
    result = apply_event_to_player(user_id, event)
    player = db.get_player(user_id)
    if player.get("health", 10) <= 0:
        db.resurrect_player(user_id)
    else:
        cons = event.get("consequences", {})
        suffix = _format_consequences(cons)
        if result == "prevented":
            required = event.get("required_item")
            item_part = f", израсходован: {required}" if required else ""
            msg = f"{event.get('name', 'Событие')}: (избежано{item_part})"
        else:
            msg = f"{event.get('name', 'Событие')}: {event.get('description', '')} {suffix}".strip()
        db.add_character_history(user_id, "night_event", msg)
    db.set_last_auto_event_date(user_id, today)


@router.get("")
def get_character(
    user_id: int = Depends(get_user_id),
    init_data: str = Depends(get_telegram_init_data),
):
    """Статы персонажа и инвентарь. Создаёт игрока при первом заходе."""
    player = db.get_player(user_id)
    display_name = get_display_name_from_init_data(init_data)
    if not player:
        db.create_player(user_id, display_name)
        player = db.get_player(user_id)
    elif not (player.get("username") or "").strip():
        if display_name:
            db.set_username(user_id, display_name)
            player = db.get_player(user_id)
    _try_apply_night_phase(user_id)
    player = db.get_player(user_id)
    inventory = db.get_inventory(user_id)
    tz_str = player.get("timezone") or "Europe/Moscow"
    today = get_user_date_after_0300(tz_str)
    last_regen = player.get("last_hp_regen_date") or ""
    can_regen = (
        player.get("hunger", 0) >= 10
        and player.get("thirst", 0) >= 10
        and last_regen != today
    )
    event_cooldown_remaining_sec = 0
    last_ts = player.get("last_manual_event_ts")
    if last_ts:
        try:
            last_dt = datetime.fromisoformat(last_ts.replace("Z", "+00:00"))
            if last_dt.tzinfo is None:
                last_dt = last_dt.replace(tzinfo=None)
            next_at = last_dt + timedelta(hours=6)
            now = datetime.utcnow()
            if next_at.tzinfo:
                from datetime import timezone
                now = now.replace(tzinfo=timezone.utc)
            if next_at > now:
                event_cooldown_remaining_sec = int((next_at - now).total_seconds())
        except Exception:
            pass
    return {
        "coins": player.get("coins", 0),
        "health": player.get("health", 10),
        "hunger": player.get("hunger", 10),
        "thirst": player.get("thirst", 10),
        "inventory": inventory,
        "can_regen": can_regen,
        "event_cooldown_remaining_sec": event_cooldown_remaining_sec,
        "timezone": tz_str,
    }


@router.post("/regen")
def regen_hp(user_id: int = Depends(get_user_id)):
    """Раз в сутки при полных голоде и жажде: +1 HP. Записывается в историю."""
    player = db.get_player(user_id)
    if not player:
        raise HTTPException(status_code=400, detail="Игрок не создан")
    tz_str = player.get("timezone") or "Europe/Moscow"
    today = get_user_date_after_0300(tz_str)
    last_regen = player.get("last_hp_regen_date") or ""
    if last_regen == today:
        raise HTTPException(status_code=400, detail="Уже использовано сегодня")
    if player.get("hunger", 0) < 10 or player.get("thirst", 0) < 10:
        raise HTTPException(status_code=400, detail="Нужны полные голод и жажда (10/10)")
    db.change_health(user_id, 1)
    db.set_last_hp_regen_date(user_id, today)
    db.add_character_history(user_id, "event", "Восстановление: полное питание (+1 HP)")
    player = db.get_player(user_id)
    return {
        "ok": True,
        "character": {
            "coins": player.get("coins", 0),
            "health": player.get("health", 10),
            "hunger": player.get("hunger", 10),
            "thirst": player.get("thirst", 10),
            "inventory": db.get_inventory(user_id),
            "can_regen": False,
        },
    }


@router.get("/shop")
def get_shop(user_id: int = Depends(get_user_id)):
    """Список товаров с ценами (суп/вода — динамическая цена по задачам на сегодня)."""
    food_price = _get_food_price_for_player(user_id)
    items = []
    for it in SHOP_ITEMS:
        if it.get("price_dynamic"):
            price = food_price
        else:
            price = it["price"]
        items.append({
            "id": it["id"],
            "name": it["name"],
            "emoji": it["emoji"],
            "price": price,
        })
    return {"items": items}


class BuyItemBody(BaseModel):
    item_id: str


class UseItemBody(BaseModel):
    item_id: str  # soup, water, medkit


@router.post("/use")
def use_item(body: UseItemBody, user_id: int = Depends(get_user_id)):
    """Использовать предмет: суп (+2 голод), вода (+2 жажда), аптечка (+3 здоровье)."""
    if body.item_id not in ("soup", "water", "medkit"):
        raise HTTPException(status_code=400, detail="Можно использовать только суп, воду или аптечку")
    item_name = ITEM_ID_TO_DB_NAME[body.item_id]
    qty = db.get_item_quantity(user_id, item_name)
    if qty < 1:
        raise HTTPException(status_code=400, detail="Нет в инвентаре")
    if body.item_id == "soup":
        db.change_hunger(user_id, 2)
        effect = "(+2 голод)"
    elif body.item_id == "water":
        db.change_thirst(user_id, 2)
        effect = "(+2 жажда)"
    else:  # medkit
        db.change_health(user_id, 3)
        effect = "(+3 HP)"
    db.change_inventory(user_id, item_name, -1)
    db.add_character_history(user_id, "use", f"Использовано: {item_name} {effect}")
    player = db.get_player(user_id)
    return {
        "ok": True,
        "item": item_name,
        "character": {
            "coins": player.get("coins", 0),
            "health": player.get("health", 10),
            "hunger": player.get("hunger", 10),
            "thirst": player.get("thirst", 10),
            "inventory": db.get_inventory(user_id),
        },
    }


@router.post("/shop/buy")
def buy_item(body: BuyItemBody, user_id: int = Depends(get_user_id)):
    """Купить предмет. item_id: soup, water, flashlight, gasmask, trap, toolkit, medkit."""
    if body.item_id not in ITEM_ID_TO_DB_NAME:
        raise HTTPException(status_code=400, detail="Unknown item_id")
    item_name = ITEM_ID_TO_DB_NAME[body.item_id]
    # Цена
    if body.item_id in ("soup", "water"):
        price = _get_food_price_for_player(user_id)
    else:
        entry = next((it for it in SHOP_ITEMS if it["id"] == body.item_id), None)
        price = entry["price"] if entry else 0
    player = db.get_player(user_id)
    if not player:
        db.create_player(user_id, "")
        player = db.get_player(user_id)
    coins = player.get("coins", 0)
    if coins < price:
        raise HTTPException(status_code=400, detail="Not enough coins")
    db.change_coins(user_id, -price)
    db.change_inventory(user_id, item_name, 1)
    name_ru = next((it["name"] for it in SHOP_ITEMS if it["id"] == body.item_id), item_name)
    db.add_character_history(user_id, "purchase", f"Куплено: {name_ru} (−{price} монет)")
    return {"ok": True, "item": item_name, "coins_left": coins - price}


EVENT_COOLDOWN_HOURS = 6


def _event_cooldown_remaining(player: dict) -> int:
    """Секунды до снятия кулдауна кнопки «Событие». 0 если можно вызывать."""
    last_ts = player.get("last_manual_event_ts")
    if not last_ts:
        return 0
    try:
        last_dt = datetime.fromisoformat(last_ts.replace("Z", "+00:00"))
        if last_dt.tzinfo is not None:
            last_dt = last_dt.replace(tzinfo=None)
        next_at = last_dt + timedelta(hours=EVENT_COOLDOWN_HOURS)
        now = datetime.utcnow()
        if next_at > now:
            return int((next_at - now).total_seconds())
    except Exception:
        pass
    return 0


@router.post("/event")
def trigger_event(user_id: int = Depends(get_user_id)):
    """
    Получить случайное событие: применяются последствия (или тратится предмет).
    Кулдаун 6 часов. При смерти (health <= 0) — воскрешение.
    """
    player = db.get_player(user_id)
    if not player:
        db.create_player(user_id, "")
        player = db.get_player(user_id)
    remaining = _event_cooldown_remaining(player)
    if remaining > 0:
        raise HTTPException(
            status_code=429,
            detail={"code": "cooldown", "cooldown_remaining_sec": remaining},
        )
    event = select_event(user_id)
    result = apply_event_to_player(user_id, event)
    # Проверка смерти
    player = db.get_player(user_id)
    health = player.get("health", 10)
    died = health <= 0
    if died:
        db.resurrect_player(user_id)
    # Текст ответа
    if result == "prevented":
        text = event.get("avoid_text", "Вы избежали последствий.")
    else:
        text = event.get("description", event.get("name", ""))
        if died and event.get("death_flavor"):
            text = event["death_flavor"]
    character = None
    if not died:
        player = db.get_player(user_id)
        character = {
            "coins": player.get("coins", 0),
            "health": player.get("health", 10),
            "hunger": player.get("hunger", 10),
            "thirst": player.get("thirst", 10),
            "inventory": db.get_inventory(user_id),
        }
    event_name = event.get("name", "Событие")
    if result == "prevented":
        required = event.get("required_item")
        item_part = f", израсходован: {required}" if required else ""
        msg = f"{event_name}: {text} (избежано{item_part})"
    else:
        cons = event.get("consequences", {})
        suffix = _format_consequences(cons)
        msg = f"{event_name}: {text} {suffix}" if suffix else f"{event_name}: {text}"
    db.add_character_history(user_id, "event", msg)
    db.set_last_manual_event_ts(user_id)
    if result == "prevented":
        db.increment_events_avoided(user_id)
    cons = event.get("consequences", {}) if not died else {}
    return {
        "event": {
            "id": event.get("id"),
            "name": event.get("name"),
            "short": event.get("short"),
        },
        "result": result,
        "died": died,
        "text": text,
        "consequences": cons,
        "character": character,
    }


# Слоты: символы и веса
SLOTS_SYMBOLS = ["soup", "water", "medkit", "flashlight"]
# Обычные веса: победы частые (~44% спинов), но матожидание < 10 — игрок потихоньку в минусе
SLOTS_WEIGHTS = [0.46, 0.22, 0.22, 0.10]
# Первые 10 спинов — «удача новичка»: суп чаще, за 10 круток игрок в плюсе на ~15–25 монет
SLOTS_BEGINNER_WEIGHTS = [0.58, 0.16, 0.16, 0.10]
# Спины 10–30 — плавный переход к обычным весам
SLOTS_COST = 10
SLOTS_JACKPOT = 30
SLOTS_TWO_SOUP = 15
SLOTS_BEGINNER_SPINS = 10
SLOTS_TAPER_SPINS = 30


def _slots_weights(spins_count: int, net_profit: int = 0) -> list:
    """Веса: если игрок в плюсе (net_profit > 0), снижаем шансы супа, чтобы незаметно уводить в минус."""
    if net_profit > 0:
        if net_profit >= 80:
            return [0.22, 0.28, 0.28, 0.22]
        if net_profit >= 50:
            return [0.26, 0.26, 0.26, 0.22]
        if net_profit >= 25:
            return [0.30, 0.26, 0.26, 0.18]
        return [0.34, 0.26, 0.26, 0.14]
    if spins_count < SLOTS_BEGINNER_SPINS:
        return SLOTS_BEGINNER_WEIGHTS
    if spins_count < SLOTS_TAPER_SPINS:
        t = (spins_count - SLOTS_BEGINNER_SPINS) / (SLOTS_TAPER_SPINS - SLOTS_BEGINNER_SPINS)
        return [
            SLOTS_BEGINNER_WEIGHTS[i] * (1 - t) + SLOTS_WEIGHTS[i] * t
            for i in range(4)
        ]
    return SLOTS_WEIGHTS


def _spin_slots(spins_count: int = 999, net_profit: int = 0) -> list:
    """Три символа; тройка не-суп запрещена — заменяем третий."""
    weights = _slots_weights(spins_count, net_profit)
    s1 = random.choices(SLOTS_SYMBOLS, weights=weights, k=1)[0]
    s2 = random.choices(SLOTS_SYMBOLS, weights=weights, k=1)[0]
    s3 = random.choices(SLOTS_SYMBOLS, weights=weights, k=1)[0]
    if s1 == s2 == s3 and s1 != "soup":
        others = [x for x in SLOTS_SYMBOLS if x != s1]
        s3 = random.choice(others)
    return [s1, s2, s3]


def _slots_payout(symbols: list) -> int:
    if symbols[0] == symbols[1] == symbols[2] == "soup":
        return SLOTS_JACKPOT
    soup_count = sum(1 for s in symbols if s == "soup")
    if soup_count == 2:
        return SLOTS_TWO_SOUP
    return 0


@router.post("/slots")
def spin_slots(user_id: int = Depends(get_user_id)):
    """Слоты: 10 монет за спин. 3× суп = 30, 2× суп = 15. Учёт спинов и статистики; первые 5 спинов — удача новичка."""
    player = db.get_player(user_id)
    if not player:
        raise HTTPException(status_code=400, detail="Игрок не создан")
    coins = player.get("coins", 0)
    if coins < SLOTS_COST:
        raise HTTPException(status_code=400, detail="Недостаточно монет (нужно 10)")
    spins_count = player.get("slots_spins_count") or 0
    total_spent = player.get("slots_total_spent") or 0
    total_won = player.get("slots_total_won") or 0
    net_profit = total_won - total_spent
    db.change_coins(user_id, -SLOTS_COST)
    symbols = _spin_slots(spins_count, net_profit)
    payout = _slots_payout(symbols)
    if payout > 0:
        db.change_coins(user_id, payout)
    db.update_slots_stats(user_id, SLOTS_COST, payout)
    if payout >= SLOTS_JACKPOT:
        db.add_character_history(user_id, "slots_win", f"Слоты: три супа! +{SLOTS_JACKPOT} монет")
    elif payout > 0:
        db.add_character_history(user_id, "slots_win", f"Слоты: два супа, +{payout} монет")
    else:
        db.add_character_history(user_id, "event", "Слоты: −10 монет")
    player = db.get_player(user_id)
    return {
        "symbols": symbols,
        "payout": payout,
        "character": {
            "coins": player.get("coins", 0),
            "health": player.get("health", 10),
            "hunger": player.get("hunger", 10),
            "thirst": player.get("thirst", 10),
            "inventory": db.get_inventory(user_id),
        },
        "slots_spins_count": player.get("slots_spins_count", 0),
        "slots_total_spent": player.get("slots_total_spent", 0),
        "slots_total_won": player.get("slots_total_won", 0),
    }


@router.get("/history")
def get_history(user_id: int = Depends(get_user_id)):
    """История событий и покупок (чатыми сообщениями, старые сверху)."""
    items = db.get_character_history(user_id)
    return {"items": items}


# Достижения: id, короткое название, описание, цель, тип (ключ для current)
ACHIEVEMENTS_CONFIG = [
    {"id": "first_steps", "name": "Первые шаги", "description": "Выполнить 10 задач", "target": 10, "type": "tasks_completed"},
    {"id": "worker", "name": "Трудяга", "description": "Выполнить 50 задач", "target": 50, "type": "tasks_completed"},
    {"id": "deadline_master", "name": "Мастер дедлайнов", "description": "Выполнить 100 задач", "target": 100, "type": "tasks_completed"},
    {"id": "survivor", "name": "Снайпер", "description": "Пережить 5 событий с предметом", "target": 5, "type": "events_avoided"},
    {"id": "jackpot", "name": "Джекпот", "description": "Выиграть три супа в слотах", "target": 1, "type": "slots_jackpot"},
    {"id": "lucky", "name": "Везёт", "description": "Три раза выиграть джекпот в слотах", "target": 3, "type": "slots_jackpot"},
    {"id": "rhythm", "name": "В ритме", "description": "3 дня подряд закрыть хотя бы 1 задачу", "target": 3, "type": "streak_days"},
]


def _current_streak_days(user_id: int) -> int:
    """Текущая серия дней подряд с хотя бы одной выполненной задачей (от сегодня в прошлое)."""
    today = date.today()
    date_to = today.isoformat()
    date_from = (today - timedelta(days=14)).isoformat()
    counts = db.get_completion_counts_by_dates(user_id, date_from, date_to)
    streak = 0
    d = today
    for _ in range(14):
        key = d.isoformat()
        if (counts.get(key) or 0) >= 1:
            streak += 1
        else:
            break
        d -= timedelta(days=1)
    return streak


@router.get("/achievements")
def get_achievements(user_id: int = Depends(get_user_id)):
    """Список достижений с прогрессом: current, target, progress (0..1)."""
    player = db.get_player(user_id)
    tasks_completed = db.get_tasks_completed_count(user_id)
    events_avoided = (player or {}).get("events_avoided") or 0
    slots_jackpot = db.get_slots_jackpot_count(user_id)
    streak_days = _current_streak_days(user_id)
    by_type = {
        "tasks_completed": tasks_completed,
        "events_avoided": events_avoided,
        "slots_jackpot": slots_jackpot,
        "streak_days": streak_days,
    }
    result = []
    for a in ACHIEVEMENTS_CONFIG:
        t = a["type"]
        target = a["target"]
        current = min(by_type.get(t, 0), target)
        progress = current / target if target else 1.0
        result.append({
            "id": a["id"],
            "name": a["name"],
            "description": a["description"],
            "target": target,
            "current": current,
            "progress": round(progress, 2),
        })
    return {"achievements": result}


@router.get("/events/list")
def list_events():
    """Список событий (для справки)."""
    return {"events": [{"id": e["id"], "name": e["name"], "short": e["short"]} for e in EVENTS_CONFIG]}
