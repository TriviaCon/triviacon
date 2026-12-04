import { describe, expect, it, vi } from 'vitest'
import type { GameState } from '@shared/types/state'
import { INITIAL_GAME_STATE } from '@shared/types/state'
import { subscribeGameState } from './subscribeGameState'

function state(round: number): GameState {
  return { ...INITIAL_GAME_STATE, round }
}

function fakeSource() {
  let push: ((s: GameState) => void) | null = null
  let resolve!: (s: GameState) => void
  let reject!: (e: unknown) => void
  const unsubscribe = vi.fn(() => {
    push = null
  })
  const source = {
    onStateUpdate: (cb: (s: GameState) => void) => {
      push = cb
      return unsubscribe
    },
    getState: () =>
      new Promise<GameState>((res, rej) => {
        resolve = res
        reject = rej
      })
  }
  return {
    source,
    unsubscribe,
    push: (s: GameState) => push?.(s),
    reply: async (s: GameState) => {
      resolve(s)
      await Promise.resolve()
    },
    fail: async (e: unknown) => {
      reject(e)
      await Promise.resolve()
    }
  }
}

describe('subscribeGameState', () => {
  it('applies the fetched state when no push has arrived', async () => {
    const f = fakeSource()
    const onState = vi.fn()
    subscribeGameState(f.source, onState)
    await f.reply(state(3))
    expect(onState).toHaveBeenCalledExactlyOnceWith(state(3))
  })

  it('ignores a fetch reply that lands after a push', async () => {
    const f = fakeSource()
    const onState = vi.fn()
    subscribeGameState(f.source, onState)
    f.push(state(5))
    await f.reply(state(4))
    expect(onState.mock.calls).toEqual([[state(5)]])
  })

  it('keeps applying pushes after the fetch', async () => {
    const f = fakeSource()
    const onState = vi.fn()
    subscribeGameState(f.source, onState)
    await f.reply(state(1))
    f.push(state(2))
    expect(onState.mock.calls).toEqual([[state(1)], [state(2)]])
  })

  it('ignores a fetch reply after unsubscribing', async () => {
    const f = fakeSource()
    const onState = vi.fn()
    const stop = subscribeGameState(f.source, onState)
    stop()
    await f.reply(state(1))
    expect(onState).not.toHaveBeenCalled()
    expect(f.unsubscribe).toHaveBeenCalledOnce()
  })

  it('survives a failed fetch and still follows pushes', async () => {
    const f = fakeSource()
    const onState = vi.fn()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    subscribeGameState(f.source, onState)
    await f.fail(new Error('boom'))
    f.push(state(7))
    expect(onState.mock.calls).toEqual([[state(7)]])
    error.mockRestore()
  })
})
