import type { VillageState, VillageEvent, VillageAction } from './production.ts'

export interface VillageProps {
  title: string
  state: VillageState
  art: { panorama?: string; sites: Readonly<Record<string, string | undefined>> }
  events?: readonly VillageEvent[]
  reducedMotion?: boolean
}
export type VillageEmits = {
  action: [action: VillageAction]
  back: []
}
