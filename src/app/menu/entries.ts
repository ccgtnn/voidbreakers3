import type { Route } from '../../shared/routes'
type MenuRoute = Exclude<Route, 'menu' | 'settings' | 'battle'>
export type MenuTile = { route: MenuRoute; subtitle: string; symbol: string }
export const featuredTiles = [
  { route: 'campaigns', subtitle: 'Истории и главы', symbol: '◈' },
  { route: 'expedition', subtitle: 'Приключения и добыча', symbol: '✧' },
] as const satisfies readonly MenuTile[]
export const utilityTiles = [
  { route: 'collection', subtitle: 'Карты и фракции', symbol: '◈' },
  { route: 'decks', subtitle: 'Собрать колоду', symbol: '▱' },
  { route: 'village', subtitle: 'Развитие и ресурсы', symbol: '⌂' },
  { route: 'terminal', subtitle: 'Журнал и задания', symbol: '▤' },
] as const satisfies readonly MenuTile[]
