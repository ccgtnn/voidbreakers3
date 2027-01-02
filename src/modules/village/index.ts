export { slots, type Basket, type Material, type Recipe, type VillageSetup } from './catalog.ts'
export {
  TICK_MS, createVillage, applyVillage, startError, used,
  type VillageAction, type VillageCommand, type VillageEvent, type VillageState,
  type StartError, type Job, type Transition,
} from './production.ts'
export type { VillageProps, VillageEmits } from './screen.ts'
export const loadVillageScreen = () => import('./VillageScreen.vue').then(m => m.default)
