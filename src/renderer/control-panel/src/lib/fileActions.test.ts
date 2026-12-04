import { describe, it, expect } from 'vitest'
import { needsDiscardConfirm } from './fileActions'

describe('needsDiscardConfirm', () => {
  it('asks when an open quiz has unsaved changes', () => {
    expect(needsDiscardConfirm('/quizzes/night.tcq', true)).toBe(true)
  })

  it('does not ask when the open quiz is saved', () => {
    expect(needsDiscardConfirm('/quizzes/night.tcq', false)).toBe(false)
  })

  it('does not ask when no quiz is open', () => {
    expect(needsDiscardConfirm(null, false)).toBe(false)
    expect(needsDiscardConfirm(null, true)).toBe(false)
  })
})
