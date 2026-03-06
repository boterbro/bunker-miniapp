"""Динамическая цена еды/воды по количеству запланированных задач на день."""


def calculate_food_price(planned_tasks: int) -> int:
    """
    - ≤ 3 задач: 15 монет
    - > 3 задач: 15 + round((tasks - 3) * 1.5)
    """
    if planned_tasks <= 3:
        return 15
    return 15 + round((planned_tasks - 3) * 1.5)
