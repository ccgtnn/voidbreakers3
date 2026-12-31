export interface Preferences {
  volume: number
  reducedMotion: boolean
}
export const SETTINGS_KEY = 'vb3:preferences:v1'
export const defaultPreferences = (): Preferences => ({ volume: 70, reducedMotion: false })
export interface StoragePort { getItem(key: string): string | null; setItem(key: string, value: string): void }
export function normalizePreferences(value: unknown): Preferences {
  const defaults = defaultPreferences()
  if (!value || typeof value !== 'object') return defaults
  const raw = value as Partial<Preferences>
  return {
    volume: typeof raw.volume === 'number' && Number.isFinite(raw.volume)
      ? Math.min(100, Math.max(0, Math.round(raw.volume))) : defaults.volume,
    reducedMotion: typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : defaults.reducedMotion,
  }
}
export function loadPreferences(storage: StoragePort | undefined): Preferences {
  try { return normalizePreferences(JSON.parse(storage?.getItem(SETTINGS_KEY) ?? 'null')) }
  catch { return defaultPreferences() }
}
export function savePreferences(storage: StoragePort | undefined, value: Preferences): boolean {
  try {
    if (!storage) return false
    storage.setItem(SETTINGS_KEY, JSON.stringify(normalizePreferences(value)))
    return true
  } catch { return false }
}
