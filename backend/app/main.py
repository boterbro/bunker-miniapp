"""
FastAPI-приложение для Telegram Mini App «Бункер».
Только API, без бота. Запуск: из папки backend выполнить
  uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
"""
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware

from app.deps import get_user_id
from app.routes import tasks as tasks_router
from app.routes import profile as profile_router
from app.routes import analytics as analytics_router
from app.routes import character as character_router
from app.routes import admin as admin_router
from app.routes import reminders as reminders_router
from database.db import db

app = FastAPI(title="Bunker Mini App API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/tasks/ok")
def tasks_route_check():
    """Проверка, что маршрут /api/tasks доступен. Без авторизации. POST создание — по /api/tasks."""
    return {"ok": True, "message": "POST задачи на этот же хост: POST /api/tasks"}


@app.get("/me")
def me(user_id: int = Depends(get_user_id)):
    """Возвращает user_id и базовые данные профиля после проверки initData."""
    player = db.get_player(user_id)
    name = (player.get("username") or player.get("profile_name") or "") if player else ""
    return {"user_id": user_id, "username": name}


app.include_router(tasks_router.router, prefix="/api/tasks", tags=["tasks"])
app.include_router(profile_router.router, prefix="/api/profile", tags=["profile"])
app.include_router(analytics_router.router, prefix="/api/analytics", tags=["analytics"])
app.include_router(character_router.router, prefix="/api/character", tags=["character"])
app.include_router(admin_router.router, prefix="/api/admin", tags=["admin"])
app.include_router(reminders_router.router, prefix="/api/reminders", tags=["reminders"])
