# Nettle Group — единая система поддержки

Единая очередь обращений для всех проектов Nettle Group. Проекты не создают собственные таблицы обращений и не заводят отдельную службу поддержки: они используют общий API и общие таблицы `support_tickets` / `support_messages`.

## Что хранится

- `project_slug` — проект-источник (`nettlevpn`, `palitra`, `springvision`, `znarium`, `nettlegroup` и т. д.).
- `tags` — машинные метки. Основная метка проекта: `project:<slug>`.
- `status` — `waiting_admin`, `waiting_user`, `closed` или `open`.
- `support_mode` — `ai` либо `human`.
- `assigned_admin_id` — администратор, который ответил на обращение.
- `support_messages` — вся переписка, включая сообщения пользователя, ИИ и администрации.

Старые NettleVPN обращения перенесены в общую схему с тегом `project:nettlevpn`. Старые таблицы `vpn_support_tickets` и `vpn_support_messages` оставлены как резерв, новые запросы уже используют общие таблицы.

## Пользовательский API

Все проекты используют общий адрес:

`https://api.nettlegroup.space`

Авторизация пользователя — через общую сессию Nettle Verify. Для браузерных запросов передавай `credentials: "include"`.

Создать обращение:

```js
await fetch("https://api.nettlegroup.space/api/support/messages", {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    subject: "Не работает доступ",
    body: "Описание проблемы…",
    projectSlug: "palitra"
  })
});
```

Если проект размещён на собственном HTTPS-поддомене NettleGroup, API умеет определять проект по Origin. Для GitHub Pages или общей центральной страницы обязательно передавай `projectSlug`, например `springvision` или `znarium`. Допустимый формат: строчные латинские буквы, цифры и дефисы, от 2 до 40 символов.

Получить историю обращений аккаунта:

- `GET /api/support/tickets`
- `GET /api/support/messages?ticketId=<id>`

Ответ списка содержит `project_slug`, `project_label` и `tags`, чтобы интерфейс показывал, из какого проекта пришло обращение.

Для продолжения существующего диалога используй тот же POST с `ticketId` и `body`. Проект уже закреплён за тикетом и не меняется при ответе.

NettleVPN продолжает использовать свою первую линию ИИ-помощника. Для остальных проектов новые обращения сразу попадают в операторскую очередь NettleGroup.

## API приложения администрации

Все обращения доступны через те же административные маршруты:

- `GET /api/admin/support/tickets` — общая очередь.
- `GET /api/admin/support/tickets?project=palitra` — фильтр по проекту.
- `GET /api/admin/support/messages?ticketId=<id>` — вся переписка.
- `POST /api/admin/support/reply` с `{ "ticketId": 123, "body": "Ответ" }` — ответ пользователю.
- `POST /api/admin/support/close` с `{ "ticketId": 123 }` — закрытие обращения.

Маршруты требуют административную авторизацию Nettle Verify. Они доступны и мобильному административному токену с аудиторией `nettlevpn-admin`: передавай `Authorization: Bearer <accessToken>`. Для мобильных support-запросов браузерный Origin не обязателен, поскольку доступ проверяется подписанным административным токеном; веб-клиенты по-прежнему используют same-origin и cookies.

Элементы очереди включают `project_slug`, `project_label`, `tags`, `assigned_admin_id`, `support_mode` и последние сообщения. Ответ администрации сохраняется в общей переписке и появляется в исходном проекте пользователя.

## Текущие подключения

Общий портал: `https://vpn.nettlegroup.space/support.html?project=<slug>`. Пользователь входит через Nettle Verify; его обращения и ответы доступны из общей истории.

Ссылки на одну и ту же систему поддержки добавлены в:
- Nettle Group — главная страница и аккаунт (Minecraft/Palitra).
- NettleVPN — собственная страница поддержки, проект определяется как `nettlevpn`.
- Palitra — карточка поддержки и форма по вопросам проходки/ника.
- SpringVision, Знариум, Pokazateli.
- Presidential Simulator, Royal Alliance, EconScope, RBN Agency.

Метки источника: `nettlegroup`, `nettlevpn`, `palitra`, `springvision`, `znarium`, `pokazateli`, `presidential-simulator`, `royal-flight`, `econscope`, `rbc-agency`. API принимает и другие валидные project slug, поэтому новые проекты подключаются без отдельной таблицы обращений. Для проекта со своей отдельной авторизацией пользователь переходит в общий портал и при необходимости входит через Nettle Verify.

## Приложение администрации

Веб-операторская `https://vpn.nettlegroup.space/admin.html` показывает общую очередь, метку проекта и фильтр по проектам. Очередь обновляется автоматически и включает как прямые обращения, так и диалоги NettleVPN после эскалации ИИ.

Для мобильного административного клиента доступны те же API-маршруты с уже существующим Bearer JWT `aud=nettlevpn-admin`. Backend допускает bearer-аутентифицированные обращения без браузерного Origin. Нативный экран мобильного приложения в этой версии отдельно не менялся: его исходный репозиторий не найден в подключённых GitHub-репозиториях, а push-токены и конфигурация доставки уведомлений пока не зарегистрированы.

## Административный интерфейс

Веб-операторская NettleVPN показывает общую очередь NettleGroup, фильтр проекта и теги в списке/заголовке диалога. Мобильное приложение может читать те же административные endpoints; для полноценного отдельного экрана в мобильном клиенте его исходный код должен использовать этот контракт.
