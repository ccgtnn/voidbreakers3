import { slots, snapshot, type Basket, type Recipe, type VillageSetup } from './catalog.ts'

export const TICK_MS = 100

export interface Job {
  readonly id: number
  readonly recipe: Recipe
  readonly remaining: number
  readonly reserved: number
}
export interface VillageState extends VillageSetup {
  readonly jobs: readonly Job[]
  readonly paused: boolean
  readonly nextId: number
}
export type VillageAction =
  | { type: 'start'; site: string }
  | { type: 'cancel'; id: number }
  | { type: 'pause' | 'resume' }
export type VillageCommand = VillageAction | { type: 'advance'; ticks: number }
export type VillageEvent = { type: 'started' | 'cancelled' | 'crafted'; job: Job }
export type StartError = 'invalid-recipe' | 'paused' | 'busy' | 'shortage' | 'full' | 'id-limit'
export interface Transition {
  state: VillageState
  events: readonly VillageEvent[]
  error?: StartError | 'invalid-time' | 'stale-job' | 'invalid-command'
}

export function createVillage(input: VillageSetup): VillageState {
  return Object.freeze({ ...snapshot(input), jobs: Object.freeze([]), paused: false, nextId: 1 })
}

export function used(s: VillageState): number {
  return s.jobs.reduce((n, job) => n + job.reserved, slots(s, s.stock))
}

function reservation(s: VillageState, r: Recipe) {
  // Either cancel OR finish. Both outcomes must still fit after other sites start.
  return Math.max(slots(s, r.cost), s.materials[r.output]!.space)
}

// Same preflight for the view and command, following farm/craft and canSpend.
export function startError(s: VillageState, site: string): StartError | undefined {
  const r = s.recipes.find(recipe => recipe.site === site)
  if (!r) return 'invalid-recipe'
  if (s.paused) return 'paused'
  if (s.jobs.some(j => j.recipe.site === site)) return 'busy'
  if (s.nextId >= Number.MAX_SAFE_INTEGER) return 'id-limit'
  if (!Object.entries(r.cost).every(([k, n]) => n <= (s.stock[k] ?? 0))) return 'shortage'
  if (used(s) - slots(s, r.cost) + reservation(s, r) > s.capacity) return 'full'
}

function transfer(stock: Basket, cost: Basket, sign: 1 | -1): Basket {
  const next = { ...stock }
  for (const [k, n] of Object.entries(cost)) next[k] = (stock[k] ?? 0) + sign * n
  return Object.freeze(next)
}

export function applyVillage(s: VillageState, command: VillageCommand): Transition {
  const reject = (error: Transition['error']): Transition => ({ state: s, events: [], error })
  const change = (patch: Partial<VillageState>, events: VillageEvent[] = []): Transition =>
    ({ state: Object.freeze({ ...s, ...patch }), events })

  switch (command.type) {
    case 'pause':
    case 'resume':
      return change({ paused: command.type === 'pause' })
    case 'start': {
      const error = startError(s, command.site)
      if (error) return reject(error)
      const recipe = s.recipes.find(r => r.site === command.site)!
      const job = Object.freeze({
        id: s.nextId, recipe, remaining: recipe.ticks, reserved: reservation(s, recipe),
      })
      return change({
        stock: transfer(s.stock, recipe.cost, -1), nextId: s.nextId + 1,
        // Stable deadline order keeps batched events identical to single ticks.
        jobs: Object.freeze([...s.jobs, job].sort((a, b) => a.remaining - b.remaining)),
      }, [{ type: 'started', job }])
    }
    case 'cancel': {
      const job = s.jobs.find(j => j.id === command.id)
      if (!job) return reject('stale-job')
      return change({
        stock: transfer(s.stock, job.recipe.cost, 1),
        jobs: Object.freeze(s.jobs.filter(j => j !== job)),
      }, [{ type: 'cancelled', job }])
    }
    case 'advance': {
      const { ticks } = command
      if (!Number.isSafeInteger(ticks) || ticks < 0) return reject('invalid-time')
      if (s.paused || !ticks || !s.jobs.length) return { state: s, events: [] }

      // Batch Idle II's decrement → credit → delete → crafted, without a per-tick loop.
      let stock = s.stock
      const jobs: Job[] = [], events: VillageEvent[] = []
      for (const job of s.jobs) {
        const remaining = Math.max(0, job.remaining - ticks)
        const next = Object.freeze({ ...job, remaining })
        if (remaining) jobs.push(next)
        else {
          stock = transfer(stock, { [job.recipe.output]: 1 }, 1)
          events.push({ type: 'crafted', job: next })
        }
      }
      return change({ stock, jobs: Object.freeze(jobs) }, events)
    }
    default: return reject('invalid-command')
  }
}
