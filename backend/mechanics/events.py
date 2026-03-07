"""
Случайные события бункера: последствия, предметы для избежания, смерть.
"""
import random
from typing import Any, Dict, List

from database.db import db


EVENTS_CONFIG: List[Dict[str, Any]] = [
    {
        "id": 1,
        "name": "Мелкий дождь",
        "short": "Ржавчина через вентиляцию",
        "description": (
            "Снаружи начался мелкий дождь. Влага сочится через старую вентиляцию, "
            "в бункере становится сыро и промозгло. Ты всю ночь подкручивал задвижки, "
            "но часть запасов все равно намокла."
        ),
        "required_item": None,
        "avoid_text": (
            "Снаружи моросит дождь, но вентиляция у тебя давно прикрыта и проверена. "
            "Влага почти не попадает внутрь, и бункер остаётся сухим."
        ),
        "consequences": {"hunger": -1, "thirst": -1},
        "death_flavor": "",
        "base_weight": 12,
    },
    {
        "id": 2,
        "name": "Грызуны",
        "short": "Крысы грызут запасы",
        "description": (
            "За шкафом снова что‑то зашуршало. Ты отодвинул его и увидел крысу, "
            "которая успела прогрызть упаковку с супом. Пока ты гнал её по коридору, "
            "она уронила банку и та раскололась о пол."
        ),
        "required_item": "ловушка",
        "avoid_text": (
            "За шкафом послышался шорох, но как только крыса сунулась к запасам, "
            "щёлкнула расставленная заранее ловушка. Запасы целы, а крыса больше не вернётся."
        ),
        "consequences": {"hunger": -2, "soup": -1},
        "death_flavor": "",
        "base_weight": 11,
    },
    {
        "id": 3,
        "name": "Протечка",
        "short": "Вода сочится из трубы",
        "description": (
            "Из старой трубы в коридоре начала капать ржавая вода. Ты поставил ведро, "
            "но пока разбирался, одна из бутылок питьевой воды оказалась под струёй и "
            "начала подтекать. Пришлось её вылить — пить такое уже нельзя."
        ),
        "required_item": "ремкомплект",
        "avoid_text": (
            "Из трубы потекла ржавая вода, но у тебя под рукой был ремкомплект. "
            "Ты быстро затянул хомуты и закрыл течь — питьевые запасы в безопасности."
        ),
        "consequences": {"thirst": -2, "water": -1},
        "death_flavor": "",
        "base_weight": 11,
    },
    {
        "id": 4,
        "name": "Перебои с электричеством",
        "short": "Свет мигает, батарейки садятся",
        "description": (
            "Свет в бункере начал мигать. Ты пошёл к щиту, чтобы проверить автоматы, "
            "но в темноте споткнулся о коробку и сильно ударился плечом. "
            "Часть оборудования выключилась, и теперь всё работает на пределе."
        ),
        "required_item": "фонарик",
        "avoid_text": (
            "Свет в бункере мигнул и погас, но рядом лежал заряженный фонарик. "
            "Ты спокойно дошёл до щитка и включил автоматы. Фонарик сел, но больше "
            "ничего опасного не произошло."
        ),
        "consequences": {"health": -1},
        "death_flavor": "В темноте ты так лихо споткнулся о коробку, что бункер решил: с него хватит. Электричество включили — тебя уже нет.",
        "base_weight": 10,
    },
    {
        "id": 5,
        "name": "Плесень",
        "short": "Чёрная плесень на стенах",
        "description": (
            "В дальнем коридоре стены покрылись чёрной плесенью. Пока ты отскребал её "
            "старой щёткой, запах въелся в лёгкие. Никаких фильтров и масок — только "
            "сам ты и сырой бетон."
        ),
        "required_item": "противогаз",
        "avoid_text": (
            "В дальнем коридоре снова пошла плесень, но ты вовремя надел противогаз. "
            "Быстро всё обработал и вернулся, не чувствуя последствий для здоровья."
        ),
        "consequences": {"health": -1},
        "death_flavor": "Плесень оказалась упрямее: ты её отскрёб, а она тебя. Ничья, но со счётом в её пользу.",
        "base_weight": 9,
    },
    {
        "id": 6,
        "name": "Засор вентиляции",
        "short": "Воздух затхлый",
        "description": (
            "Вентиляторы зазвучали странным гулом, а воздух стал тяжёлым и спертым. "
            "Ты несколько часов разбирал вентиляционный короб, вытаскивая оттуда мусор "
            "и ржавчину. Дышать было тяжело, голова разболелась."
        ),
        "required_item": "ремкомплект",
        "avoid_text": (
            "Вентиляция загудела, но благодаря ремкомплекту ты быстро прочистил фильтры "
            "и подтянул соединения. Воздух снова стал свежим."
        ),
        "consequences": {"health": -2},
        "death_flavor": "Воздух был настолько тяжёлым, что ты буквально не смог его поднять. Вентиляция победила.",
        "base_weight": 9,
    },
    {
        "id": 7,
        "name": "Радиация",
        "short": "Щёлкает счётчик Гейгера",
        "description": (
            "Счётчик Гейгера внезапно ожил и начал частить. Ты проверил все щели и "
            "укрытия, но фон всё равно поднялся. Ночью ты чувствуешь слабость и лёгкую "
            "тошноту — явно получил лишнюю дозу."
        ),
        "required_item": "противогаз",
        "avoid_text": (
            "Счётчик Гейгера защелкал, но ты заранее подготовил противогаз и плотно "
            "закрыл все щели. Повышенный фон не успел тебе навредить."
        ),
        "consequences": {"health": -1},
        "death_flavor": "Счётчик Гейгера отщёлкал тебе серенаду. Ты не выдержал и лёг отдохнуть. Навсегда.",
        "base_weight": 8,
    },
    {
        "id": 8,
        "name": "Обвал",
        "short": "Пыль сыплется сверху",
        "description": (
            "Глухой грохот прокатился над бункером — где‑то обвалились старые перекрытия. "
            "Пыль посыпалась сверху, часть ящиков с едой рухнула на пол. Пока ты "
            "разгребал завалы, успел и подавиться пылью, и ушибиться."
        ),
        "required_item": None,
        "avoid_text": (
            "Глухой грохот прокатился где‑то наверху, но основные перекрытия твоего сектора "
            "выдержали. Пыль немного осела на полках, но серьёзных последствий нет."
        ),
        "consequences": {"hunger": -3, "health": -2, "soup": -2},
        "death_flavor": "Обвал был не тот, что сверху — обвалился ты. Пыль в сторону, ты в нокаут. Завалы разбирать будет уже некому.",
        "base_weight": 7,
    },
    {
        "id": 9,
        "name": "Химия",
        "short": "Запах химикатов",
        "description": (
            "В коридоре повис резкий запах химикатов. Ты долго искал источник, "
            "проветривая помещения и открывая все вентиляционные люки. "
            "Голова раскалывается, в горле першит — явно что‑то токсичное попало в воздух."
        ),
        "required_item": "противогаз",
        "avoid_text": (
            "По коридору пополз химический запах, но ты успел надеть противогаз и "
            "перекрыть вентиляцию. Запах быстро развеялся, не оставив следов."
        ),
        "consequences": {"health": -2},
        "death_flavor": "Химия оказалась сильнее. Ты искал источник запаха — источник нашёл тебя первым.",
        "base_weight": 6,
    },
    {
        "id": 10,
        "name": "Критический сбой",
        "short": "Система жизнеобеспечения выходит из строя",
        "description": (
            "Сигнализация взвыла среди ночи — система жизнеобеспечения дала сбой. "
            "Ты метался между панелью управления, фильтрами и насосами, пытаясь всё "
            "поддержать вручную. В суматохе часть запасов еды и воды была испорчена, "
            "а ты сам вымотался до предела."
        ),
        "required_item": "ремкомплект",
        "avoid_text": (
            "Система жизнеобеспечения дала сбой, но подготовленный заранее ремкомплект "
            "оказался на месте. Ты быстро заменил изношенные детали и стабилизировал работу "
            "системы, не потеряв запасы и здоровье."
        ),
        "consequences": {"health": -5, "hunger": -3, "thirst": -3, "soup": -3, "water": -2},
        "death_flavor": "Система жизнеобеспечения выжила. Ты — нет. Ирония в том, что ты как раз её и обеспечивал.",
        "base_weight": 1,
    },
    {
        "id": 11,
        "name": "Найден тайник",
        "short": "Спрятанные припасы",
        "description": (
            "За сдвинутым шкафом ты нашёл старую нишу: кто‑то когда‑то спрятал там "
            "небольшой запас монет. Сейчас это твой маленький праздник."
        ),
        "required_item": None,
        "avoid_text": "",
        "consequences": {"coins": 15},
        "death_flavor": "",
        "base_weight": 0.5,
    },
    {
        "id": 12,
        "name": "Удачная торговля",
        "short": "Обмен с соседним сектором",
        "description": (
            "По рации удалось выйти на соседний сектор. Они согласились обменять "
            "лишние детали на твои инструменты — и в придачу подкинули монет. Редкая удача."
        ),
        "required_item": None,
        "avoid_text": "",
        "consequences": {"coins": 30},
        "death_flavor": "",
        "base_weight": 0.5,
    },
    {
        "id": 13,
        "name": "Затопление",
        "short": "Вода хлещет из трубы",
        "description": (
            "Труба в подсобке лопнула, и вода хлещет на пол. Ты в панике перекрывал вентили "
            "и вычерпывал воду вёдрами. Часть запасов намокла, сам выбился из сил и простудился."
        ),
        "required_item": "ремкомплект",
        "avoid_text": (
            "Труба хлынула, но ремкомплект был под рукой. Ты быстро поставил заплату "
            "и перекрыл участок. Запасы и здоровье в порядке."
        ),
        "consequences": {"health": -2, "hunger": -1, "soup": -2, "water": -2},
        "death_flavor": "Вода поднялась до пояса. Ты так и остался стоять в холодной темноте — бункер принял тебя в последний раз.",
        "base_weight": 4,
    },
    {
        "id": 14,
        "name": "Отравление",
        "short": "Испорченная еда",
        "description": (
            "Консервы из старой партии оказались с браком. Ночью тебя скрутило: рвота, "
            "слабость, обезвоживание. Часть запасов пришлось выбросить, здоровье подорвано."
        ),
        "required_item": "аптечка",
        "avoid_text": (
            "Ты почувствовал неладное после ужина и вовремя принял меры из аптечки. "
            "Отравление удалось снять в зачатке, запасы не пострадали."
        ),
        "consequences": {"health": -3, "hunger": -2, "thirst": -2, "soup": -3},
        "death_flavor": "Консервы оказались сильнее. Ты отдал им всё — и ужин, и жизнь.",
        "base_weight": 3,
    },
    {
        "id": 15,
        "name": "Пожар в электрощитовой",
        "short": "Искры и дым",
        "description": (
            "В электрощитовой вспыхнула проводка. Ты тушил огонь в дыму без маски, "
            "обжёг руки и наглотался гари. Часть оборудования сгорела, запасы воды ушли на тушение."
        ),
        "required_item": "противогаз",
        "avoid_text": (
            "Противогаз спас тебя в задымлённой щитовой. Ты потушил очаг и перекрыл "
            "повреждённый участок. Потери минимальны."
        ),
        "consequences": {"health": -5, "thirst": -3, "water": -3},
        "death_flavor": "Дым съел твои лёгкие раньше, чем огонь успел добраться до тела. Щитовая стала последним кадром.",
        "base_weight": 1,
    },
]


