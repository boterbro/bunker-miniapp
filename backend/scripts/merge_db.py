#!/usr/bin/env python3
"""
Слияние данных из второй БД (например bunker_5.db) в текущую (bunker.db).
Запуск: python merge_db.py /path/to/current/bunker.db /path/to/source/bunker_5.db
Или из папки backend: python scripts/merge_db.py ../data/bunker.db ../data/bunker_5.db
"""
import sqlite3
import sys


def get_columns(cursor, table: str) -> list:
    cursor.execute(f"PRAGMA table_info({table})")
    return [row[1] for row in cursor.fetchall()]


def merge_table(cur_conn, src_conn, table: str, pk: str | None = None):
    cur = cur_conn.cursor()
    src = src_conn.cursor()
    src.execute(f"SELECT name FROM sqlite_master WHERE type='table' AND name=?", (table,))
    if not src.fetchone():
        return 0
    cur.execute(f"SELECT name FROM sqlite_master WHERE type='table' AND name=?", (table,))
    if not cur.fetchone():
        return 0
    src_cols = get_columns(src, table)
    cur_cols = get_columns(cur, table)
    common = [c for c in src_cols if c in cur_cols]
    if not common:
        return 0
    placeholders = ",".join("?" * len(common))
    cols = ",".join(common)
    src.execute(f"SELECT {cols} FROM {table}")
    rows = src.fetchall()
    cur.executemany(
        f"INSERT OR REPLACE INTO {table} ({cols}) VALUES ({placeholders})",
        rows,
    )
    return len(rows)


def main():
    if len(sys.argv) != 3:
        print("Использование: python merge_db.py <текущая_бд.db> <исходная_бд_для_слияния.db>")
        sys.exit(1)
    current_path = sys.argv[1]
    source_path = sys.argv[2]
    cur_conn = sqlite3.connect(current_path)
    src_conn = sqlite3.connect(source_path)
    tables = [
        "players",
        "tasks",
        "subtasks",
        "inventory",
        "character_history",
        "event_chances",
        "daily_task_bonus_dates",
    ]
    total = 0
    for table in tables:
        try:
            n = merge_table(cur_conn, src_conn, table)
            if n > 0:
                print(f"  {table}: {n} строк")
                total += n
        except Exception as e:
            print(f"  {table}: ошибка — {e}")
    cur_conn.commit()
    cur_conn.close()
    src_conn.close()
    print(f"Готово. Всего перенесено строк: {total}")


if __name__ == "__main__":
    main()
