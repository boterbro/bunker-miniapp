# Деплой через VNC-консоль (без SSH)

Если SSH не открыт или не работает, всё можно сделать из **VNC-консоли** в панели SpaceWeb.

---

## 0. Подготовка: код на GitHub

Чтобы забрать проект на сервер без SSH, он должен быть в репозитории на GitHub.

- Если репо уже есть — запомни его URL, например: `https://github.com/ТВОЙ_ЛОГИН/bunker-miniapp`
- Если нет — создай репозиторий на GitHub, залей туда папку `bunker-miniapp` (включая `run_all.py`, `requirements-amvera.txt`, папку `backend` и т.д.) и скопируй URL репо.

---

## 1. Открыть VNC-консоль

В панели VPS нажми **«Перейти в VNC-консоль»** (или «Консоль»). Откроется окно с чёрным экраном и приглашением входа.

Введи **логин** (часто `root`) и **пароль** от VPS. После входа увидишь приглашение вроде `root@vps#bunker:~#` — это командная строка Linux.

---

## 2. Обновить систему и поставить софт

Скопируй и вставь по одной строке (в VNC вставка может быть через правую кнопку мыши или Ctrl+Shift+V):

```bash
apt update
```

Нажми Enter. Потом:

```bash
apt install -y python3 python3-pip python3-venv git
```

Подтверди установку, если спросит (Y и Enter). Дождись окончания.

---

## 3. Скачать проект с GitHub

Подставь **свой** URL репозитория (и ветку, если не `main`):

```bash
cd /root
git clone https://github.com/ТВОЙ_ЛОГИН/bunker-miniapp.git
cd bunker-miniapp
```

Если репо приватный, Git попросит логин и токен — введи их. Если репо публичный, клонирование пройдёт без запроса.

Проверь, что файлы на месте:

```bash
ls -la
```

Должны быть папки `backend`, `venv` (пока нет — создадим дальше), файлы `run_all.py`, `requirements-amvera.txt` и т.д.

---

## 4. Виртуальное окружение и зависимости

```bash
cd /root/bunker-miniapp
python3 -m venv venv
source venv/bin/activate
pip install -r requirements-amvera.txt
```

Проверка:

```bash
python -c "import fastapi, aiogram; print('OK')"
```

Должно вывести `OK`.

---

## 5. Папка для данных и файл .env

Создай папку для БД:

```bash
mkdir -p /root/bunker-miniapp/data
```

Создай файл с переменными (подставь свои значения):

```bash
nano /root/bunker-miniapp/.env
```

В открывшемся редакторе вставь (замени токен и URL на свои):

```env
BOT_TOKEN=токен_от_BotFather
MINIAPP_URL=https://твой-фронт.vercel.app
DATA_DIR=/root/bunker-miniapp/data
PORT=8000
```

Сохрани: **Ctrl+O**, Enter, затем **Ctrl+X**.

---

## 6. Проверка запуска

Не выходя из папки проекта и с активированным venv (`source venv/bin/activate`):

```bash
cd /root/bunker-miniapp
source venv/bin/activate
set -a
source .env
set +a
python run_all.py
```

Должны пойти логи бэкенда и бота. Проверка API с другого устройства или с телефона: в браузере открой `http://80.93.52.127:8000/health` — должен ответить `{"status":"ok"}` (если порт 8000 открыт в файрволе хостера).

Остановка: **Ctrl+C**.

---

## 7. Автозапуск через systemd

**Вариант А — без вставки из буфера (рекомендуется, если консоль не принимает вставку):**

Файл сервиса уже лежит в репозитории: `deploy/bunker.service`.

1. **На своём компьютере** (в папке проекта): закоммить и запушь добавленный файл `deploy/bunker.service` в GitHub (если ещё не пушил).
2. **На сервере в VNC** выполни по очереди (всё короткие команды, можно набрать вручную):

```bash
cd /root/bunker-miniapp
git pull
sudo cp deploy/bunker.service /etc/systemd/system/bunker.service
systemctl daemon-reload
systemctl enable bunker
systemctl start bunker
systemctl status bunker
```

Готово. В статусе должно быть `active (running)`.

---

