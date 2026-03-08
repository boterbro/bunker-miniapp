"""
Отдельный бот только для запуска мини-приложения (для теста/демо).
Не путать с основным bunker_bot — этот бот только открывает Web App по кнопке меню и /start.
Токен этого бота должен совпадать с BOT_TOKEN в backend/.env (проверка initData).
"""
import asyncio
import logging
import os

from dotenv import load_dotenv

# Загружаем .env из корня проекта; systemd тоже подставляет EnvironmentFile из bunker.service
_root = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(_root, ".env"))

TOKEN = os.getenv("BOT_TOKEN", "").strip()
MINIAPP_URL = os.getenv("MINIAPP_URL", "").strip()

logging.basicConfig(level=logging.INFO)
log = logging.getLogger(__name__)

if not MINIAPP_URL:
    log.warning("MINIAPP_URL пустой — задай в /root/bunker-miniapp/.env и перезапусти сервис (systemctl restart bunker)")


async def main():
    if not TOKEN or TOKEN == "your_demo_bot_token_here":
        log.error("Задай BOT_TOKEN в .env (токен бота для теста от @BotFather)")
        return

    from aiogram import Bot, Dispatcher
    from aiogram.filters import CommandStart
    from aiogram.types import Message, MenuButtonWebApp, WebAppInfo, ReplyKeyboardRemove

    bot = Bot(token=TOKEN)
    dp = Dispatcher()

    if MINIAPP_URL:
        await bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(text="Открыть", web_app=WebAppInfo(url=MINIAPP_URL))
        )
        log.info("Кнопка меню: %s", MINIAPP_URL)

    # Убираем постоянную клавиатуру (панель у поля ввода), оставшуюся от старого бота
    _remove_keyboard = ReplyKeyboardRemove(remove_keyboard=True)

    @dp.message(CommandStart())
    async def cmd_start(message: Message):
        if MINIAPP_URL:
            await message.answer("Приложение открывается по кнопке меню слева от поля ввода.", reply_markup=_remove_keyboard)
        else:
            await message.answer("Привет! Приложение настраивается, скоро здесь появится кнопка «Открыть».", reply_markup=_remove_keyboard)

    log.info("Бот для запуска мини-приложения запущен.")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
