# Автозапуск бункера на VPS (systemd)

Один раз на сервере выполни в консоли:

```bash
chmod +x /root/bunker-miniapp/scripts/start_bunker.sh
sudo cp /root/bunker-miniapp/scripts/bunker.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable bunker
sudo systemctl start bunker
```

Дальше:
- При падении процесс перезапустится через 10 секунд.
- При каждом перезапуске скрипт делает `git pull`, затем запускает бэкенд и бота.
- Логи: `journalctl -u bunker -f`
- Остановить: `sudo systemctl stop bunker`
- Запустить вручную без сервиса: в папке проекта `./scripts/start_bunker.sh` или `python3 run_all.py`
