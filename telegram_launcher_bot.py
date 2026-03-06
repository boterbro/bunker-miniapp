"""
Отдельный бот только для запуска мини-приложения (для теста/демо).
Не путать с основным bunker_bot — этот бот только открывает Web App по кнопке меню и /start.
Токен этого бота должен совпадать с BOT_TOKEN в backend/.env (проверка initData).
"""
import asyncio
import logging
import os

from dotenv import load_dotenv

load_dotenv()

TOKEN = os.getenv("BOT_TOKEN", "").strip()
MINIAPP_URL = os.getenv("MINIAPP_URL", "").strip()

logging.basicConfig(level=logging.INFO)
log = logging.getLogger(__name__)


async def main():
    if not TOKEN or TOKEN == "your_demo_bot_token_here":
        log.error("Задай BOT_TOKEN в .env (токен бота для теста от @BotFather)")
        return

    from aiogram import Bot, Dispatcher
    from aiogram.filters import CommandStart
    from aiogram.types import Message, InlineKeyboardMarkup, InlineKeyboardButton, MenuButtonWebApp, WebAppInfo

    bot = Bot(token=TOKEN)
    dp = Dispatcher()

    if MINIAPP_URL:
        await bot.set_chat_menu_button(
            menu_button=MenuButtonWebApp(text="Открыть приложение", web_app=WebAppInfo(url=MINIAPP_URL))
        )
        log.info("Кнопка меню: %s", MINIAPP_URL)

    @dp.message(CommandStart())
    async def cmd_start(message: Message):
        if MINIAPP_URL:
            text = "Открой мини-приложение (задачи, календарь, матрица):"
            kb = InlineKeyboardMarkup(inline_keyboard=[
                [InlineKeyboardButton(text="Открыть приложение", web_app=WebAppInfo(url=MINIAPP_URL))],
            ])
            await message.answer(text, reply_markup=kb)
        else:
            await message.answer("MINIAPP_URL пока не задан. Запусти run_telegram_ngrok.ps1 — он подставит URL.")

    log.info("Бот для запуска мини-приложения запущен.")
    await dp.start_polling(bot)


if __name__ == "__main__":
    asyncio.run(main())
