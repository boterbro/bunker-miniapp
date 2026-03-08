# Деплой

Кратко, что нужно для выкладки на любой хостинг.

- **Бэкенд (API):** из папки `backend`: `pip install -r requirements.txt`, запуск `uvicorn app.main:app --host 0.0.0.0 --port <PORT>`. Нужны переменные: `BOT_TOKEN`, при необходимости `DATA_DIR` или `DB_PATH`.
- **Фронт:** из папки `frontend`: задай `VITE_API_URL=https://адрес-вашего-API` (без слэша в конце), `npm run build`, залей папку `dist` на любой статический хостинг (HTTPS).
- **Бот-лаунчер:** в корне `.env` — `BOT_TOKEN`, `MINIAPP_URL=https://адрес-фронта`. Запуск: `pip install -r requirements-launcher.txt`, `python telegram_launcher_bot.py`. Либо запускай бэкенд и лаунчера одним процессом: из корня `pip install -r backend/requirements.txt -r requirements-launcher.txt`, `python run_all.py` (тогда бэкенд слушает порт из `PORT`, по умолчанию 80).

Подробные шаги под конкретный хостинг (Vercel, Railway и т.д.) настраиваешь по их документации: импорт репо, указание корневой папки (`backend` / `frontend`), переменные окружения, команда старта.
