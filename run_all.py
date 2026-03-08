"""
Точка входа: в одном процессе запускаются
1) FastAPI-бэкенд (uvicorn)
2) Бот-лаунчер (aiogram polling).

Переменные окружения: BOT_TOKEN, MINIAPP_URL, DATA_DIR, PORT и т.д.
"""
import os
import sys
import threading
import asyncio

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
    # Запускаем бэкенд в фоновом потоке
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
