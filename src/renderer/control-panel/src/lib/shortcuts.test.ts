import { describe, it, expect } from 'vitest'
import { matchesShortcut, shortcutLabel, SHORTCUTS } from './shortcuts'

const key = (k: string, mods: Partial<KeyboardEvent> = {}) => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  repeat: false,
  ...mods
})

describe('matchesShortcut', () => {
  it('accepts Ctrl or Cmd as the modifier', () => {
    expect(matchesShortcut(key('s', { ctrlKey: true }), SHORTCUTS.save)).toBe(true)
    expect(matchesShortcut(key('s', { metaKey: true }), SHORTCUTS.save)).toBe(true)
  })

  it('does not fire Save on Save As, or Save As on Save', () => {
    expect(matchesShortcut(key('S', { ctrlKey: true, shiftKey: true }), SHORTCUTS.save)).toBe(false)
    expect(matchesShortcut(key('s', { ctrlKey: true }), SHORTCUTS.saveAs)).toBe(false)
    expect(matchesShortcut(key('S', { ctrlKey: true, shiftKey: true }), SHORTCUTS.saveAs)).toBe(
      true
    )
  })

  it('ignores the bare key, Alt combinations and auto-repeat', () => {
    expect(matchesShortcut(key('s'), SHORTCUTS.save)).toBe(false)
    expect(matchesShortcut(key('s', { ctrlKey: true, altKey: true }), SHORTCUTS.save)).toBe(false)
    expect(matchesShortcut(key('s', { ctrlKey: true, repeat: true }), SHORTCUTS.save)).toBe(false)
  })

  it('matches named keys', () => {
    expect(matchesShortcut(key('Enter', { ctrlKey: true }), SHORTCUTS.addQuestion)).toBe(true)
  })
})

describe('shortcutLabel', () => {
  it('uses Ctrl and plus signs off macOS', () => {
    expect(shortcutLabel(SHORTCUTS.saveAs, 'linux')).toBe('Ctrl+Shift+S')
    expect(shortcutLabel(SHORTCUTS.addQuestion, 'win32')).toBe('Ctrl+Enter')
  })

  it('uses symbols on macOS', () => {
    expect(shortcutLabel(SHORTCUTS.saveAs, 'darwin')).toBe('⌘⇧S')
  })
})
