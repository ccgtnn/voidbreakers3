// Adapted from Idle II farm/catalog.ts and economy.ts @ b5001705.
// IDs, storage sizes and recipes belong to the caller.
export type Basket = Readonly<Record<string, number>>
export interface Material {
  readonly name: string
  readonly space: number
}
export interface Recipe {
  readonly site: string
  readonly name: string
  readonly cost: Basket
  readonly output: string
  readonly ticks: number
}
export interface VillageSetup {
  readonly materials: Readonly<Record<string, Material>>
  readonly recipes: readonly Recipe[]
  readonly capacity: number
  readonly stock: Basket
}

const positive = (n: number) => Number.isSafeInteger(n) && n > 0
const label = (s: string) => typeof s === 'string' && s.trim().length > 0
const record = (v: unknown) => v != null && typeof v === 'object' &&
  (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null)
const id = (s: string) => label(s) && !Object.hasOwn(Object.prototype, s)

export function slots({ materials }: VillageSetup, basket: Basket): number {
  return Object.entries(basket).reduce((n, [k, count]) => n + count * materials[k]!.space, 0)
}

// Validate once before starting a session. No live references to mutable test data.
export function snapshot(input: VillageSetup): VillageSetup {
  const { materials, recipes, capacity, stock } = input
  if (!positive(capacity) || !record(materials) || !Object.keys(materials).length ||
      !Object.entries(materials).every(([k, m]) => id(k) && label(m?.name) && positive(m.space))) {
    throw new RangeError('invalid-storage')
  }
  const known = (k: string) => typeof k === 'string' && Object.hasOwn(materials, k)
  if (!record(stock) || !Object.entries(stock).every(([k, n]) => known(k) && (n === 0 || positive(n))) ||
      slots(input, stock) > capacity) throw new RangeError('invalid-stock')

  const sites = new Set<string>()
  if (!Array.isArray(recipes) || !recipes.length) throw new RangeError('invalid-recipe')
  for (const r of input.recipes) {
    if (!id(r?.site) || sites.has(r.site) || !label(r.name) || !positive(r.ticks) ||
        !known(r.output) || !record(r.cost) || !Object.keys(r.cost).length ||
        !Object.entries(r.cost).every(([k, n]) => known(k) && positive(n)) ||
        !Number.isSafeInteger(slots(input, r.cost))) throw new RangeError('invalid-recipe')
    sites.add(r.site)
  }
  return Object.freeze({
    capacity, stock: Object.freeze({ ...stock }),
    materials: Object.freeze(Object.fromEntries(Object.entries(materials)
      .map(([k, m]) => [k, Object.freeze({ ...m })]))),
    recipes: Object.freeze(recipes.map(r => Object.freeze({ ...r, cost: Object.freeze({ ...r.cost }) }))),
  })
}
