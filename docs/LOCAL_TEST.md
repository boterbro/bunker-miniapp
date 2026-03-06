# Как посмотреть Mini App на своём компьютере и проверить в Telegram

Два варианта: только в браузере (без авторизации) и полноценно в Telegram с твоим ботом.

---

## 1. Быстро посмотреть интерфейс в браузере (без бота)

Подойдёт, чтобы убедиться, что всё собирается и экраны открываются. Запросы к API без Telegram будут возвращать 401, поэтому данные не подгрузятся — только вёрстка.

**Терминал 1 — backend:**

```bash
cd c:\Users\leshs\bunker-miniapp\backend
# Один раз: pip install -r requirements.txt
# Создай backend\.env с строкой: BOT_TOKEN=токен_твоего_бота
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Терминал 2 — frontend:**

```bash
cd c:\Users\leshs\bunker-miniapp\frontend
# Один раз: npm install
# Создай frontend\.env с строкой: VITE_API_URL=http://localhost:8000
npm run dev
```

Открой в браузере: **http://localhost:5173**. Увидишь календарь, кнопки, нижнее меню. При переходах по разделам запросы к API будут с ошибкой 401 (нет initData) — это нормально для такого режима.

---

## 2. Проверить в Telegram с твоим ботом (с авторизацией)

Чтобы открыть приложение из Telegram по кнопке меню и чтобы работали задачи/персонаж, Telegram должен открывать приложение по **HTTPS**. Локальный `http://localhost` из клиента Telegram не подойдёт, поэтому нужен туннель (например **ngrok**).

### Шаг 1. Установи ngrok

- Скачай с https://ngrok.com/download (или `choco install ngrok`).
- По желанию зарегистрируйся и пропиши authtoken.

### Шаг 2. Запусти backend и frontend

**Терминал 1:**

```bash
cd c:\Users\leshs\bunker-miniapp\backend
# В backend\.env должен быть BOT_TOKEN=токен_того_же_бота
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**Терминал 2:**

```bash
cd c:\Users\leshs\bunker-miniapp\frontend
npm run dev
```

Проверь: в браузере http://localhost:5173 открывается, backend на http://localhost:8000/health отвечает `{"status":"ok"}`.

### Шаг 3. Пробрось порты через ngrok

**Терминал 3 — туннель для API:**

```bash
ngrok http 8000
```

В выводе будет строка вида **Forwarding  https://xxxx-xx-xx-xx-xx.ngrok-free.app -> http://localhost:8000**. Это **URL backend** — скопируй его (например `https://abc123.ngrok-free.app`).

**Терминал 4 — туннель для фронта:**

```bash
ngrok http 5173
```

Скопируй **URL frontend** (например `https://def456.ngrok-free.app`).

### Шаг 4. Настрой frontend на туннель API

В `frontend\.env` поставь URL **backend** (из шага 3):

```env
VITE_API_URL=https://abc123.ngrok-free.app
```

(подставь свой URL без слэша в конце.)

Перезапусти dev-сервер фронта (в Терминале 2 останови и снова запусти `npm run dev`), чтобы подхватился новый `VITE_API_URL`.

### Шаг 5. Включи кнопку «Открыть приложение» у бота

В проекте **бота** (bunker_bot) в `.env` или в переменных окружения добавь/измени:

```env
MINIAPP_URL=https://def456.ngrok-free.app
```

(подставь **URL frontend** из ngrok для порта 5173.)

Запусти бота (как обычно, например `python bot.py`). При старте бот выставит кнопку меню на этот URL.

### Шаг 6. Проверка в Telegram

1. Открой своего бота в Telegram.
2. Нажми на кнопку меню (слева от поля ввода).
3. Должна быть опция **«Открыть приложение»** — нажми.
4. Откроется Mini App (через туннель). Должны подгрузиться задачи, профиль, персонаж — запросы идут с валидным initData от Telegram.

Если что-то не грузится — проверь, что в `frontend\.env` указан именно URL **backend**-туннеля, а в боте в `MINIAPP_URL` — URL **frontend**-туннеля, и что оба процесса ngrok запущены.

---

## Краткий чеклист для проверки в Telegram

- [ ] Backend запущен на порту 8000, в `backend\.env` указан `BOT_TOKEN` (токен того же бота).
- [ ] Frontend запущен (`npm run dev`), в `frontend\.env` указан `VITE_API_URL=https://...ngrok...` (URL туннеля на 8000).
- [ ] Два окна ngrok: одно на 8000 (backend), одно на 5173 (frontend).
- [ ] В боте в `.env` задан `MINIAPP_URL=https://...ngrok...` (URL туннеля на 5173).
- [ ] Бот перезапущен после смены `MINIAPP_URL`.
- [ ] В Telegram: меню бота → «Открыть приложение» → открывается приложение и данные подгружаются.

---

**Важно:** Бесплатный ngrok при каждом запуске даёт новый URL. После перезапуска туннелей нужно снова обновить `VITE_API_URL` и `MINIAPP_URL` и перезапустить фронт и бота.
