"""
SQLite БД: players, tasks, inventory. Схема совместима с ботом «Бункер».
"""
import logging
import sqlite3
from collections import defaultdict

logger = logging.getLogger(__name__)
from datetime import date
from typing import Any, Dict, List

from config import DB_PATH, get_moscow_regen_date, get_user_date_after_0300, get_user_today


class Database:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self.init_db()

    def init_db(self):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS players (
                user_id INTEGER PRIMARY KEY,
                coins INTEGER DEFAULT 50,
                health INTEGER DEFAULT 10,
                hunger INTEGER DEFAULT 10,
                thirst INTEGER DEFAULT 10,
                day_planned_tasks INTEGER DEFAULT 0,
                username TEXT,
                last_manual_event_ts TEXT,
                day_planned_tasks_fixed_date TEXT,
                life_started_at TEXT,
                last_event_id INTEGER,
                last_auto_event_date TEXT,
                last_hp_regen_date TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute('''CREATE TABLE IF NOT EXISTS inventory 
            (id INTEGER PRIMARY KEY, user_id INTEGER, item_name TEXT, quantity INTEGER DEFAULT 1)''')
        cursor.execute('''CREATE TABLE IF NOT EXISTS tasks 
            (id INTEGER PRIMARY KEY, user_id INTEGER, title TEXT, category TEXT, deadline DATE, status TEXT DEFAULT 'active')''')
        cursor.execute('PRAGMA table_info(players)')
        columns = [row[1] for row in cursor.fetchall()]
        if 'username' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN username TEXT')
        if 'last_manual_event_ts' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN last_manual_event_ts TEXT')
        if 'day_planned_tasks_fixed_date' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN day_planned_tasks_fixed_date TEXT')
        if 'life_started_at' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN life_started_at TEXT')
        if 'last_event_id' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN last_event_id INTEGER')
        if 'last_auto_event_date' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN last_auto_event_date TEXT')
        if 'last_hp_regen_date' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN last_hp_regen_date TEXT')
        if 'timezone' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN timezone TEXT')
        if 'email' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN email TEXT')
        if 'profile_name' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN profile_name TEXT')
        if 'last_daily_tasks_bonus_date' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN last_daily_tasks_bonus_date TEXT')
        if 'slots_spins_count' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN slots_spins_count INTEGER DEFAULT 0')
        if 'slots_total_spent' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN slots_total_spent INTEGER DEFAULT 0')
        if 'slots_total_won' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN slots_total_won INTEGER DEFAULT 0')
        if 'slots_jackpot_count' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN slots_jackpot_count INTEGER DEFAULT 0')
        if 'events_avoided' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN events_avoided INTEGER DEFAULT 0')
        if 'total_deaths' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN total_deaths INTEGER DEFAULT 0')
        if 'deaths_from_rarest_event' not in columns:
            cursor.execute('ALTER TABLE players ADD COLUMN deaths_from_rarest_event INTEGER DEFAULT 0')
        cursor.execute('PRAGMA table_info(tasks)')
        task_cols = [row[1] for row in cursor.fetchall()]
        if 'order_index' not in task_cols:
            cursor.execute('ALTER TABLE tasks ADD COLUMN order_index INTEGER DEFAULT 0')
        if 'remind_at' not in task_cols:
            cursor.execute('ALTER TABLE tasks ADD COLUMN remind_at TEXT')
        if 'is_important' not in task_cols:
            cursor.execute('ALTER TABLE tasks ADD COLUMN is_important INTEGER DEFAULT 0')
        if 'coins_awarded' not in task_cols:
            cursor.execute('ALTER TABLE tasks ADD COLUMN coins_awarded INTEGER DEFAULT 0')
        if 'completed_at' not in task_cols:
            cursor.execute('ALTER TABLE tasks ADD COLUMN completed_at TEXT')
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS subtasks (
                id INTEGER PRIMARY KEY,
                task_id INTEGER NOT NULL,
                title TEXT NOT NULL,
                completed INTEGER DEFAULT 0,
                order_index INTEGER DEFAULT 0,
                FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
            )
        ''')
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS character_history (
                id INTEGER PRIMARY KEY,
                user_id INTEGER NOT NULL,
                kind TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES players(user_id)
            )
        ''')
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS event_chances (
                user_id INTEGER NOT NULL,
                event_id INTEGER NOT NULL,
                chance REAL NOT NULL,
                PRIMARY KEY (user_id, event_id),
                FOREIGN KEY (user_id) REFERENCES players(user_id)
            )
        ''')
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS daily_task_bonus_dates (
                user_id INTEGER NOT NULL,
                deadline_date TEXT NOT NULL,
                PRIMARY KEY (user_id, deadline_date),
                FOREIGN KEY (user_id) REFERENCES players(user_id)
            )
        ''')
        conn.commit()
        conn.close()

    def create_player(self, user_id: int, username: str):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        bunker_date = get_moscow_regen_date()
        cursor.execute(
            'INSERT OR IGNORE INTO players (user_id, username, life_started_at) VALUES (?, ?, ?)',
            (user_id, username or "", bunker_date),
        )
        cursor.execute(
            'UPDATE players SET life_started_at = ?, username = ? WHERE user_id = ? AND life_started_at IS NULL',
            (bunker_date, username or "", user_id),
        )
        conn.commit()
        conn.close()

    def set_username(self, user_id: int, username: str) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE players SET username = ? WHERE user_id = ?', (username or "", user_id))
        conn.commit()
        conn.close()

    def get_profile(self, user_id: int) -> Dict[str, Any] | None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'SELECT username, profile_name, timezone, email, created_at FROM players WHERE user_id = ?',
            (user_id,),
        )
        row = cursor.fetchone()
        conn.close()
        if not row:
            return None
        return {
            "username": row[0] or "",
            "profile_name": row[1] or "",
            "timezone": row[2] or "Europe/Moscow",
            "email": row[3] or "",
            "created_at": row[4] or "",
        }

    def update_profile(
        self,
        user_id: int,
        *,
        profile_name: str | None = None,
        timezone: str | None = None,
        email: str | None = None,
    ) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        updates, args = [], []
        if profile_name is not None:
            updates.append("profile_name = ?")
            args.append(profile_name)
        if timezone is not None:
            updates.append("timezone = ?")
            args.append(timezone)
        if email is not None:
            updates.append("email = ?")
            args.append(email)
        if updates:
            args.append(user_id)
            cursor.execute(f"UPDATE players SET {', '.join(updates)} WHERE user_id = ?", args)
        conn.commit()
        conn.close()

    def get_player(self, user_id: int) -> Dict[str, Any] | None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT * FROM players WHERE user_id = ?', (user_id,))
        row = cursor.fetchone()
        desc = cursor.description
        conn.close()
        if row and desc:
            return dict(zip([c[0] for c in desc], row))
        return None

    def change_health(self, user_id: int, delta: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT health FROM players WHERE user_id = ?', (user_id,))
        row = cursor.fetchone()
        if row is None:
            conn.close()
            return
        new_value = max(0, min(10, row[0] + delta))
        cursor.execute('UPDATE players SET health = ? WHERE user_id = ?', (new_value, user_id))
        conn.commit()
        conn.close()

    def change_hunger(self, user_id: int, delta: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT hunger FROM players WHERE user_id = ?', (user_id,))
        row = cursor.fetchone()
        if row is None:
            conn.close()
            return
        new_value = max(0, min(10, row[0] + delta))
        cursor.execute('UPDATE players SET hunger = ? WHERE user_id = ?', (new_value, user_id))
        conn.commit()
        conn.close()

    def change_thirst(self, user_id: int, delta: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT thirst FROM players WHERE user_id = ?', (user_id,))
        row = cursor.fetchone()
        if row is None:
            conn.close()
            return
        new_value = max(0, min(10, row[0] + delta))
        cursor.execute('UPDATE players SET thirst = ? WHERE user_id = ?', (new_value, user_id))
        conn.commit()
        conn.close()

    def change_coins(self, user_id: int, delta: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT coins FROM players WHERE user_id = ?', (user_id,))
        row = cursor.fetchone()
        if row is None:
            conn.close()
            return
        new_value = max(0, row[0] + delta)
        cursor.execute('UPDATE players SET coins = ? WHERE user_id = ?', (new_value, user_id))
        conn.commit()
        conn.close()

    def set_last_manual_event_ts(self, user_id: int) -> None:
        from datetime import datetime
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE players SET last_manual_event_ts = ? WHERE user_id = ?', (datetime.utcnow().isoformat(), user_id))
        conn.commit()
        conn.close()

    def clear_last_manual_event_ts(self, user_id: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE players SET last_manual_event_ts = NULL WHERE user_id = ?', (user_id,))
        conn.commit()
        conn.close()

    def list_players(self) -> List[Dict[str, Any]]:
        """Список всех игроков: user_id, username (для админки). username или profile_name."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT user_id, username, profile_name FROM players ORDER BY user_id')
        rows = cursor.fetchall()
        conn.close()
        return [
            {"user_id": r[0], "username": (r[1] or "").strip() or (r[2] or "").strip() or ""}
            for r in rows
        ]

    def set_player_stats(self, user_id: int, *, coins: int | None = None, health: int | None = None, hunger: int | None = None, thirst: int | None = None) -> bool:
        """Установить статы персонажа (для админки). Значения в допустимых границах."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT user_id FROM players WHERE user_id = ?', (user_id,))
        if cursor.fetchone() is None:
            conn.close()
            return False
        if coins is not None:
            cursor.execute('UPDATE players SET coins = ? WHERE user_id = ?', (max(0, coins), user_id))
        if health is not None:
            cursor.execute('UPDATE players SET health = ? WHERE user_id = ?', (max(0, min(10, health)), user_id))
        if hunger is not None:
            cursor.execute('UPDATE players SET hunger = ? WHERE user_id = ?', (max(0, min(10, hunger)), user_id))
        if thirst is not None:
            cursor.execute('UPDATE players SET thirst = ? WHERE user_id = ?', (max(0, min(10, thirst)), user_id))
        conn.commit()
        conn.close()
        return True

    def get_inventory(self, user_id: int) -> List[Dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT item_name, quantity FROM inventory WHERE user_id = ? ORDER BY item_name', (user_id,))
        rows = cursor.fetchall()
        conn.close()
        return [{"item_name": r[0], "quantity": r[1]} for r in rows]

    def get_item_quantity(self, user_id: int, item_name: str) -> int:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT quantity FROM inventory WHERE user_id = ? AND item_name = ?', (user_id, item_name))
        row = cursor.fetchone()
        conn.close()
        return row[0] if row else 0

    def change_inventory(self, user_id: int, item_name: str, delta: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT quantity FROM inventory WHERE user_id = ? AND item_name = ?', (user_id, item_name))
        row = cursor.fetchone()
        if row:
            new_quantity = row[0] + delta
            if new_quantity > 0:
                cursor.execute('UPDATE inventory SET quantity = ? WHERE user_id = ? AND item_name = ?', (new_quantity, user_id, item_name))
            else:
                cursor.execute('DELETE FROM inventory WHERE user_id = ? AND item_name = ?', (user_id, item_name))
        elif delta > 0:
            cursor.execute('INSERT INTO inventory (user_id, item_name, quantity) VALUES (?, ?, ?)', (user_id, item_name, delta))
        conn.commit()
        conn.close()

    def add_character_history(self, user_id: int, kind: str, message: str) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        try:
            cursor.execute('''
                CREATE TABLE IF NOT EXISTS character_history (
                    id INTEGER PRIMARY KEY,
                    user_id INTEGER NOT NULL,
                    kind TEXT NOT NULL,
                    message TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            ''')
            cursor.execute(
                'INSERT INTO character_history (user_id, kind, message) VALUES (?, ?, ?)',
                (user_id, kind, message),
            )
            conn.commit()
            logger.debug("character_history: user_id=%s kind=%s", user_id, kind)
        except Exception as e:
            conn.rollback()
            logger.exception("add_character_history failed: user_id=%s kind=%s: %s", user_id, kind, e)
            raise
        finally:
            conn.close()

    def clear_all_character_history(self) -> None:
        """Очистить историю событий у всех пользователей."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('DELETE FROM character_history')
        conn.commit()
        conn.close()

    def get_character_history(self, user_id: int, limit: int = 200) -> List[Dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        try:
            cursor.execute(
                'SELECT id, kind, message, created_at FROM character_history WHERE user_id = ? ORDER BY id ASC LIMIT ?',
                (user_id, limit),
            )
            rows = cursor.fetchall()
            return [
                {"id": r[0], "kind": r[1], "message": r[2], "created_at": r[3]}
                for r in rows
            ]
        except sqlite3.OperationalError as e:
            if "no such table" in str(e).lower():
                logger.warning("character_history table missing, returning empty list")
                return []
            raise
        finally:
            conn.close()

    def get_tasks_completed_count(self, user_id: int) -> int:
        """Число задач, когда-либо отмеченных выполненными (completed_at IS NOT NULL)."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            "SELECT COUNT(*) FROM tasks WHERE user_id = ? AND completed_at IS NOT NULL",
            (user_id,),
        )
        n = cursor.fetchone()[0] or 0
        conn.close()
        return n

    def get_slots_jackpot_count(self, user_id: int) -> int:
        """Число выигрышей «три супа» в слотах (из players.slots_jackpot_count)."""
        player = self.get_player(user_id)
        return (player or {}).get("slots_jackpot_count") or 0

    def increment_slots_jackpot_count(self, user_id: int) -> None:
        """Увеличить счётчик джекпотов (три супа) на 1."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'UPDATE players SET slots_jackpot_count = COALESCE(slots_jackpot_count, 0) + 1 WHERE user_id = ?',
            (user_id,),
        )
        conn.commit()
        conn.close()

    def update_slots_stats(self, user_id: int, spent: int, won: int) -> None:
        """Учесть один спин: +1 к количеству, прибавить spent к total_spent, won к total_won."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''UPDATE players SET
               slots_spins_count = COALESCE(slots_spins_count, 0) + 1,
               slots_total_spent = COALESCE(slots_total_spent, 0) + ?,
               slots_total_won = COALESCE(slots_total_won, 0) + ?
               WHERE user_id = ?''',
            (spent, won, user_id),
        )
        conn.commit()
        conn.close()

    def reset_slots_stats(self, user_id: int) -> bool:
        """Сбросить статистику слотов (спины, потрачено, выиграно, джекпоты) — как у нового игрока."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''UPDATE players SET
               slots_spins_count = 0,
               slots_total_spent = 0,
               slots_total_won = 0,
               slots_jackpot_count = 0
               WHERE user_id = ?''',
            (user_id,),
        )
        ok = cursor.rowcount > 0
        conn.commit()
        conn.close()
        return ok

    def increment_events_avoided(self, user_id: int) -> None:
        """Увеличить счётчик успешно избежанных событий (с предметом)."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            "UPDATE players SET events_avoided = COALESCE(events_avoided, 0) + 1 WHERE user_id = ?",
            (user_id,),
        )
        conn.commit()
        conn.close()

    def get_tasks_for_user(self, user_id: int) -> List[Dict[str, Any]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''SELECT id, title, category, deadline, status, order_index, is_important, remind_at
               FROM tasks WHERE user_id = ? ORDER BY deadline ASC, order_index ASC''',
            (user_id,),
        )
        rows = cursor.fetchall()
        task_ids = [r[0] for r in rows]
        subtask_counts: Dict[int, tuple] = {}
        if task_ids:
            placeholders = ",".join("?" * len(task_ids))
            cursor.execute(
                f'''SELECT task_id, COUNT(*), SUM(completed) FROM subtasks
                   WHERE task_id IN ({placeholders}) GROUP BY task_id''',
                task_ids,
            )
            for r in cursor.fetchall():
                subtask_counts[r[0]] = (r[1], r[2] or 0)
        conn.close()
        result = []
        for row in rows:
            tid = row[0]
            total, completed = subtask_counts.get(tid, (0, 0))
            result.append({
                "id": tid,
                "title": row[1],
                "category": row[2] or "",
                "deadline": row[3],
                "status": row[4],
                "order_index": row[5] if len(row) > 5 else 0,
                "is_important": bool((row[6] if len(row) > 6 else 0)),
                "remind_at": row[7] if len(row) > 7 else None,
                "subtasks_total": total,
                "subtasks_completed": min(completed, total),
            })
        return result

    def get_tasks_due_reminder(self, now_iso: str) -> List[Dict[str, Any]]:
        """Задачи, по которым пора отправить напоминание (remind_at <= now).
        Сравниваем первые 19 символов (YYYY-MM-DDTHH:MM:SS), чтобы не ломаться на .000Z в БД."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''SELECT id, user_id, title, remind_at FROM tasks
               WHERE remind_at IS NOT NULL AND substr(trim(remind_at), 1, 19) <= ?
               ORDER BY remind_at ASC''',
            (now_iso[:19],),
        )
        rows = cursor.fetchall()
        conn.close()
        return [{"id": r[0], "user_id": r[1], "title": r[2], "remind_at": r[3]} for r in rows]

    def clear_remind_at(self, task_id: int) -> bool:
        """Сбросить remind_at после отправки напоминания."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute("UPDATE tasks SET remind_at = NULL WHERE id = ?", (task_id,))
        ok = cursor.rowcount > 0
        conn.commit()
        conn.close()
        return ok

    def add_task(
        self,
        user_id: int,
        title: str,
        category: str,
        deadline: str,
        order_index: int = 0,
        remind_at: str | None = None,
        is_important: bool = False,
    ) -> int:
        # Единый формат напоминания: YYYY-MM-DDTHH:MM:SS (19 символов) для надёжного сравнения в кроне
        remind_at_normalized = None
        if remind_at and str(remind_at).strip():
            remind_at_normalized = str(remind_at).strip()[:19]
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''INSERT INTO tasks (user_id, title, category, deadline, status, order_index, remind_at, is_important)
               VALUES (?, ?, ?, ?, 'active', ?, ?, ?)''',
            (user_id, title, category or "", deadline, order_index, remind_at_normalized, 1 if is_important else 0),
        )
        task_id = cursor.lastrowid
        conn.commit()
        conn.close()
        return task_id

    def delete_task(self, user_id: int, task_id: int) -> bool:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute("DELETE FROM tasks WHERE id = ? AND user_id = ?", (task_id, user_id))
        deleted = cursor.rowcount > 0
        conn.commit()
        conn.close()
        return deleted

    def update_task(
        self,
        user_id: int,
        task_id: int,
        *,
        title: str | None = None,
        category: str | None = None,
        deadline: str | None = None,
        status: str | None = None,
        order_index: int | None = None,
        remind_at: str | None = None,
        is_important: bool | None = None,
    ) -> bool:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        updates, args = [], []
        if title is not None:
            updates.append("title = ?")
            args.append(title)
        if category is not None:
            updates.append("category = ?")
            args.append(category)
        if deadline is not None:
            updates.append("deadline = ?")
            args.append(deadline)
        if status is not None:
            updates.append("status = ?")
            args.append(status)
        if order_index is not None:
            updates.append("order_index = ?")
            args.append(order_index)
        if remind_at is not None:
            updates.append("remind_at = ?")
            args.append(remind_at)
        if is_important is not None:
            updates.append("is_important = ?")
            args.append(1 if is_important else 0)
        if not updates:
            conn.close()
            return True
        args.extend([task_id, user_id])
        cursor.execute(f"UPDATE tasks SET {', '.join(updates)} WHERE id = ? AND user_id = ?", args)
        ok = cursor.rowcount > 0
        conn.commit()
        conn.close()
        return ok

    def set_tasks_order(self, user_id: int, task_ids: List[int]) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        for i, tid in enumerate(task_ids):
            cursor.execute("UPDATE tasks SET order_index = ? WHERE id = ? AND user_id = ?", (i, tid, user_id))
        conn.commit()
        conn.close()

    def get_tasks_stats_by_dates(self, user_id: int, date_from: str, date_to: str) -> Dict[str, Dict[str, int]]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''SELECT date(deadline) AS d, status, COUNT(*) FROM tasks
               WHERE user_id = ? AND date(deadline) >= date(?) AND date(deadline) <= date(?)
               GROUP BY d, status''',
            (user_id, date_from, date_to),
        )
        rows = cursor.fetchall()
        conn.close()
        by_date = defaultdict(lambda: {"total": 0, "completed": 0})
        for deadline, status, cnt in rows:
            key = (deadline or "")[:10] if deadline else ""
            if not key:
                continue
            by_date[key]["total"] += cnt
            if status == "completed":
                by_date[key]["completed"] += cnt
        return dict(by_date)

    def get_completion_counts_by_dates(self, user_id: int, date_from: str, date_to: str) -> Dict[str, int]:
        """По дням: сколько задач было впервые отмечено выполненными (по completed_at). Повторные выполнение после отмены не учитываются."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''SELECT date(completed_at) AS d, COUNT(*) FROM tasks
               WHERE user_id = ? AND completed_at IS NOT NULL
               AND date(completed_at) >= date(?) AND date(completed_at) <= date(?)
               GROUP BY d''',
            (user_id, date_from, date_to),
        )
        rows = cursor.fetchall()
        conn.close()
        return { (r[0] or "")[:10]: r[1] for r in rows if r[0] }

    def complete_task(self, user_id: int, task_id: int) -> tuple[bool, bool]:
        """Отметить задачу выполненной (+10 монет). При полном дне — +5 монет один раз за дату deadline; возвращает (day_completed, daily_bonus_awarded)."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'SELECT status, COALESCE(coins_awarded, 0), completed_at, deadline FROM tasks WHERE id = ? AND user_id = ?',
            (task_id, user_id),
        )
        row = cursor.fetchone()
        if not row or row[0] != 'active':
            conn.close()
            return (False, False)
        add_coins = row[1] == 0
        completed_at = row[2]
        deadline = (row[3] or '')[:10] if row[3] else ''
        if not completed_at:
            cursor.execute(
                "UPDATE tasks SET status = 'completed', coins_awarded = 1, completed_at = datetime('now') WHERE id = ? AND user_id = ?",
                (task_id, user_id),
            )
        else:
            cursor.execute(
                'UPDATE tasks SET status = ?, coins_awarded = 1 WHERE id = ? AND user_id = ?',
                ('completed', task_id, user_id),
            )
        if add_coins:
            cursor.execute('UPDATE players SET coins = coins + 10 WHERE user_id = ?', (user_id,))
        day_completed = False
        daily_bonus_awarded = False
        if deadline:
            cursor.execute(
                'SELECT COUNT(*), SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) FROM tasks WHERE user_id = ? AND deadline = ?',
                ('completed', user_id, deadline),
            )
            r = cursor.fetchone()
            if r and r[0] and r[1] is not None and r[0] == r[1]:
                day_completed = True
                cursor.execute(
                    'SELECT 1 FROM daily_task_bonus_dates WHERE user_id = ? AND deadline_date = ?',
                    (user_id, deadline),
                )
                if cursor.fetchone() is None:
                    cursor.execute(
                        'UPDATE players SET coins = coins + 5 WHERE user_id = ?',
                        (user_id,),
                    )
                    cursor.execute(
                        'INSERT INTO daily_task_bonus_dates (user_id, deadline_date) VALUES (?, ?)',
                        (user_id, deadline),
                    )
                    daily_bonus_awarded = True
        conn.commit()
        conn.close()
        return (day_completed, daily_bonus_awarded)

    def count_tasks_by_date(self, user_id: int, date_str: str) -> int:
        """Количество активных задач на дату (для цен в магазине)."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            '''SELECT COUNT(*) FROM tasks
               WHERE user_id = ? AND deadline = ? AND status = 'active' ''',
            (user_id, date_str),
        )
        (cnt,) = cursor.fetchone()
        conn.close()
        return int(cnt)

    def set_day_planned_tasks_fixed(self, user_id: int, planned: int, date_str: str) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'UPDATE players SET day_planned_tasks = ?, day_planned_tasks_fixed_date = ? WHERE user_id = ?',
            (planned, date_str, user_id),
        )
        conn.commit()
        conn.close()

    def _task_belongs_to_user(self, task_id: int, user_id: int) -> bool:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT 1 FROM tasks WHERE id = ? AND user_id = ?', (task_id, user_id))
        ok = cursor.fetchone() is not None
        conn.close()
        return ok

    def get_subtasks(self, task_id: int, user_id: int) -> List[Dict[str, Any]]:
        if not self._task_belongs_to_user(task_id, user_id):
            return []
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'SELECT id, title, completed, order_index FROM subtasks WHERE task_id = ? ORDER BY order_index, id',
            (task_id,),
        )
        rows = cursor.fetchall()
        conn.close()
        return [
            {"id": r[0], "title": r[1], "completed": bool(r[2]), "order_index": r[3]}
            for r in rows
        ]

    def add_subtask(self, task_id: int, user_id: int, title: str, order_index: int = 0) -> int | None:
        if not self._task_belongs_to_user(task_id, user_id):
            return None
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'INSERT INTO subtasks (task_id, title, completed, order_index) VALUES (?, ?, 0, ?)',
            (task_id, title.strip(), order_index),
        )
        sid = cursor.lastrowid
        conn.commit()
        conn.close()
        return sid

    def set_subtask_completed(self, subtask_id: int, user_id: int, completed: bool) -> bool:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT task_id FROM subtasks WHERE id = ?', (subtask_id,))
        row = cursor.fetchone()
        conn.close()
        if not row or not self._task_belongs_to_user(row[0], user_id):
            return False
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE subtasks SET completed = ? WHERE id = ?', (1 if completed else 0, subtask_id))
        ok = cursor.rowcount > 0
        conn.commit()
        conn.close()
        return ok

    def get_last_event_id(self, user_id: int):
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT last_event_id FROM players WHERE user_id = ?', (user_id,))
        row = cursor.fetchone()
        conn.close()
        return row[0] if row and row[0] is not None else None

    def set_last_event_id(self, user_id: int, event_id: int) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE players SET last_event_id = ? WHERE user_id = ?', (event_id, user_id))
        conn.commit()
        conn.close()

    def set_last_hp_regen_date(self, user_id: int, date_str: str) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE players SET last_hp_regen_date = ? WHERE user_id = ?', (date_str, user_id))
        conn.commit()
        conn.close()

    def set_last_auto_event_date(self, user_id: int, date_str: str) -> None:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('UPDATE players SET last_auto_event_date = ? WHERE user_id = ?', (date_str, user_id))
        conn.commit()
        conn.close()

    def get_event_chances_dict(self, user_id: int, default_weights: Dict[int, float]) -> Dict[int, float]:
        """Текущие шансы событий; если нет записей — инициализация из default_weights (норма до 100)."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('SELECT event_id, chance FROM event_chances WHERE user_id = ?', (user_id,))
        rows = cursor.fetchall()
        conn.close()
        if rows:
            return {r[0]: float(r[1]) for r in rows}
        total = sum(default_weights.values())
        if total <= 0:
            return dict(default_weights)
        normalized = {eid: round(100.0 * w / total, 4) for eid, w in default_weights.items()}
        self.set_event_chances(user_id, normalized)
        return normalized

    def set_event_chances(self, user_id: int, chances: Dict[int, float]) -> None:
        """Сохранить шансы по всем событиям (заменить для user_id)."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('DELETE FROM event_chances WHERE user_id = ?', (user_id,))
        for event_id, chance in chances.items():
            cursor.execute('INSERT INTO event_chances (user_id, event_id, chance) VALUES (?, ?, ?)', (user_id, event_id, chance))
        conn.commit()
        conn.close()

    def record_death(self, user_id: int, event_id: int, rarest_event_ids: list) -> None:
        """Учесть смерть: +1 total_deaths, и +1 deaths_from_rarest_event если event_id в rarest_event_ids."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(
            'UPDATE players SET total_deaths = COALESCE(total_deaths, 0) + 1 WHERE user_id = ?',
            (user_id,),
        )
        if event_id in rarest_event_ids:
            cursor.execute(
                'UPDATE players SET deaths_from_rarest_event = COALESCE(deaths_from_rarest_event, 0) + 1 WHERE user_id = ?',
                (user_id,),
            )
        conn.commit()
        conn.close()

    def resurrect_player(self, user_id: int) -> None:
        """Воскрешение: сброс статов, инвентаря, life_started_at = текущий «бункер-день» в часовом поясе игрока."""
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute('DELETE FROM inventory WHERE user_id = ?', (user_id,))
        player = self.get_player(user_id)
        tz_str = (player or {}).get("timezone") or "Europe/Moscow"
        bunker_date = get_user_date_after_0300(tz_str)
        cursor.execute(
            'UPDATE players SET coins = 50, health = 10, hunger = 10, thirst = 10, life_started_at = ? WHERE user_id = ?',
            (bunker_date, user_id),
        )
        conn.commit()
        conn.close()


db = Database(DB_PATH)
