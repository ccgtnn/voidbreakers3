# Voidbreakers III

Единая карточная игра для телефона и ПК. V0.1.1 — оболочка и меню с кампаниями и экспедициями, не боевой прототип.

- Node.js 24, Vue 3, TypeScript strict, Vite.
- `npm ci`, `npm run dev`, `npm run verify`.
- `npm run standalone` — один HTML для визуальной приёмки (тот же исходный код, отдельный формат сборки). Production `dist/` остаётся разбитым на ленивые модули и кешируемые ресурсы.
- `npm run smoke` после verify и standalone: браузерная проверка с установленным Chrome/Chromium (задать CHROME_BIN, если не найден по стандартному пути).
- Публикация: после приёмки и мержа выбрать GitHub Pages → Source: GitHub Actions, если ещё не включено. Workflow разворачивает dist, маршруты через hash.
- Notion: [VB3](https://app.notion.com/p/447a350036ef81489b9fe6b0d11f93a0).

Перед работой прочитать [AGENTS.md](AGENTS.md) и [архитектуру](docs/architecture.md). Не строить отдельные песочницы.
