"""
Конфиг Mini App: токен бота (только для проверки initData), путь к БД.
"""
import os
from datetime import datetime, timedelta

from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN", "")
DATA_DIR = os.getenv("DATA_DIR", "/data" if os.path.isdir("/data") else ".")
# Прямой путь к БД (если задан — используется вместо DATA_DIR/bunker.db).
# Удобно для общей БД с ботом: задай DB_PATH в .env и один раз выполни scripts/migrate_bunker_db.py для этого файла.
DB_PATH = os.getenv("DB_PATH") or os.path.join(DATA_DIR, "bunker.db")

# Telegram user_id админов (через запятую). Только они видят админ-панель.
# В .env: ADMIN_USER_IDS=123456789  или  ADMIN_USER_IDS=111,222,333  (без кавычек)
# Секрет для однократной загрузки БД через API (задай в .env, затем вызови POST /api/admin/upload-merge-db с заголовком X-DB-Secret).
UPLOAD_DB_SECRET = os.getenv("UPLOAD_DB_SECRET", "").strip().strip('"').strip("'")

ADMIN_USER_IDS: set[int] = set()
_raw = os.getenv("ADMIN_USER_IDS", "").strip().strip('"').strip("'")
if _raw:
    for s in _raw.split(","):
        s = s.strip().strip('"').strip("'")
        try:
            ADMIN_USER_IDS.add(int(s))
        except ValueError:
            pass

# Московское время для «бункер-дня» (реген HP после 3:00 МСК)
try:
    import pytz
    MOSCOW = pytz.timezone("Europe/Moscow")
except ImportError:
    MOSCOW = None


def get_moscow_regen_date() -> str:
    """«День» для регена HP: сбрасывается после 3:00 МСК."""
    if MOSCOW:
        now = datetime.now(MOSCOW)
    else:
        now = datetime.utcnow()
    d = now.date()
    if now.hour < 3:
        d = d - timedelta(days=1)
    return d.isoformat()


def get_user_date_after_0300(timezone_str: str | None) -> str:
    """Текущий «бункер-день» в часовом поясе пользователя (из настроек).
    Граница 3:00 — в его часовом поясе: после 3:00 наступает новый день, ночное событие привязано к этому времени."""
    tz_str = (timezone_str or "Europe/Moscow").strip() or "Europe/Moscow"
    try:
        if pytz:
            tz = pytz.timezone(tz_str)
            now = datetime.now(tz)
        else:
            now = datetime.utcnow()
    except Exception:
        now = datetime.utcnow()
    d = now.date()
    if now.hour < 3:
        d = d - timedelta(days=1)
    return d.isoformat()


def get_user_today(timezone_str: str | None) -> str:
    """Текущая календарная дата (YYYY-MM-DD) в часовом поясе пользователя."""
    tz_str = (timezone_str or "Europe/Moscow").strip() or "Europe/Moscow"
    try:
        if pytz:
            tz = pytz.timezone(tz_str)
            now = datetime.now(tz)
        else:
            now = datetime.utcnow()
    except Exception:
        now = datetime.utcnow()
    return now.date().isoformat()
