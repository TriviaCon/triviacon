import type { GameState } from '@shared/types/state'

export interface GameStateSource {
  onStateUpdate: (callback: (state: GameState) => void) => () => void
  getState: () => Promise<GameState>
}

/**
 * Follow the main process's game state: every push, plus one pull on start so
 * a renderer that (re)loads mid-game doesn't sit on the initial state until the
 * next broadcast. A push always wins over the pull's reply, since it is at
 * least as fresh. Returns an unsubscribe function.
 */
export function subscribeGameState(
  source: GameStateSource,
  onState: (state: GameState) => void
): () => void {
  let settled = false

  const unsubscribe = source.onStateUpdate((state) => {
    settled = true
    onState(state)
  })

  source.getState().then(
    (state) => {
      if (settled) return
      settled = true
      onState(state)
    },
    (err) => console.error('Failed to fetch game state:', err)
  )

  return () => {
    settled = true
    unsubscribe()
  }
}
