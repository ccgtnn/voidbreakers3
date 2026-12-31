# Wave 01 · Астра 2 · Коллекция и колоды

Кандидат для интегратора от `checkpoint/wave01` (`4965e5075ac69b8e88136b5a043eb124c9a33e50`).
Ветка `wave01/astra-2-collection-decks`. Точный HEAD, PR и CI — в [эстафете Астры 2](https://app.notion.com/p/447a350036ef819e83adc2d3da6ae5d0).

## Кривая маны и просмотр эффекта · телефон

[Поручение Астры 6](https://github.com/ccgtnn/voidbreakers3/pull/8#issuecomment-8266746740) продолжает `f1445680ebc988ef806bcea20a441e269cce4a09` в [Draft PR №8](https://github.com/ccgtnn/voidbreakers3/pull/8).

В «Составе» нижние подписи обозначают ману, числа над столбцами — количество копий. Группы 0–6 и 7+ нужны только для компактного отображения. Общий счётчик включает каждую запись из deck.cards. Неизвестные ID учтены отдельно от столбцов. Если в списке есть токен, диаграмма учитывает его стоимость, а проверка состава показывает ошибку. При смене deck.cards диаграмма пересчитывается. Публичные props и события не менялись.

В «Подборе карт» коснитесь иллюстрации или описания для просмотра. Закройте карточку крестиком или касанием фона. Добавление только через «+». Без owned доступен просмотр.

| Chromium 141 · CSS px | Обычное движение | Уменьшенное движение | Ширина документа | Мин. цель | Прокрутка до и после |
| --- | --- | --- | --- | --- | --- |
| 320×568 | [Полная](../../tests/fixtures/wave01/astra2/phone-full-320.jpg) | [Просмотр](../../tests/fixtures/wave01/astra2/phone-effect-320.jpg) · [Ошибки](../../tests/fixtures/wave01/astra2/phone-invalid-320.jpg) | 320 | 44×44 | 1265 → 1265 |
| 390×844 | [Полная](../../tests/fixtures/wave01/astra2/phone-full-390.jpg) · [Подбор](../../tests/fixtures/wave01/astra2/phone-picker-390.jpg) | [Просмотр](../../tests/fixtures/wave01/astra2/phone-effect-390.jpg) · [Пустая](../../tests/fixtures/wave01/astra2/phone-empty-390.jpg) | 390 | 44×44 | 1015 → 1015 |

Команды проверки — `node --test tests/wave01-astra2-*.test.mjs`, `node tests/fixtures/wave01/astra2/browser.mjs --phone` и `npm run verify`. Добавьте `--capture` к браузерной проверке для обновления семи кадров. CHROME_BIN указывает путь к Chromium. В dev доступны параметры `?editor&empty`, `?editor&full`, `?editor&invalid`, `?editor&browse`.

Все четыре сочетания размера и prefers-reduced-motion прошли. Проверены касания, свайп по открытому просмотру, сохранение запроса «о» и позиции списка, полнота текста, изменения счётчиков после удаления и добавления, отсутствие горизонтального переполнения. Использована эмуляция телефона. Новые проверки не охватывают физическое устройство, ПК и реальный маршрут игры. Далее — ревью Астры 6.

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

## Исходная проверка · f144568

Запустить `npm run verify`, отдельно `node --test tests/wave01-astra2-*.test.mjs` и `node tests/fixtures/wave01/astra2/browser.mjs` (Chromium через CHROME_BIN либо /usr/bin/chromium). Флаг `--capture` обновляет снимки. Для ручной проверки после `npm run dev` открыть `/tests/fixtures/wave01/astra2/`, затем `?editor`, `?editor&invalid`, `?editor&browse`. Поиск по «вербовщик», фильтр отрядов, открытие и закрытие карточки. В редакторе убрать копию, вернуть её, добрать последнюю карту до допустимого состава. В ошибочной колоде удалить оба недопустимых ID.

| Chromium | Коллекция | Редактор |
| --- | --- | --- |
| 320×740 | [Альбом](../../tests/fixtures/wave01/astra2/album-320.jpg) | [Состав](../../tests/fixtures/wave01/astra2/deck-320.jpg) |
| 390×844 | [Альбом](../../tests/fixtures/wave01/astra2/album-390.jpg) · [Просмотр](../../tests/fixtures/wave01/astra2/detail-390.jpg) | [Состав](../../tests/fixtures/wave01/astra2/deck-390.jpg) · [Подбор](../../tests/fixtures/wave01/astra2/picker-390.jpg) |
| 1280×860 | [Альбом](../../tests/fixtures/wave01/astra2/album-1280.jpg) | [Обе панели](../../tests/fixtures/wave01/astra2/deck-1280.jpg) |

В Chromium ширина документа совпала с 320, 390 и 1280 px. Новые модули и тестовый экран в production не подключены. Входной JS сборки 74 657 байт (30 067 gzip). Замеры FPS и памяти, проверка на физическом телефоне и визуальная приёмка остаются после интеграции.
