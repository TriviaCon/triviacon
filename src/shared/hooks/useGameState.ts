import { useState, useEffect } from 'react'
import type { GameState } from '@shared/types/state'
import { INITIAL_GAME_STATE } from '@shared/types/state'
import { subscribeGameState } from './subscribeGameState'

/** Module-level cache so state survives component remounts. */
let cachedState: GameState = INITIAL_GAME_STATE

export function useGameState(): GameState {
  const [state, setState] = useState<GameState>(cachedState)

  useEffect(
    () =>
      subscribeGameState(window.api, (newState) => {
        cachedState = newState
        setState(newState)
      }),
    []
  )

  return state
}
