import { slots, type Recipe } from './catalog.ts'
import { used, type VillageState } from './production.ts'

// Stock excludes committed inputs. used() already includes each job's reservation.
export function storageView(state: VillageState) {
  const stored = slots(state, state.stock)
  const total = used(state)
  return { stored, reserved: total - stored, free: state.capacity - total, total }
}

export function orderView(state: VillageState, recipe: Recipe) {
  const job = state.jobs.find(j => j.recipe.site === recipe.site)
  const order = job?.recipe ?? recipe
  const inputs = Object.entries(order.cost).map(([key, required]) => ({
    key, name: state.materials[key]!.name, available: state.stock[key] ?? 0, required,
  }))
  const missing = job ? [] : inputs.filter(i => i.available < i.required)
    .map(i => i.name + ' ×' + (i.required - i.available))
  const ingredients = inputs.map(i => i.name + ' ×' + i.required).join(' + ')
  return { job, inputs, ingredients, missing, output: state.materials[order.output]!.name }
}
