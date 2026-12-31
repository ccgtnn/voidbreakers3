export const routes = {
  menu: 'Главное меню',
  battle: 'Сражение',
  campaigns: 'Кампании',
  expedition: 'Экспедиции',
  collection: 'Коллекция',
  decks: 'Колоды',
  village: 'Поселение',
  terminal: 'Терминал',
  settings: 'Настройки',
} as const
export type Route = keyof typeof routes
export function parseRoute(hash: string): Route {
  const candidate = hash.replace(/^#\/?/, '').split(/[/?]/)[0] ?? ''
  return Object.hasOwn(routes, candidate) ? candidate as Route : 'menu'
}
export function routeHref(route: Route): string {
  return route === 'menu' ? '#/' : '#/' + route
}
