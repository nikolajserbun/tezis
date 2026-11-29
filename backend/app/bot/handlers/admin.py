from __future__ import annotations

from urllib.parse import quote

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message
from sqlalchemy.ext.asyncio import AsyncSession

from app.bot import keyboards as kb
from app.bot import texts
from app.bot.helpers import edit_message
from app.core.config import settings
from app.core.security import create_access_token
from app.models import User, UserRole

router = Router(name="admin")


@router.message(Command("admin"))
async def cmd_admin(
    message: Message, user: User, state: FSMContext
) -> None:
    await state.clear()
    if not user.is_owner:
        await message.answer(
            "Админ-панель доступна только владельцу проекта.\n\n"
            "Если вы владелец — укажите свой Telegram ID в переменной OWNER_TG_ID.",
            reply_markup=kb.back("menu:main"),
        )
        return
    await message.answer(
        "⚙️ <b>Админ-панель</b>\n\n"
        f"Откройте панель управления: {settings.frontend_url.rstrip('/')}/admin\n\n"
        "Там доступны метрики, пользователи, товары, заказы, подписки, рассылки, "
        "выплаты, поддержка, настройки и журнал действий.",
        reply_markup=kb.admin_panel(),
    )


@router.message(Command("login"))
async def cmd_login(
    message: Message,
    user: User,
    state: FSMContext,
    session: AsyncSession,
) -> None:
    """Send the owner a one-time link that opens the admin panel without Telegram OAuth."""
    await state.clear()
    if message.from_user is None or message.from_user.id != settings.owner_tg_id:
        await message.answer("Ссылка для входа доступна только владельцу проекта.")
        return
    if not user.is_owner:
        user.role = UserRole.OWNER.value
        await session.commit()

    token = create_access_token(
        user_id=str(user.id),
        tg_id=user.tg_id,
        role=user.role,
        token_type="login_link",
        expires_minutes=10,
    )
    link = f"{settings.frontend_url.rstrip('/')}/login?token={quote(token)}"
    await message.answer(
        "🔐 <b>Ссылка для входа в админку</b>\n\n"
        f"<a href=\"{link}\">Открыть панель управления</a>\n\n"
        "Нажмите ссылку — сессия на 30 дней сохранится в этом браузере. "
        "Ссылка действует 10 минут и только для вашего Telegram-аккаунта. "
        "Если ссылка не открылась, скопируйте её в адресную строку.",
        disable_web_page_preview=True,
    )


@router.callback_query(F.data == "admin:open")
async def admin_open(callback: CallbackQuery, user: User) -> None:
    await callback.answer()
    if not user.is_owner:
        await callback.answer("Недостаточно прав", show_alert=True)
        return
    if callback.message:
        await edit_message(callback, 
            texts.MAIN_MENU, reply_markup=kb.admin_panel()
        )
