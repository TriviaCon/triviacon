import { app } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { getPortableRoot } from './portablePath'
import type { TimerSoundMode } from '@shared/types/state'

export type VisualizerColorMode = 'heatmap' | 'rainbow' | 'gradient'
export type FanfareSound = 'ff5' | 'nfl' | 'pokemon'

export interface AppSettings {
  language: string
  defaultVolume: number
  visualizerColorMode: VisualizerColorMode
  visualizerBarCount: number
  timerSound: TimerSoundMode
  fanfareSound: FanfareSound
  appTheme: string
  /** Directory of the last quiz file opened or saved. Not user-facing. */
  lastQuizDir: string | null
  /** Directory of the last media file attached. Not user-facing. */
  lastMediaDir: string | null
}

const DEFAULTS: AppSettings = {
  language: 'pl',
  defaultVolume: 0.1,
  visualizerColorMode: 'heatmap',
  visualizerBarCount: 48,
  timerSound: 'beeps-and-buzz',
  fanfareSound: 'ff5',
  appTheme: 'system',
  lastQuizDir: null,
  lastMediaDir: null
}

const SETTINGS_FILENAME = 'triviacon-settings.json'

/** Try portable path (next to executable), fallback to userData. */
function resolveSettingsPath(): string {
  // Portable: next to the app executable
  const portablePath = join(getPortableRoot(), SETTINGS_FILENAME)
  if (existsSync(portablePath)) return portablePath

  // Try writing to portable location
  try {
    writeFileSync(portablePath, JSON.stringify(DEFAULTS, null, 2))
    return portablePath
  } catch {
    // Not writable (e.g. system-installed) — fallback to userData
  }

  return join(app.getPath('userData'), SETTINGS_FILENAME)
}

let settingsPath: string | null = null
let cached: AppSettings | null = null

function getPath(): string {
  if (!settingsPath) settingsPath = resolveSettingsPath()
  return settingsPath
}

/** Where the app keeps its own files: beside the executable, or userData if that isn't writable. */
export function getSettingsDir(): string {
  return dirname(getPath())
}

export function loadSettings(): AppSettings {
  if (cached) return cached

  const path = getPath()
  try {
    if (existsSync(path)) {
      const raw = readFileSync(path, 'utf-8')
      const merged: AppSettings = { ...DEFAULTS, ...JSON.parse(raw) }
      cached = merged
      return merged
    }
  } catch {
    // Corrupt file — use defaults
  }

  cached = { ...DEFAULTS }
  saveSettings(cached)
  return cached
}

export function saveSettings(settings: AppSettings): void {
  cached = settings
  const path = getPath()
  try {
    writeFileSync(path, JSON.stringify(settings, null, 2))
  } catch (err) {
    console.error('Failed to save settings:', err)
  }
}

export function getSetting<K extends keyof AppSettings>(key: K): AppSettings[K] {
  return loadSettings()[key]
}

export function setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): void {
  const settings = loadSettings()
  settings[key] = value
  saveSettings(settings)
}
