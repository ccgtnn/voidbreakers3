# Voidbreakers III

Единая карточная игра для телефона и ПК. V0.1.0 — оболочка и меню, не боевой прототип.

- Node.js 24, Vue 3, TypeScript strict, Vite.
- `npm ci`, `npm run dev`, `npm run verify`.
- `npm run build && npm run standalone` — один HTML для визуальной приёмки (тот же билд).
- Публикация: после приёмки и мержа выбрать GitHub Pages → Source: GitHub Actions, если ещё не включено. Workflow разворачивает dist, маршруты через hash.
- Notion: [VB3](https://app.notion.com/p/447a350036ef81489b9fe6b0d11f93a0).

Перед работой прочитать [AGENTS.md](AGENTS.md) и [архитектуру](docs/architecture.md). Не строить отдельные песочницы.
