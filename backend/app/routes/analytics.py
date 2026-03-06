"""API аналитики: статистика по дням за неделю, детализация по дню."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends

from database.db import db
from app.deps import get_user_id

router = APIRouter()


@router.get("/week")
def week_stats(
    user_id: int = Depends(get_user_id),
    week_start: str | None = None,
):
    """За последние 7 дней: по каждому дню total и completed."""
    today = date.today()
    if week_start:
        try:
            start = date.fromisoformat(week_start)
        except ValueError:
            start = today - timedelta(days=6)
    else:
        start = today - timedelta(days=6)
    end = today
    if start > end:
        start, end = end, start
    date_from = start.isoformat()
    date_to = end.isoformat()
    stats = db.get_tasks_stats_by_dates(user_id, date_from, date_to)
    out = {}
    d = start
    while d <= end:
        key = d.isoformat()
        out[key] = stats.get(key, {"total": 0, "completed": 0})
        d += timedelta(days=1)
    return {"stats": out}


def _normalize_date(s: str | None) -> str:
    """Привести к YYYY-MM-DD для сравнения."""
    if not s:
        return ""
    return str(s).split("T")[0].split(" ")[0][:10]


@router.get("/day")
def day_detail(day: str, user_id: int = Depends(get_user_id)):
    """Детализация по одному дню: список задач (какие выполнены, какие нет)."""
    tasks = db.get_tasks_for_user(user_id)
    day_norm = _normalize_date(day)
    day_tasks = [t for t in tasks if _normalize_date(t.get("deadline")) == day_norm]
    return {"day": day, "tasks": day_tasks}
