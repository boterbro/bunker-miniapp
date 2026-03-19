#!/usr/bin/env bash
set -euo pipefail

# Однократный бэкап SQLite БД.
# Скрипт копирует DB_PATH в файл-бэкап с суффиксом .bak_YYYY-MM-DD_HH-MM-SS
# и затем завершает работу (бот/сервер продолжает работать).

cd "$(dirname "$0")/.."  # backend/

PYTHON_BIN="$(command -v python3 || true)"
if [ -z "${PYTHON_BIN}" ]; then
  PYTHON_BIN="$(command -v python || true)"
fi
if [ -z "${PYTHON_BIN}" ]; then
  echo "[backup_db_once] Error: neither python3 nor python found in PATH"
  exit 1
fi

DB_PATH="$("${PYTHON_BIN}" -c "import config; print(config.DB_PATH)")"

STAMP="$(date +%F_%H-%M-%S)"
BACKUP_PATH="${DB_PATH}.bak_${STAMP}"

echo "[backup_db_once] DB_PATH=${DB_PATH}"
echo "[backup_db_once] BACKUP_PATH=${BACKUP_PATH}"

cp "$DB_PATH" "$BACKUP_PATH"

echo "[backup_db_once] Backup complete:"
ls -lh "$BACKUP_PATH"

