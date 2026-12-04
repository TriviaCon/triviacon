export interface Shortcut {
  /** `KeyboardEvent.key`, compared case-insensitively. */
  key: string
  /** Ctrl on Windows/Linux, Cmd on macOS. */
  mod?: boolean
  shift?: boolean
}

type KeyLike = Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey' | 'repeat'>

/**
 * Exact match on modifiers: Ctrl+S must not fire on Ctrl+Shift+S, and a held
 * key must not save or add a question once per auto-repeat.
 */
export function matchesShortcut(e: KeyLike, shortcut: Shortcut): boolean {
  if (e.repeat || e.altKey) return false
  if ((e.ctrlKey || e.metaKey) !== Boolean(shortcut.mod)) return false
  if (e.shiftKey !== Boolean(shortcut.shift)) return false
  return e.key.toLowerCase() === shortcut.key.toLowerCase()
}

const KEY_NAMES: Record<string, string> = { enter: 'Enter' }

export function shortcutLabel(shortcut: Shortcut, platform: string): string {
  const mac = platform === 'darwin'
  const key = KEY_NAMES[shortcut.key.toLowerCase()] ?? shortcut.key.toUpperCase()
  const parts = [
    shortcut.mod ? (mac ? '⌘' : 'Ctrl') : null,
    shortcut.shift ? (mac ? '⇧' : 'Shift') : null,
    key
  ].filter((p): p is string => p !== null)
  return parts.join(mac ? '' : '+')
}

export const SHORTCUTS = {
  save: { key: 's', mod: true },
  saveAs: { key: 's', mod: true, shift: true },
  newQuiz: { key: 'n', mod: true },
  openQuiz: { key: 'o', mod: true },
  addQuestion: { key: 'Enter', mod: true }
} satisfies Record<string, Shortcut>
