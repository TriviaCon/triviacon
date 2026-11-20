import { useEffect, useRef } from 'react'
import { matchesShortcut, type Shortcut } from '@renderer/lib/shortcuts'

/**
 * Window-level shortcut. Listens in the capture phase so it runs before the
 * rich-text editors, which would otherwise take Ctrl+Enter as a line break.
 */
export function useShortcut(shortcut: Shortcut, handler: () => void, enabled = true): void {
  const handlerRef = useRef(handler)
  handlerRef.current = handler

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (!matchesShortcut(e, shortcut)) return
      e.preventDefault()
      e.stopPropagation()
      handlerRef.current()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [shortcut, enabled])
}
