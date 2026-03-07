"""
Точка входа для деплоя на Amvera: в одном процессе запускаются
1) FastAPI-бэкенд (uvicorn на порту 80)
2) Бот-лаунчер (aiogram polling).

Переменные окружения задаются в панели Amvera (BOT_TOKEN, MINIAPP_URL, DATA_DIR и т.д.).
"""
import os
import sys
import threading
import asyncio

# Для вывода логов в консоль Amvera
os.environ.setdefault("PYTHONUNBUFFERED", "1")


def run_backend():
    """Запуск uvicorn из папки backend в фоновом потоке."""
    backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
    os.chdir(backend_dir)
    sys.path.insert(0, backend_dir)
    import uvicorn
    port = int(os.getenv("PORT", "80"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, log_level="info")


def main():
    # Запускаем бэкенд в фоновом потоке (Amvera ожидает приложение на порту 80)
    t = threading.Thread(target=run_backend, daemon=True)
    t.start()
    # Даём uvicorn время подняться
    import time
    time.sleep(2)
    # Запускаем бота-лаунчера (блокирующий вызов)
    from telegram_launcher_bot import main as bot_main
    asyncio.run(bot_main())


if __name__ == "__main__":
    main()
