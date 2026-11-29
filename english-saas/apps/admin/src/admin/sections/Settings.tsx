import { API_BASE_URL } from "../../lib/api";
import { Card, PageHeader } from "../../components/ui";

export function Settings() {
  return (
    <>
      <PageHeader title="Настройки и помощь" description="Как устроен доступ и откуда берутся данные" />
      <div className="adm-two-col">
        <Card title="Доступ администратора" description="Права выдаются на стороне сервера">
          <dl className="adm-info-list">
            <dt>OWNER_TG_ID</dt>
            <dd>
              Переменная окружения API с Telegram ID владельца. Пользователь с этим ID получает роль администратора и
              может запросить ссылку для входа. Изменить права из админ-панели нельзя — обновите переменную на сервере и
              перезапустите API.
            </dd>
            <dt>Ссылка для входа</dt>
            <dd>
              Выдаётся только Telegram-ботом. В админ-панели нет формы логина и пароля: откройте бота, запросите ссылку и
              перейдите по ней. Одна ссылка одноразовая.
            </dd>
            <dt>Сессия</dt>
            <dd>
              Access-токен хранится только в памяти вкладки. После обновления страницы сессия восстанавливается по
              http-only cookie через /api/auth/admin-refresh. При истечении токена запрос повторяется автоматически.
            </dd>
          </dl>
        </Card>

        <Card title="Подключение к API" description="Адрес используется для всех запросов панели">
          <div className="adm-info-block">
            <span className="adm-info-label">VITE_API_BASE_URL</span>
            <code className="adm-code-block">{API_BASE_URL || "(не задан — запросы идут на /api)"}</code>
          </div>
          <p className="adm-login-note">
            В разработке запросы /api проксируются на локальный API. На продакшене задайте VITE_API_BASE_URL при сборке
            статики. Значение встраивается в бандл, поэтому указывайте только публичный адрес API.
          </p>
        </Card>
      </div>

      <Card title="Что делать, если вход не работает">
        <ul className="adm-help-list">
          <li>Убедитесь, что ссылка ещё не использована и не истекла.</li>
          <li>Запросите новую ссылку в Telegram-боте — старые быстро теряют актуальность.</li>
          <li>Если видите «Доступ запрещён», проверьте OWNER_TG_ID и роль аккаунта на сервере.</li>
          <li>При ошибке соединения проверьте доступность API и значение VITE_API_BASE_URL.</li>
        </ul>
      </Card>
    </>
  );
}
