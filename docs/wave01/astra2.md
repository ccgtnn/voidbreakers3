# Wave 01 · Астра 2 · Коллекция и колоды

Кандидат для интегратора от `checkpoint/wave01` (`4965e5075ac69b8e88136b5a043eb124c9a33e50`).
Ветка `wave01/astra-2-collection-decks`. Точный HEAD, PR и CI — в [эстафете Астры 2](https://app.notion.com/p/447a350036ef819e83adc2d3da6ae5d0).

## Подключение

В `src/app/App.vue` интегратору достаточно заменить заглушки маршрутов collection и decks ленивыми экранами с возвратом в меню. Оба компонента уже выводят h1. Использовать публичные index.ts модулей и передать `starterCatalog`, `cardArtUrl` из cards. Подключать данные при входе. Общий контракт v1 менять не требуется.

| Экспорт | Props | Событие |
| --- | --- | --- |
| `collection/CollectionAlbum` | `catalog: Catalog`, `art: (id: ArtId) => string \| undefined`, `owned?: Readonly<Record<CardId, number>>` | `inspect(id: CardId)` при открытии карточки, обработчик необязателен |
| `decks/DeckEditor` | те же три и обязательные `deck: { readonly name: string, readonly cards: readonly CardId[] }`, `format: DeckFormat` | `update:cards(cards: readonly CardId[])` после допустимого изменения |

Родитель хранит выбранную колоду и черновик в памяти и передаёт обновлённый массив обратно через deck.cards. Пример – [тестовая обвязка](../../tests/fixtures/wave01/astra2/Fixture.vue). При смене колоды родитель подставляет её имя и состав. Выбор колоды и политика смены черновиков остаются в app.

- `owned` отсутствует — только обзор, легальность не подтверждается. В явной таблице пропущенный ID означает ноль копий. Токены видны в альбоме, недоступны для добавления. Неизвестные карты и токены в переданном списке можно убрать при наличии таблицы.
- `decks` экспортирует `DeckFormat` с положительными целыми size и maxCopies, `DeckContext` (catalog, format, owned?) и `checkDeck(context, cards)`. Результат содержит valid, issues, counts, additionIssue(id), add(id), remove(id). Проверять заново при смене входов. Отклонённая операция возвращает исходный массив.
- 20/2 и выданные копии относятся к тестам. Окончательные правила и источник владения не утверждены. Нет записи прогресса, экономики или запуска боя.

## Проверка

Запустить `npm run verify`, отдельно `node --test tests/wave01-astra2-*.test.mjs` и `node tests/fixtures/wave01/astra2/browser.mjs` (Chromium через CHROME_BIN либо /usr/bin/chromium). Флаг `--capture` обновляет снимки. Для ручной проверки после `npm run dev` открыть `/tests/fixtures/wave01/astra2/`, затем `?editor`, `?editor&invalid`, `?editor&browse`. Поиск по «вербовщик», фильтр отрядов, открытие и закрытие карточки. В редакторе убрать копию, вернуть её, добрать последнюю карту до допустимого состава. В ошибочной колоде удалить оба недопустимых ID.

| Chromium | Коллекция | Редактор |
| --- | --- | --- |
| 320×740 | [Альбом](../../tests/fixtures/wave01/astra2/album-320.jpg) | [Состав](../../tests/fixtures/wave01/astra2/deck-320.jpg) |
| 390×844 | [Альбом](../../tests/fixtures/wave01/astra2/album-390.jpg) · [Просмотр](../../tests/fixtures/wave01/astra2/detail-390.jpg) | [Состав](../../tests/fixtures/wave01/astra2/deck-390.jpg) · [Подбор](../../tests/fixtures/wave01/astra2/picker-390.jpg) |
| 1280×860 | [Альбом](../../tests/fixtures/wave01/astra2/album-1280.jpg) | [Обе панели](../../tests/fixtures/wave01/astra2/deck-1280.jpg) |

В Chromium ширина документа совпала с 320, 390 и 1280 px. Новые модули и тестовый экран в production не подключены. Входной JS сборки 74 657 байт (30 067 gzip). Замеры FPS и памяти, проверка на физическом телефоне и визуальная приёмка остаются после интеграции.
