# Telegram Mini App «Бункер»

Отдельный проект: **только Mini App** — backend (FastAPI) + frontend (React, Vite) + SQLite. Без бота (aiogram). Бот «Бункер» существует отдельно и открывает приложение по кнопке меню.

- **Вкладка «Задачи»** — планировщик в стиле «Просто Трекер»: календарь, список задач на день, добавление/редактирование, счётчик «N из M», порядок (вверх/вниз).
- **Вкладка «Персонаж»** — статы (здоровье, голод, жажда, монеты), инвентарь, магазин, случайные события (смерть/воскрешение).
- **Вкладка «Аналитика»** — статистика по дням за неделю, детализация по дню.
- **Настройки** — профиль (имя, часовой пояс, email), просроченные задачи, подсказка про ярлык на главный экран.

Авторизация: по `initData` от Telegram Web App (проверка подписи на backend). Токен бота только на backend.

---

## Локальный запуск

### Backend

Из корня репозитория:

```bash
cd backend
pip install -r requirements.txt
```

Создай файл `backend/.env`:

```env
BOT_TOKEN=your_telegram_bot_token
```

Запуск (обязательно из папки `backend`):

```bash
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

API будет доступен на `http://localhost:8000`. Документация: `http://localhost:8000/docs`.  
БД создаётся в `backend/bunker.db` (если не задан `DATA_DIR`).

### Frontend

В другом терминале:

```bash
cd frontend
npm install
```

Для локальной разработки создай `frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

Запуск:

```bash
npm run dev
```

Открой `http://localhost:5173`. Увидишь интерфейс; без Telegram запросы к API вернут 401 (данные не подгрузятся).

### Проверка в Telegram с ботом на своём компьютере

Чтобы открыть приложение из Telegram по кнопке меню и проверить с реальным `initData`, нужен **HTTPS**. Проще всего использовать туннель (например **ngrok**): пробросить порты 8000 (backend) и 5173 (frontend), в боте задать `MINIAPP_URL` на URL фронта, во фронте `VITE_API_URL` на URL backend. Пошагово: **[docs/LOCAL_TEST.md](docs/LOCAL_TEST.md)**.

### Тест без Telegram

Без валидного `initData` эндпоинты `/me`, `/api/tasks` и т.д. вернут 401. Для отладки можно временно добавить тестовый режим (например, передача `X-Telegram-Init-Data` с тестовой строкой и проверка на backend по другому правилу) — в текущей версии все запросы требуют валидную подпись Telegram. Рекомендуется проверять приложение, открывая его из бота в Telegram.

---

## Деплой

Кратко: [DEPLOY.md](DEPLOY.md).

1. **Backend** — из папки `backend`: `pip install -r requirements.txt`, запуск `uvicorn app.main:app --host 0.0.0.0 --port <PORT>`. Переменные: `BOT_TOKEN`, при необходимости `DATA_DIR`.
2. **Frontend** — в `frontend/.env` укажи `VITE_API_URL=https://адрес-API` (без слэша), `npm run build`, залей `frontend/dist` на любой статический хостинг с HTTPS.
3. **Бот-лаунчер** — в корне `.env`: `BOT_TOKEN`, `MINIAPP_URL=https://адрес-фронта`. Запуск: `pip install -r requirements-launcher.txt`, `python telegram_launcher_bot.py`.

**Один процесс (бэкенд + бот):** из корня `pip install -r backend/requirements.txt -r requirements-launcher.txt`, затем `python run_all.py` — бэкенд слушает порт из `PORT` (по умолчанию 80), бот работает в том же процессе.

---

## Структура проекта

```
bunker-miniapp/
├── backend/
│   ├── app/           # FastAPI: main, auth, deps, routes
│   ├── database/      # SQLite: players, tasks, inventory
│   ├── mechanics/     # события, экономика (магазин)
│   ├── config.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/     # Tasks, Settings, Analytics, Character, Overdue
│   │   └── lib/       # api.js, telegram.js
│   └── package.json
├── docs/
│   ├── PLAN_TG_MINIAPP.md
│   ├── PROMPT_NEW_PROJECT_MINIAPP.md
│   ├── VARIANTY_VYBORA.md
│   └── LOCAL_TEST.md
├── run_all.py         # бэкенд + бот-лаунчер в одном процессе
├── telegram_launcher_bot.py
├── requirements-launcher.txt
├── DEPLOY.md
└── README.md
```

---

## Документация

- [План разработки](docs/PLAN_TG_MINIAPP.md)
- [ТЗ и контекст](docs/PROMPT_NEW_PROJECT_MINIAPP.md)
- [Варианты выбора (стек, архитектура)](docs/VARIANTY_VYBORA.md)
- [Деплой](DEPLOY.md)
