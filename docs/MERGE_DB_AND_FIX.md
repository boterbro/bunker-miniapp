# Слияние БД и исправление «не подключается к серверу» / админ-панель

## Часть 1. Загрузить bunker (5).db и слить с текущей БД

### Способ А — через API (без transfer.sh)

Если сайты вроде transfer.sh недоступны, можно загрузить БД прямо на бэкенд.

**1. На VPS добавь в `.env` секрет** (один раз):

```bash
nano /root/bunker-miniapp/.env
```

Добавь строку (придумай свою длинную строку):

```env
UPLOAD_DB_SECRET=твой_секрет_для_загрузки_бд_123
```

Сохрани (**Ctrl+O**, Enter, **Ctrl+X**). Перезапусти бункер: `sudo systemctl restart bunker`.

**2. Залить изменения в репо** (если ещё не залиты): в проекте есть endpoint `POST /api/admin/upload-merge-db`. Сделай `git add` / `git commit` / `git push` (или дождись автодеплоя).

**3. На своём компьютере** в PowerShell (в папке, где лежит `bunker (5).db`, например Загрузки):

Подставь **IP_VPS** (например 80.93.52.127) и **секрет** как в `.env`:

```powershell
curl -X POST -H "X-DB-Secret: твой_секрет_для_загрузки_бд_123" -F "file=@C:\Users\leshs\Downloads\bunker (5).db" http://IP_VPS:8000/api/admin/upload-merge-db
```

Если ответ `{"ok":true,"message":"DB merged..."}` — на VPS выполни:

```bash
sudo systemctl restart bunker
```

Готово: данные из bunker (5).db слиты с текущей БД.

---

### Способ Б — через wget (если есть доступная ссылка на файл)

Если у тебя есть прямая ссылка на скачивание файла (другой файлообменник, свой сервер):

```bash
cd /root/bunker-miniapp/data
wget -O bunker_5.db "ССЫЛКА"
cp bunker.db bunker.db.bak
cd /root/bunker-miniapp
python3 backend/scripts/merge_db.py data/bunker.db data/bunker_5.db
sudo systemctl restart bunker
```

---

## Часть 2. «Не удалось подключиться к серверу» и нет статов/здоровья

Фронт (Vercel) при сборке подставляет в код адрес API из переменной **VITE_API_URL**. Если там до сих пор старый адрес (например Railway), запросы уходят не на твой VPS — отсюда ошибка и пустые статы.

### Что сделать

1. Vercel → твой проект (фронт) → **Settings** → **Environment Variables**.
2. Найди **VITE_API_URL**. Поставь значение: **`http://80.93.52.127:8000`** (подставь свой IP VPS). **Без слэша в конце.**
3. Сохрани переменную.
4. Сделай **новый деплой**: **Deployments** → у последнего деплоя три точки → **Redeploy** (или залей новый коммит).

После пересборки фронт будет ходить на бэкенд на VPS — должны заработать статы, здоровье и кнопка «Событие».

**Почему всё равно «не подключается»:** мини-приложение на Vercel открывается по **https**. Если в **VITE_API_URL** указан **http** (например `http://80.93.52.127:8000`), браузер и Telegram блокируют запросы с https-страницы на http (mixed content). Поэтому статы не грузятся и кнопка «Событие» не работает.

**Что сделать:** поднять бэкенд по **https** и указать этот адрес в **VITE_API_URL**.

**Вариант 1 — Cloudflare Tunnel (без своего домена, бесплатно):**

1. Зарегистрируйся на https://one.dash.cloudflare.com (или cloudflare.com).
2. Установи на VPS `cloudflared` и залогинься, создай туннель на порт 8000. Cloudflare выдаст тебе URL вида `https://xxxxx.trycloudflare.com`.
3. В **Vercel** в **VITE_API_URL** укажи этот **https**-URL (без слэша в конце). Сделай Redeploy фронта.
4. В **.env** на VPS в **MINIAPP_URL** оставь URL фронта (Vercel). Перезапусти бункер.

**Вариант 2 — свой домен и сертификат на VPS:**

Если есть домен (например `api.твой-домен.ru`), направь его A-запись на IP VPS, установи nginx и certbot, настрой прокси с SSL на порт 8000. В **VITE_API_URL** укажи `https://api.твой-домен.ru` и сделай Redeploy фронта.

---

## Часть 3. Админ-панель не появляется

1. Узнай свой **Telegram user_id** (число): напиши боту @userinfobot в Telegram.
2. На VPS открой `.env`:
   ```bash
   nano /root/bunker-miniapp/.env
   ```
   Добавь или исправь строку (подставь свой id):
   ```env
   ADMIN_USER_IDS=123456789
   ```
   Сохрани: **Ctrl+O**, Enter, **Ctrl+X**.
3. Перезапусти бункер:
   ```bash
   sudo systemctl restart bunker
   ```
4. Заново открой мини-приложение в Telegram (лучше закрыть и открыть снова). Админ-кнопка должна появиться у пользователя с этим user_id.

---

## Кратко

| Проблема | Действие |
|----------|----------|
| Загрузить БД с компа | Выложить bunker (5).db на transfer.sh, на VPS: wget → merge_db.py → restart bunker |
| Не подключается к серверу / нет статов | Vercel: VITE_API_URL = http://IP_VPS:8000 → Redeploy фронта |
| Нет админ-панели | В .env на VPS: ADMIN_USER_IDS=твой_telegram_id → systemctl restart bunker |
