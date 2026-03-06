# Запуск сайта в Telegram через бота

Мини-приложение открывается через **отдельного бота для теста** (не через основной bunker_bot). Создай в @BotFather второго бота именно для запуска приложения — его токен используется в боте-лаунчере и в API (проверка `initData`). Основной бот (bunker_bot) для этого не нужен.

---

## Быстрый старт (ngrok, Windows)

**Токен никому не отправляй и не вставляй в чат.** Храни его только в локальных файлах `.env`.

1. Установи ngrok (если сайт ngrok.com недоступен — скачай с [GitHub Releases](https://github.com/ngrok/ngrok/releases): выбери архив для Windows, распакуй `ngrok.exe` в папку из PATH или в папку bunker-miniapp). Или через winget: `winget install ngrok.ngrok`.
2. Создай в [@BotFather](https://t.me/BotFather) **отдельного бота** для теста (например «Bunker Mini App Test»). Возьми его токен.
3. Один и тот же **BOT_TOKEN** этого бота добавь в два файла внутри **bunker-miniapp**:
   - `bunker-miniapp\.env` — строка: `BOT_TOKEN=твой_токен`  
     (файл создай из `.env.example`, если его нет)
   - `bunker-miniapp\backend\.env` — строка: `BOT_TOKEN=твой_токен`
4. Установи зависимости для бота-лаунчера (один раз). **Обязательно перейди в папку bunker-miniapp** (там лежит файл `requirements-launcher.txt`), затем выполни:
   ```powershell
   cd путь\к\bunker-miniapp
   pip install -r requirements-launcher.txt
   ```
   Если пишет `Could not open requirements file: No such file or directory` — значит команда выполнена не из папки bunker-miniapp. Открой папку bunker-miniapp в проводнике, в адресной строке введи `cmd` или `powershell`, затем в открывшемся терминале: `pip install -r requirements-launcher.txt`.
5. Из папки **bunker-miniapp** в PowerShell выполни:
   ```powershell
   .\run_telegram_ngrok.ps1
   ```
   Скрипт запустит бэкенд, ngrok (два туннеля), подставит HTTPS-адреса, затем фронт и **бота для теста** (лаунчер). Откроется несколько окон — не закрывай их.
6. В Telegram открой **именно этого тестового бота** и нажми кнопку меню или «Открыть приложение» после `/start`.

При следующем запуске ngrok выдаст новые URL — скрипт снова подставит их в `.env`, и всё будет работать.

---

## 1. Токен бота для теста

- Зайди в [@BotFather](https://t.me/BotFather) и создай **нового** бота только для запуска мини-приложения (не основной bunker_bot).
- Токен этого бота должен быть **один и тот же** в боте-лаунчере и в бэкенде мини-приложения (для проверки `initData`).

## 2. Настройка бота-лаунчера (папка `bunker-miniapp`)

В корне `bunker-miniapp` создай `.env` (можно скопировать из `.env.example`):

```env
BOT_TOKEN=123456:ABC-DEF...
```

`MINIAPP_URL` подставит скрипт `run_telegram_ngrok.ps1` после запуска ngrok. Запуск лаунчера вручную: `python telegram_launcher_bot.py` (из папки bunker-miniapp). В чате с этим ботом появится кнопка меню и кнопка после `/start`.

## 3. Настройка бэкенда мини-приложения (папка `bunker-miniapp/backend`)

В `bunker-miniapp/backend` создай или отредактируй `.env`:

```env
BOT_TOKEN=123456:ABC-DEF...
```

Токен должен совпадать с тем, что в корне bunker-miniapp (бот-лаунчер). Иначе проверка `initData` в API не пройдёт и приложение в Telegram не заработает.

Запуск API (из папки `backend`):

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

## 4. Настройка фронта и HTTPS для проверки

Telegram открывает мини-приложение только по **HTTPS**. Локально у тебя обычно только `http://localhost`, поэтому для проверки в Telegram нужен временный HTTPS.

### Вариант A: Cloudflare Tunnel — cloudflared (без регистрации, рекомендуется)

**Аккаунт не нужен.** Работает стабильнее localtunnel, если тот даёт «connection refused».

1. Установи cloudflared:
   - Через winget: `winget install --id Cloudflare.cloudflared`
   - Или скачай exe с [GitHub Releases](https://github.com/cloudflare/cloudflared/releases) (файл `cloudflared-windows-amd64.exe`), переименуй в `cloudflared.exe` и положи в папку из PATH или в `bunker-miniapp`.
2. Запусти бэкенд: из `bunker-miniapp/backend` выполни `uvicorn app.main:app --host 0.0.0.0 --port 8000`. Окно не закрывай.
3. Запусти фронт: из `bunker-miniapp/frontend` выполни `npm run dev`. Окно не закрывай.
4. Открой **первый** новый терминал и выполни:
   ```powershell
   cloudflared tunnel --url http://localhost:5173
   ```
   В выводе появится строка вида `https://xxxx-xxxx.trycloudflare.com` — это URL фронта. Скопируй его.
5. Открой **второй** новый терминал и выполни:
   ```powershell
   cloudflared tunnel --url http://localhost:8000
   ```
   Скопируй второй URL (для API).
6. В файл `bunker-miniapp/.env` добавь или измени (подставь URL из шага 4):
   ```env
   MINIAPP_URL=https://xxxx-xxxx.trycloudflare.com
   ```
7. В файл `bunker-miniapp/frontend/.env` добавь или измени (подставь URL из шага 5):
   ```env
   VITE_API_URL=https://yyyy-yyyy.trycloudflare.com
   ```
   Сохрани файл и **перезапусти** фронт (Ctrl+C в окне с npm run dev, затем снова `npm run dev`).
8. Запусти бота: из папки `bunker-miniapp` выполни `python telegram_launcher_bot.py`.
9. В Telegram открой тестового бота и нажми «Открыть приложение».

Окна с `cloudflared tunnel` не закрывай, пока тестируешь.

---

### Вариант A2: localtunnel (без регистрации)

Если cloudflared недоступен или не ставится — попробуй localtunnel. Нужен Node.js.

1. Бэкенд и фронт уже запущены (см. шаги 2–3 выше).
2. В **первом** новом терминале: `npx localtunnel --port 5173` — скопируй URL фронта.
3. Во **втором** новом терминале: `npx localtunnel --port 8000` — скопируй URL API.
4. Если появится ошибка «connection refused: localtunnel.me» — фаервол или сеть блокирует localtunnel; используй **Вариант A (cloudflared)** выше.
5. Дальше — шаги 6–9 как в Варианте A (подставить URL в `.env`, перезапустить фронт, запустить бота).

---

### Вариант B: ngrok (нужна регистрация)

Ngrok теперь требует аккаунт и authtoken. Если сайт ngrok.com тебе доступен:

1. Зарегистрируйся: https://dashboard.ngrok.com/signup  
2. Возьми authtoken: https://dashboard.ngrok.com/get-started/your-authtoken  
3. В терминале выполни (подставь свой токен):  
   `ngrok config add-authtoken ТВОЙ_AUTHTOKEN`  
4. Дальше можно пользоваться скриптом `run_telegram_ngrok.ps1` или вручную: `ngrok start --all --config ngrok.yml` из папки bunker-miniapp (если есть ngrok.yml с двумя туннелями).

Если ngrok.com недоступен — используй **Вариант A (localtunnel)** выше.

### Вариант C: хостинг (Vercel, Railway и т.п.)

- Разверни фронт на HTTPS (например Vercel) и бэкенд на HTTPS (например Railway).
- В `bunker-miniapp/.env`: `MINIAPP_URL=https://твой-фронт.vercel.app`.
- В `bunker-miniapp/frontend/.env`: `VITE_API_URL=https://твой-api.railway.app`, затем `npm run build` и деплой фронта.
- В бэкенде на сервере в `.env` задай тот же `BOT_TOKEN`, что и у бота-лаунчера.

## 5. Краткий чеклист

- [ ] Отдельный бот для теста создан в @BotFather.
- [ ] Один и тот же `BOT_TOKEN` в `bunker-miniapp/.env` (лаунчер) и в `bunker-miniapp/backend/.env`.
- [ ] `MINIAPP_URL` в `bunker-miniapp/.env` — HTTPS-адрес фронта (подставляет скрипт или задаёшь вручную).
- [ ] `VITE_API_URL` во фронте — HTTPS-адрес бэкенда (и перезапуск фронта после смены URL).
- [ ] Бот-лаунчер запущен; бэкенд мини-приложения запущен и доступен по HTTPS.
- [ ] В Telegram открыт **тестовый бот** → «Открыть приложение» или кнопка после `/start` → открывается сайт.

Если при открытии приложения запросы к API падают с 401 — проверь, что в бэкенде мини-приложения указан тот же `BOT_TOKEN`, что и у бота-лаунчера (тестового бота).
