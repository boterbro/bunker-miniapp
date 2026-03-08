#!/bin/bash
# Перед запуском подтягивает git, затем запускает бэкенд и бота. Для systemd.
cd "$(dirname "$0")/.." || exit 1
git pull
exec python3 run_all.py
