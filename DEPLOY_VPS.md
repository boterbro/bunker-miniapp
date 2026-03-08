# Деплой на VPS (Ubuntu 22.04): бот + бэкенд

Пошаговая инструкция для VPS без панели (например, SpaceWeb, FirstVDS).

---

## 1. Подключиться по SSH

На **Windows** открой **PowerShell** или установи [PuTTY](https://www.putty.org/).

В PowerShell выполни (подставь **IP** и **логин** из панели SpaceWeb):

```bash
ssh логин@IP_АДРЕС_VPS
```

Пример: `ssh root@85.123.45.67` или `ssh ubuntu@85.123.45.67`.

При первом подключении спросят про ключ хоста — напиши `yes`, затем введи **пароль** от VPS.

---

## 2. Обновить систему и поставить Python

На сервере (после входа по SSH) выполни по очереди:

```bash
sudo apt update
sudo apt install -y python3 python3-pip python3-venv git
```

Проверь версию (должна быть 3.10 или выше):

```bash
python3 --version
```

---

## 3. Залить проект на сервер

**Вариант А — с твоего компа (если репо не на GitHub):**

На своём компьютере в PowerShell (в папке проекта):

```powershell
scp -r C:\Users\leshs\bunker-miniapp логин@IP_АДРЕС_VPS:~/
```

Подставь логин и IP. Пароль спросит на компе. В результате папка `bunker-miniapp` окажется в домашней директории на VPS.

**Вариант Б — если проект на GitHub:**

На VPS:

```bash
cd ~
git clone https://github.com/ТВОЙ_ЛОГИН/bunker-miniapp.git
cd bunker-miniapp
```

(замени URL на свой репозиторий; если репо приватный — понадобится токен.)

---

## 4. Создать виртуальное окружение и поставить зависимости

На VPS, в папке проекта:

```bash
cd ~/bunker-miniapp
python3 -m venv venv
source venv/bin/activate
pip install -r requirements-amvera.txt
```

Проверь:

```bash
python -c "import fastapi, aiogram; print('OK')"
```

Должно вывести `OK`.

---

## 5. Переменные окружения

Создай файл с настройками (подставь свои значения):

```bash
nano ~/bunker-miniapp/.env
```

Вставь (замени токен и URL на свои):

```env
BOT_TOKEN=токен_от_BotFather
MINIAPP_URL=https://твой-фронт.vercel.app
DATA_DIR=/home/ТВОЙ_ЛОГИН/bunker-miniapp/data
PORT=8000
```

Сохрани: **Ctrl+O**, Enter, затем **Ctrl+X**.

Создай папку для данных и БД:

```bash
mkdir -p ~/bunker-miniapp/data
```

Замени в `.env` `ТВОЙ_ЛОГИН` на реальное имя пользователя (узнать: `whoami` на VPS).

---

## 6. Запуск вручную (проверка)

На VPS:

```bash
cd ~/bunker-miniapp
source venv/bin/activate
export $(grep -v '^#' .env | xargs)
python run_all.py
```

Должны появиться логи бэкенда и бота. Проверь в браузере: `http://IP_АДРЕС_VPS:8000/health` — должен ответить `{"status":"ok"}`. В Telegram открой бота и нажми «Открыть приложение».

Остановка: **Ctrl+C**.

---

## 7. Автозапуск через systemd

Чтобы бот и бэкенд работали после перезагрузки и без открытого SSH:

```bash
sudo nano /etc/systemd/system/bunker.service
```

Вставь (замени `ТВОЙ_ЛОГИН` на имя пользователя VPS, узнать: `whoami`):

```ini
[Unit]
Description=Bunker Mini App (bot + backend)
After=network.target

[Service]
Type=simple
User=ТВОЙ_ЛОГИН
WorkingDirectory=/home/ТВОЙ_ЛОГИН/bunker-miniapp
EnvironmentFile=/home/ТВОЙ_ЛОГИН/bunker-miniapp/.env
ExecStart=/home/ТВОЙ_ЛОГИН/bunker-miniapp/venv/bin/python run_all.py
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Сохрани: **Ctrl+O**, Enter, **Ctrl+X**.

Включи и запусти сервис:

```bash
sudo systemctl daemon-reload
sudo systemctl enable bunker
sudo systemctl start bunker
sudo systemctl status bunker
```

В статусе должно быть `active (running)`. Логи:

```bash
journalctl -u bunker -f
```

Выход из логов: **Ctrl+C**.

---

## 8. Доступ к API снаружи

- Бэкенд слушает порт **8000** (если в `.env` указан `PORT=8000`).
- В панели SpaceWeb открой раздел **Сеть / Firewall** и разреши входящий доступ на порт **8000** (TCP), если есть такие настройки.
- Фронт (Vercel и т.п.) в переменной **VITE_API_URL** укажи: `http://IP_АДРЕС_VPS:8000` (для продакшена потом лучше домен и HTTPS).

---

## Кратко

| Шаг | Действие |
|-----|----------|
| 1 | SSH: `ssh логин@IP` |
| 2 | `sudo apt update && sudo apt install -y python3 python3-pip python3-venv git` |
| 3 | Залить проект (scp с компа или git clone) |
| 4 | `python3 -m venv venv && source venv/bin/activate && pip install -r requirements-amvera.txt` |
| 5 | Создать `.env` (BOT_TOKEN, MINIAPP_URL, DATA_DIR, PORT=8000), папку `data` |
| 6 | Проверка: `python run_all.py`, открыть `http://IP:8000/health` |
| 7 | systemd: создать `bunker.service`, `systemctl enable --now bunker` |
| 8 | Открыть порт 8000 в панели, в фронте указать VITE_API_URL |

После этого бот и бэкенд работают на VPS.

---

## 9. Перенос на основного бота (смена токена)

Чтобы приложение открывалось из **основного** бота, а не тестового:

1. **Поменять токен на VPS**  
   В `.env` замени `BOT_TOKEN` на токен **основного** бота от @BotFather (тот, с которого хочешь открывать мини-приложение). Один и тот же токен используется и лаунчером, и бэкендом (проверка initData).

2. **Перезапустить сервис**  
   ```bash
   sudo systemctl restart bunker
   ```  
   После этого основной бот начнёт показывать кнопку с твоим приложением (значение берётся из `MINIAPP_URL`).

3. **MINIAPP_URL не менять**  
   Это адрес фронта (Web App). Он один и тот же для любого бота: и тестового, и основного. Главное — в `.env` указан рабочий HTTPS-адрес фронта (например, с Vercel).

4. **Фронт и API**  
   - Фронт должен быть собран с **VITE_API_URL** = адрес твоего бэкенда (например `http://IP_VPS:8000` или `https://твой-домен.ru`).  
   - Пользователи открывают основного бота → нажимают кнопку → открывается этот фронт → запросы идут на твой бэкенд. Всё привязано к одному `BOT_TOKEN` (основного бота).

5. **Кнопка в Telegram**  
   Лаунчер при старте сам вызывает `set_chat_menu_button` с `MINIAPP_URL`, поэтому в BotFather ничего настраивать не обязательно. Если кнопка не появилась — можно вручную в @BotFather для основного бота: **/setmenubutton** → Web App → вставить тот же `MINIAPP_URL`.

6. **База и пользователи**  
   - Если хочешь **начать с нуля** под основным ботом — оставь как есть; в `data/bunker.db` будут новые пользователи.  
   - Если нужно **перенести старых пользователей/данные** с тестового бота — скопируй старый `bunker.db` на VPS в папку `data/` (или укажи тот же `DATA_DIR`/файл через `DB_PATH`) и перезапусти сервис.

**Итого для основного бота:** поменять только **BOT_TOKEN** в `.env` и выполнить `sudo systemctl restart bunker`. Остальное (MINIAPP_URL, фронт, VITE_API_URL) уже настроено под то же приложение.