**Вариант Б — вручную через nano:**

Создай файл сервиса: `nano /etc/systemd/system/bunker.service`, вставь содержимое из файла `deploy/bunker.service` в репозитории (если консоль умеет вставку). Сохрани: **Ctrl+O**, Enter, **Ctrl+X**. Дальше те же команды: `systemctl daemon-reload`, `enable`, `start`, `status`.

В статусе должно быть `active (running)`. Логи в реальном времени:

```bash
journalctl -u bunker -f
```

Выход: **Ctrl+C**.

---

## 8. Открыть порт 8000 (если есть ufw)

Чтобы к API можно было обращаться снаружи (`http://IP:8000`):

```bash
ufw allow 8000/tcp
ufw allow 22/tcp
ufw --force enable
```

Если команды `ufw` нет или хостинг управляет файрволом сам — открой порт **8000** в панели SpaceWeb (Сеть / Файрвол), если такой раздел есть.

---

## 9. (По желанию) Включить SSH для следующих разов

Чтобы потом подключаться по SSH с компа:

```bash
apt install -y openssh-server
systemctl enable ssh
systemctl start ssh
ufw allow 22/tcp
ufw --force enable
```

Пароль для `root` ты уже знаешь. В панели хостера при необходимости открой входящий порт **22** (если есть настройки файрвола).

---

## Кратко по шагам

| Шаг | Действие |
|-----|----------|
| 0 | Код в репозитории на GitHub |
| 1 | VNC-консоль → логин/пароль |
| 2 | `apt update && apt install -y python3 python3-pip python3-venv git` |
| 3 | `git clone ... bunker-miniapp && cd bunker-miniapp` |
| 4 | `python3 -m venv venv && source venv/bin/activate && pip install -r requirements-amvera.txt` |
| 5 | `mkdir data`, создать `.env` через `nano` |
| 6 | Запуск вручную: `source .env` и `python run_all.py` |
| 7 | Сервис `bunker.service` и `systemctl enable --now bunker` |
| 8 | Открыть порт 8000 (ufw или панель) |

После этого бот и бэкенд работают; для смены на основного бота меняешь **BOT_TOKEN** в `.env` и делаешь `systemctl restart bunker`.

---

## 10. Автодеплой при пуше в GitHub

Чтобы при каждом `git push` на GitHub сервер сам подтягивал код и перезапускал приложение:

### На сервере

1. **Добавь в `.env` секрет для вебхука** (придумай длинную случайную строку):
   ```bash
   nano /root/bunker-miniapp/.env
   ```
   Добавь строку (подставь свой секрет):
   ```env
   WEBHOOK_SECRET=твой_длинный_секрет_например_abc123xyz789
   ```
   Сохрани: **Ctrl+O**, Enter, **Ctrl+X**.

2. **Подтяни из репо файлы деплоя:**
   ```bash
   cd /root/bunker-miniapp
   git pull
   ```

3. **Сделай скрипт исполняемым и включи сервис вебхука:**
   ```bash
   chmod +x /root/bunker-miniapp/deploy/deploy.sh
   sudo cp /root/bunker-miniapp/deploy/deploy-webhook.service /etc/systemd/system/
   sudo systemctl daemon-reload
   sudo systemctl enable deploy-webhook
   sudo systemctl start deploy-webhook
   sudo systemctl status deploy-webhook
   ```

4. **Открой порт 9000** (если есть ufw):
   ```bash
   sudo ufw allow 9000/tcp
   sudo ufw reload
   ```
   В панели хостера при необходимости открой входящий порт **9000** (TCP).

### В GitHub

1. Репозиторий **bunker-miniapp** → **Settings** → **Webhooks** → **Add webhook**.
2. **Payload URL:** `http://IP_ТВОЕГО_VPS:9000/webhook` (например `http://80.93.52.127:9000/webhook`).
3. **Content type:** `application/json`.
4. **Secret:** тот же секрет, что в `.env` (WEBHOOK_SECRET).
5. **Which events:** **Just the push event**.
6. **Add webhook**.

После каждого пуша в ветку **main** (или **master**) сервер выполнит `git pull` и `systemctl restart bunker` — приложение обновится автоматически.
