// Public API. Consumers (including AI) receive projection + legal actions, not
// direct access to engine state or private opponent hand/deck.
export { startBattle, dispatch } from './engine.ts'
export { getLegalActions, validate } from './actions.ts'
export { project } from './projection.ts'
export type { Result } from './engine.ts'
export type { BattleState } from './state.ts'
