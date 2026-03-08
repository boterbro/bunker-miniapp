# HTTPS для бэкенда через Cloudflare Tunnel (вариант 1)

Чтобы фронт на Vercel (https) мог вызывать API без блокировки (mixed content), бэкенд должен быть по **https**. Cloudflare Tunnel даёт бесплатный https-адрес без своего домена.

---

## Шаг 1. Установить cloudflared на VPS

В VNC (или SSH) выполни:

```bash
wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared-linux-amd64.deb
```

Если ошибка «architecture» (не amd64), попробуй arm64:

```bash
wget -q https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb
sudo dpkg -i cloudflared-linux-arm64.deb
```

Проверка: `cloudflared --version` — должна вывести версию.

---

## Шаг 2. Первый запуск и получение https-URL

Запусти туннель к локному порту 8000 (на нём слушает бункер):

```bash
cloudflared tunnel --url http://127.0.0.1:8000
```

В логах появится строка вида:

```
https://xxxxx-xx-xx-xx-xx.trycloudflare.com
```

**Скопируй этот адрес** — это твой https-URL для API. Окно не закрывай (пока туннель работает).

---

## Шаг 3. Подставить URL во фронт (Vercel)

1. Vercel → проект (фронт) → **Settings** → **Environment Variables**.
2. Переменная **VITE_API_URL** — поставь значение **скопированный https-адрес**, **без слэша в конце**.  
   Пример: `https://xxxxx-xx-xx-xx-xx.trycloudflare.com`
3. Сохрани. **Deployments** → у последнего деплоя три точки → **Redeploy**.

После редеплоя фронт будет ходить на API по https — статы, кнопка «Событие» и админка должны заработать.

---

## Шаг 4. Запускать туннель постоянно (systemd)

Чтобы туннель не падал при выходе из VNC и поднимался после перезагрузки.

Создай unit (одна команда — весь блок от `sudo tee` до `EOF`):

```bash
sudo tee /etc/systemd/system/cloudflared-tunnel.service << 'EOF'
[Unit]
Description=Cloudflare Tunnel to bunker backend
After=network.target bunker.service

[Service]
Type=simple
ExecStart=/usr/bin/cloudflared tunnel --url http://127.0.0.1:8000
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
```

Если при старте сервиса будет ошибка «not found», узнай путь: `which cloudflared` и подставь его в `ExecStart=` (часто `/usr/bin/cloudflared` после установки .deb).

Потом:

```bash
sudo systemctl daemon-reload
sudo systemctl enable cloudflared-tunnel
sudo systemctl start cloudflared-tunnel
sudo systemctl status cloudflared-tunnel
```

**Важно:** при старте через systemd cloudflared снова выдаёт **новый** trycloudflare.com URL (он пишется в журнал). Один раз после первого запуска сервиса посмотри URL:

```bash
journalctl -u cloudflared-tunnel -n 30 --no-pager
```

Найди в выводе строку `https://....trycloudflare.com`. Если она **отличается** от той, что ты уже вставил в Vercel — обнови **VITE_API_URL** в Vercel на этот новый URL и сделай Redeploy. Дальше URL будет одним и тем же при перезапусках сервиса (обычно не меняется).

---

## Кратко

| Шаг | Действие |
|-----|----------|
| 1 | На VPS: `wget` + `dpkg -i` пакета cloudflared |
| 2 | `cloudflared tunnel --url http://127.0.0.1:8000` → скопировать https-URL |
| 3 | Vercel: VITE_API_URL = этот https-URL → Redeploy |
| 4 | Создать `cloudflared-tunnel.service`, включить и запустить; при необходимости обновить URL в Vercel по логам |

После этого запросы с Vercel идут на бэкенд по https, mixed content не блокируется.
