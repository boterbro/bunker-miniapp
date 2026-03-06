# Выкладка на хостинг (без туннелей)

Фронт — **Vercel** (бесплатно), бэкенд — **Railway** или **Render** (есть бесплатный тариф). Один раз настроил — приложение открывается в Telegram по постоянным HTTPS-ссылкам.

---

## Что нужно

- Аккаунт на [GitHub](https://github.com) и репозиторий с проектом bunker-miniapp. Если репо ещё нет — создай новый на GitHub, залей туда папку `bunker-miniapp` (или весь проект).
- Токен **тестового бота** от @BotFather (тот же, что в `.env` для лаунчера и бэкенда).

---

## 1. Бэкенд (API) на Railway

1. Зайди на [railway.app](https://railway.app), войди через GitHub.
2. **New Project** → **Deploy from GitHub repo** → выбери репозиторий с bunker-miniapp.
3. В проекте появится сервис. Нажми на него → **Settings**:
   - **Root Directory**: укажи `backend` (папка, где лежат `app/`, `database/`, `requirements.txt`).
   - **Build Command**: оставь пустым или `pip install -r requirements.txt`.
   - **Start Command**: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Вкладка **Variables** — добавь переменные:
   - `BOT_TOKEN` = токен твоего тестового бота
   - (по желанию) `DATA_DIR` = `.` — чтобы БД лежала в рабочей папке (на бесплатном тарифе при пересоздании сервиса данные могут сброситься).
5. **Deploy** (или деплой запустится сам). Дождись зелёного статуса.
6. В **Settings** → **Networking** → **Generate Domain**. Скопируй URL вида `https://xxx.up.railway.app` — это адрес API.

---

## 2. Фронт на Vercel

1. Зайди на [vercel.com](https://vercel.com), войди через GitHub.
2. **Add New** → **Project** → импортируй тот же репозиторий bunker-miniapp.
3. В настройках сборки:
   - **Root Directory**: выбери `frontend` (или поставь вручную `frontend`).
   - **Framework Preset**: Vite.
   - **Build Command**: `npm run build`.
   - **Output Directory**: `dist`.
4. **Environment Variables** — добавь одну переменную:
   - Имя: `VITE_API_URL`  
   - Значение: URL бэкенда из шага 1.6, **без слэша в конце**, например `https://xxx.up.railway.app`
5. Нажми **Deploy**. Дождись окончания сборки.
6. Скопируй URL проекта (типа `https://bunker-miniapp-xxx.vercel.app`) — это адрес фронта (мини-приложения).

---

## 3. Бот и Telegram

1. В корне проекта (локально) в `bunker-miniapp/.env` задай:
   ```env
   BOT_TOKEN=твой_токен_тестового_бота
   MINIAPP_URL=https://твой-проект.vercel.app
   ```
   Подставь **точный** URL фронта из Vercel (шаг 2.6).

2. Запусти бота-лаунчер **у себя на компьютере** (одно окно, пока открыт — кнопка в боте будет вести на Vercel):
   ```powershell
   cd bunker-miniapp
   python telegram_launcher_bot.py
   ```
   Либо настрой лаунчера на том же сервере (отдельный воркер/сервис), если не хочешь держать комп включённым.

3. В Telegram открой тестового бота и нажми «Открыть приложение» — откроется сайт с Vercel, запросы пойдут на API на Railway.

---

## База данных

Задачи и профили хранятся в **SQLite** в файле `bunker.db`:

- Путь к файлу: `{DATA_DIR}/bunker.db`. По умолчанию `DATA_DIR` — это `/data` (если папка есть) или текущая папка (`.`).
- На Railway в **Variables** можно задать `DATA_DIR=.` — тогда БД создаётся в рабочей директории сервиса.
- На бесплатном тарифе Railway файловая система **временная**: при пересоздании/редеплое сервиса данные могут пропасть. Для постоянного хранения нужен либо платный том (Volume), либо переход на PostgreSQL и т.п.

Схема БД: таблицы `tasks`, `subtasks`, `players` и др. в `backend/database/db.py`.

---

## Кратко

| Что        | Где      | URL |
|-----------|----------|-----|
| Фронт     | Vercel   | `VITE_API_URL` для сборки; этот же URL → `MINIAPP_URL` у бота |
| API       | Railway  | Сюда фронт ходит по `VITE_API_URL` |
| Бот       | Локально или свой сервер | Только чтобы показывать кнопку с `MINIAPP_URL` |

После деплоя туннели и ngrok не нужны — всё работает по постоянным HTTPS-адресам.