def _get_default_weights() -> Dict[int, float]:
    """Базовые веса по id (от лёгкого к сложному; сложные и положительные — низкий шанс)."""
    return {ev["id"]: float(ev.get("base_weight", 1.0)) for ev in EVENTS_CONFIG}


def get_rarest_death_event_ids() -> List[int]:
    """Id событий с минимальным весом среди тех, что могут убить (death_flavor). Для ачивки «Везунчик»."""
    lethal = [ev for ev in EVENTS_CONFIG if (ev.get("death_flavor") or "").strip()]
    if not lethal:
        return []
    min_weight = min(float(ev.get("base_weight", 1)) for ev in lethal)
    return [ev["id"] for ev in lethal if float(ev.get("base_weight", 1)) == min_weight]


def get_event_chances(user_id: int | None = None) -> List[tuple]:
    """Список (название события, шанс в %). Динамические шансы или дефолт."""
    default = _get_default_weights()
    if user_id is None:
        total = sum(default.values())
        return [(ev["name"], round(100 * default.get(ev["id"], 1) / total, 1)) for ev in EVENTS_CONFIG]
    chances = db.get_event_chances_dict(user_id, default)
    return [(ev["name"], round(chances.get(ev["id"], 0), 1)) for ev in EVENTS_CONFIG]


