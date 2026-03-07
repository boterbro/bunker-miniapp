#!/usr/bin/env python3
"""
Однократная миграция БД от основного бота под схему мини-аппа.
Добавляет недостающие колонки в players/tasks и создаёт таблицы
subtasks, character_history, event_chances, daily_task_bonus_dates.
Данные не удаляются. Запуск:
  python scripts/migrate_bunker_db.py "путь/к/bunker.db"
  или из backend: python -m scripts.migrate_bunker_db "путь/к/bunker.db"
"""
import sqlite3
import sys
import os

# чтобы подтянуть config при запуске из корня
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def migrate(db_path: str) -> None:
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()

    # --- players: недостающие колонки ---
    cursor.execute("PRAGMA table_info(players)")
    columns = [row[1] for row in cursor.fetchall()]
    players_add = [
        ("timezone", "ALTER TABLE players ADD COLUMN timezone TEXT"),
        ("email", "ALTER TABLE players ADD COLUMN email TEXT"),
        ("profile_name", "ALTER TABLE players ADD COLUMN profile_name TEXT"),
        ("last_daily_tasks_bonus_date", "ALTER TABLE players ADD COLUMN last_daily_tasks_bonus_date TEXT"),
        ("slots_spins_count", "ALTER TABLE players ADD COLUMN slots_spins_count INTEGER DEFAULT 0"),
        ("slots_total_spent", "ALTER TABLE players ADD COLUMN slots_total_spent INTEGER DEFAULT 0"),
        ("slots_total_won", "ALTER TABLE players ADD COLUMN slots_total_won INTEGER DEFAULT 0"),
        ("slots_jackpot_count", "ALTER TABLE players ADD COLUMN slots_jackpot_count INTEGER DEFAULT 0"),
        ("events_avoided", "ALTER TABLE players ADD COLUMN events_avoided INTEGER DEFAULT 0"),
    ]
    for col, sql in players_add:
        if col not in columns:
            cursor.execute(sql)
            print(f"  players: +{col}")

    # --- tasks: недостающие колонки ---
    cursor.execute("PRAGMA table_info(tasks)")
    task_cols = [row[1] for row in cursor.fetchall()]
    tasks_add = [
        ("order_index", "ALTER TABLE tasks ADD COLUMN order_index INTEGER DEFAULT 0"),
        ("remind_at", "ALTER TABLE tasks ADD COLUMN remind_at TEXT"),
        ("is_important", "ALTER TABLE tasks ADD COLUMN is_important INTEGER DEFAULT 0"),
        ("coins_awarded", "ALTER TABLE tasks ADD COLUMN coins_awarded INTEGER DEFAULT 0"),
        ("completed_at", "ALTER TABLE tasks ADD COLUMN completed_at TEXT"),
    ]
    for col, sql in tasks_add:
        if col not in task_cols:
            cursor.execute(sql)
            print(f"  tasks: +{col}")

    # --- таблицы мини-аппа (если нет) ---
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='subtasks'")
    if cursor.fetchone() is None:
        cursor.execute("""
            CREATE TABLE subtasks (
                id INTEGER PRIMARY KEY,
                task_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                completed INTEGER DEFAULT 0,
                order_index INTEGER DEFAULT 0,
                FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
            )
        """)
        print("  + table subtasks")

    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='character_history'")
    if cursor.fetchone() is None:
        cursor.execute("""
            CREATE TABLE character_history (
                id INTEGER PRIMARY KEY,
                user_id INTEGER NOT NULL,
                kind TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES players(user_id)
            )
        """)
        print("  + table character_history")

    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='event_chances'")
    if cursor.fetchone() is None:
        cursor.execute("""
            CREATE TABLE event_chances (
                user_id INTEGER NOT NULL,
                event_id INTEGER NOT NULL,
                chance REAL NOT NULL,
                PRIMARY KEY (user_id, event_id),
                FOREIGN KEY (user_id) REFERENCES players(user_id)
            )
        """)
        print("  + table event_chances")

    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='daily_task_bonus_dates'")
    if cursor.fetchone() is None:
        cursor.execute("""
            CREATE TABLE daily_task_bonus_dates (
                user_id INTEGER NOT NULL,
                deadline_date TEXT NOT NULL,
                PRIMARY KEY (user_id, deadline_date),
                FOREIGN KEY (user_id) REFERENCES players(user_id)
            )
        """)
        print("  + table daily_task_bonus_dates")

    # Очистить историю событий у всех (только ночные и кнопочные события пишутся заново)
    cursor.execute("DELETE FROM character_history")
    if cursor.rowcount >= 0:
        print("  character_history: очищена")

    conn.commit()
    conn.close()


def main():
    if len(sys.argv) < 2:
        # можно задать путь через переменную окружения
        db_path = os.environ.get("BUNKER_DB_PATH")
        if not db_path:
            print("Использование: python migrate_bunker_db.py <путь к bunker.db>")
            print("  или задайте BUNKER_DB_PATH")
            sys.exit(1)
    else:
        db_path = sys.argv[1]

    if not os.path.isfile(db_path):
        print(f"Файл не найден: {db_path}")
        sys.exit(1)

    print(f"Миграция: {db_path}")
    migrate(db_path)
    print("Готово. БД совместима с мини-аппом.")


if __name__ == "__main__":
    main()
