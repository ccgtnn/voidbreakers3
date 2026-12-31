import { defineAsyncComponent } from 'vue'
import { lazyViewOptions } from '../../shared/lazyView'
export const SettingsScreen = defineAsyncComponent({ ...lazyViewOptions, loader: () => import('./SettingsScreen.vue') })
export { loadPreferences, savePreferences, defaultPreferences } from './preferences'
export type { Preferences } from './preferences'
