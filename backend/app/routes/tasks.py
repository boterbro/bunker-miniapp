"""API задач: список по дате, создание, обновление, удаление, порядок, статистика по дням."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from database.db import db
from app.deps import get_user_id

router = APIRouter()


class CreateTaskBody(BaseModel):
    title: str
    category: str = ""
    deadline: str
    order_index: int = 0
    is_important: bool = False
    subtasks: list[str] = []
    remind_at: str | None = None


class ReorderBody(BaseModel):
    task_ids: list[int]


class UpdateTaskBody(BaseModel):
    title: str | None = None
    category: str | None = None
    deadline: str | None = None
    status: str | None = None
    order_index: int | None = None
    is_important: bool | None = None


@router.get("/categories")
def list_categories(user_id: int = Depends(get_user_id)):
    """Список уникальных категорий пользователя (из всех задач)."""
    tasks = db.get_tasks_for_user(user_id)
    categories = sorted({t.get("category") or "" for t in tasks if t.get("category")})
    return {"categories": categories}


@router.get("")
def list_tasks(
    user_id: int = Depends(get_user_id),
    date_from: str | None = None,
    date_to: str | None = None,
    deadline: str | None = None,
):
    """Список задач. deadline — на день; date_from/date_to — за период."""
    tasks = db.get_tasks_for_user(user_id)
    if deadline:
        tasks = [t for t in tasks if t["deadline"] == deadline]
    elif date_from and date_to:
        tasks = [t for t in tasks if date_from <= t["deadline"] <= date_to]
    return {"tasks": tasks}


@router.get("/stats")
def stats_by_dates(
    user_id: int = Depends(get_user_id),
    date_from: str | None = None,
    date_to: str | None = None,
):
    """Агрегат по дням: { date: { total, completed } } для календаря."""
    today = date.today().isoformat()
    if not date_from:
        date_from = (date.today() - timedelta(days=31)).isoformat()
    if not date_to:
        date_to = (date.today() + timedelta(days=31)).isoformat()
    stats = db.get_tasks_stats_by_dates(user_id, date_from, date_to)
    completion_counts = db.get_completion_counts_by_dates(user_id, date_from, date_to)
    return {"stats": stats, "completion_counts": completion_counts}


@router.post("")
def create_task(body: CreateTaskBody, user_id: int = Depends(get_user_id)):
    """Создать задачу (всегда новую, без связки с существующими по названию/дате).
    deadline — YYYY-MM-DD. Опционально subtasks — список заголовков подпунктов."""
    if not body.title.strip():
        raise HTTPException(status_code=400, detail="title required")
    if not body.deadline:
        raise HTTPException(status_code=400, detail="deadline required")
    try:
        task_id = db.add_task(
            user_id,
            body.title.strip(),
            body.category.strip(),
            body.deadline,
            order_index=body.order_index,
            remind_at=body.remind_at,
            is_important=body.is_important,
        )
        for i, st in enumerate(body.subtasks):
            if st and st.strip():
                db.add_subtask(task_id, user_id, st.strip(), i)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Ошибка записи в БД: {type(e).__name__}: {e!s}",
        )
    return {
        "id": task_id,
        "title": body.title,
        "category": body.category,
        "deadline": body.deadline,
        "status": "active",
    }


@router.patch("/{task_id}")
def update_task(task_id: int, body: UpdateTaskBody, user_id: int = Depends(get_user_id)):
    """Обновить задачу (частично)."""
    ok = db.update_task(
        user_id,
        task_id,
        title=body.title,
        category=body.category,
        deadline=body.deadline,
        status=body.status,
        order_index=body.order_index,
        is_important=body.is_important,
    )
    if not ok:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"ok": True}


@router.post("/{task_id}/complete")
def complete_task(task_id: int, user_id: int = Depends(get_user_id)):
    """Отметить задачу выполненной (+10 монет). При полном дне — +5 монет один раз за этот день (day_completed, daily_bonus_awarded); повторно за тот же день не начисляется."""
    day_completed, daily_bonus_awarded = db.complete_task(user_id, task_id)
    return {"ok": True, "day_completed": day_completed, "daily_bonus_awarded": daily_bonus_awarded}


@router.delete("/{task_id}")
def delete_task(task_id: int, user_id: int = Depends(get_user_id)):
    """Удалить задачу."""
    if not db.delete_task(user_id, task_id):
        raise HTTPException(status_code=404, detail="Task not found")
    return {"ok": True}


@router.post("/reorder")
def reorder_tasks(body: ReorderBody, user_id: int = Depends(get_user_id)):
    """Задать порядок задач по списку id."""
    db.set_tasks_order(user_id, body.task_ids)
    return {"ok": True}


@router.get("/{task_id}/subtasks")
def list_subtasks(task_id: int, user_id: int = Depends(get_user_id)):
    """Список подпунктов задачи."""
    subs = db.get_subtasks(task_id, user_id)
    return {"subtasks": subs}


class AddSubtaskBody(BaseModel):
    title: str


@router.post("/{task_id}/subtasks")
def add_subtask_route(task_id: int, body: AddSubtaskBody, user_id: int = Depends(get_user_id)):
    """Добавить подпункт к задаче."""
    if not body.title.strip():
        raise HTTPException(status_code=400, detail="title required")
    sid = db.add_subtask(task_id, user_id, body.title.strip())
    if sid is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"id": sid, "title": body.title.strip(), "completed": False}


class PatchSubtaskBody(BaseModel):
    completed: bool | None = None


@router.patch("/{task_id}/subtasks/{subtask_id}")
def patch_subtask(
    task_id: int, subtask_id: int, body: PatchSubtaskBody,
    user_id: int = Depends(get_user_id),
):
    """Отметить подпункт выполненным/невыполненным."""
    if body.completed is None:
        return {"ok": True}
    ok = db.set_subtask_completed(subtask_id, user_id, body.completed)
    if not ok:
        raise HTTPException(status_code=404, detail="Subtask not found")
    return {"ok": True}
