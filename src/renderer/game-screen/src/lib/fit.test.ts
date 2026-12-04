import { describe, it, expect } from 'vitest'
import { fitScale, maxTileSize } from './fit'

describe('fitScale', () => {
  it('leaves content that fits at full size', () => {
    expect(fitScale({ width: 800, height: 400 }, { width: 1000, height: 600 })).toBe(1)
  })

  it('never scales up', () => {
    expect(fitScale({ width: 100, height: 100 }, { width: 1000, height: 1000 })).toBe(1)
  })

  // An 11-team ranking taller than a 1024×768 projector.
  it('scales down by the tighter of the two dimensions', () => {
    expect(fitScale({ width: 900, height: 1200 }, { width: 1000, height: 600 })).toBe(0.5)
    expect(fitScale({ width: 2000, height: 300 }, { width: 1000, height: 600 })).toBe(0.5)
  })

  it('stops at the readability floor', () => {
    expect(fitScale({ width: 500, height: 6000 }, { width: 1000, height: 600 }, 0.4)).toBe(0.4)
  })

  it('treats empty content as already fitting', () => {
    expect(fitScale({ width: 0, height: 0 }, { width: 1000, height: 600 })).toBe(1)
  })
})

describe('maxTileSize', () => {
  it('grows with the board instead of stopping at a fixed size', () => {
    expect(maxTileSize(900)).toBe(378)
    expect(maxTileSize(1800)).toBe(756)
  })
})
