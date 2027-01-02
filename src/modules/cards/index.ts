import { createCatalog } from '../../shared/contracts/catalog.ts'
import { legions } from './packs/legions.ts'
import { neutral } from './packs/neutral.ts'

export const CARD_CATALOG_VERSION='vb3-starter-v1'
export const starterCatalog=createCatalog([...legions,...neutral])
export { starterDecks } from './starter.ts'
export type { StarterDeck } from './starter.ts'
export { cardArtUrl } from './art.ts'
export { pveDecks, pveCatalog, collectibles, PVE_VERSION } from './pve.ts'
export { pveArtUrl } from './pveArt.ts'
export { flurryTrialCatalog, flurryTrialDecks, FLURRY_TRIAL_VERSION } from './flurryTrial.ts'
export { trialDecks, trialIndices, trialCatalog, trialVersion } from './formationTrial.ts'
