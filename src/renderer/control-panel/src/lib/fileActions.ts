/**
 * New and Open replace the open quiz. Ask first only when that would throw
 * work away: with nothing open, or nothing unsaved, the confirmation is a false
 * alarm the host learns to click through.
 */
export function needsDiscardConfirm(quizFilePath: string | null, quizDirty: boolean): boolean {
  return quizFilePath !== null && quizDirty
}