def select_event(user_id: int | None = None) -> Dict[str, Any]:
    """Выбор события по динамическим шансам. После выпадения: у выпавшего −80%, равномерно + всем."""
    default = _get_default_weights()
    if user_id is None:
        total = sum(default.values())
        weights = [default.get(ev["id"], 1.0) for ev in EVENTS_CONFIG]
        chosen = random.choices(EVENTS_CONFIG, weights=weights, k=1)[0]
        return chosen
    chances = db.get_event_chances_dict(user_id, default)
    weights = [max(0.01, chances.get(ev["id"], 0)) for ev in EVENTS_CONFIG]
    total = sum(weights)
    if total <= 0:
        weights = [default.get(ev["id"], 1.0) for ev in EVENTS_CONFIG]
        total = sum(weights)
    chosen = random.choices(EVENTS_CONFIG, weights=weights, k=1)[0]
    chosen_id = chosen["id"]
    N = len(EVENTS_CONFIG)
    old_chance = chances.get(chosen_id, 0)
    cut = old_chance * 0.8
    bonus = cut / N
    new_chances = {eid: round(chances.get(eid, 0) + bonus, 4) for eid in chances}
    new_chances[chosen_id] = round(old_chance * 0.2 + bonus, 4)
    for ev in EVENTS_CONFIG:
        eid = ev["id"]
        if eid not in new_chances:
            new_chances[eid] = round(bonus, 4)
    db.set_event_chances(user_id, new_chances)
    db.set_last_event_id(user_id, chosen_id)
    return chosen


def apply_event_to_player(user_id: int, event: Dict[str, Any]) -> str:
    """Применяет последствия события. Возвращает 'prevented' или 'applied'."""
    required = event.get("required_item")
    if required:
        qty = db.get_item_quantity(user_id, required)
        if qty > 0:
            db.change_inventory(user_id, required, -1)
            return "prevented"
    cons = event.get("consequences", {})
    if "health" in cons:
        db.change_health(user_id, cons["health"])
    if "hunger" in cons:
        db.change_hunger(user_id, cons["hunger"])
    if "thirst" in cons:
        db.change_thirst(user_id, cons["thirst"])
    if "soup" in cons:
        db.change_inventory(user_id, "суп", cons["soup"])
    if "water" in cons:
        db.change_inventory(user_id, "вода", cons["water"])
    if "coins" in cons:
        db.change_coins(user_id, cons["coins"])
    return "applied"
