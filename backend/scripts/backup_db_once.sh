#!/usr/bin/env bash
set -euo pipefail

# Однократный бэкап SQLite БД.
# Скрипт копирует DB_PATH в файл-бэкап с суффиксом .bak_YYYY-MM-DD_HH-MM-SS
# и затем завершает работу (бот/сервер продолжает работать).

cd "$(dirname "$0")/.."  # backend/

DB_PATH="$(python -c "import config; print(config.DB_PATH)")"

STAMP="$(date +%F_%H-%M-%S)"
BACKUP_PATH="${DB_PATH}.bak_${STAMP}"

echo "[backup_db_once] DB_PATH=${DB_PATH}"
echo "[backup_db_once] BACKUP_PATH=${BACKUP_PATH}"

cp "$DB_PATH" "$BACKUP_PATH"

echo "[backup_db_once] Backup complete:"
ls -lh "$BACKUP_PATH"

