import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'

let root: string
let settingsDir: string

vi.mock('./portablePath', () => ({ getPortableRoot: () => root }))
vi.mock('./settings', () => ({ getSettingsDir: () => settingsDir }))

const details = { name: 'Pub Night', author: 'A', categoryCount: 1, questionCount: 5 }

/** A fresh module is a fresh app start: nothing cached, everything read from disk. */
async function startApp() {
  vi.resetModules()
  return import('./quizHistory')
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'tcq-history-'))
  settingsDir = root
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

describe('quizHistory', () => {
  it('starts empty without a history file', async () => {
    expect(await (await startApp()).listRecentQuizzes()).toEqual([])
  })

  it('remembers across restarts and flags files that are gone', async () => {
    const present = join(root, 'here.tcq')
    await writeFile(present, '')
    const first = await startApp()
    first.rememberQuiz(join(root, 'gone.tcq'), details)
    first.rememberQuiz(present, details)

    const list = await (await startApp()).listRecentQuizzes()
    expect(list).toEqual([
      { id: 'here.tcq', ...details, fileName: 'here.tcq', fullPath: present, missing: false },
      expect.objectContaining({ id: 'gone.tcq', missing: true })
    ])
  })

  it('notices a missing file coming back', async () => {
    const app = await startApp()
    app.rememberQuiz(join(root, 'stick.tcq'), details)
    expect((await app.listRecentQuizzes())[0].missing).toBe(true)
    await writeFile(join(root, 'stick.tcq'), '')
    expect((await app.listRecentQuizzes())[0].missing).toBe(false)
  })

  it('only gives out paths for quizzes on the list', async () => {
    const app = await startApp()
    app.rememberQuiz(join(root, 'a.tcq'), details)
    expect(app.recentQuizPath('a.tcq')).toBe(join(root, 'a.tcq'))
    expect(app.recentQuizPath('/etc/passwd')).toBeNull()
    app.forgetQuiz('a.tcq')
    expect(app.recentQuizPath('a.tcq')).toBeNull()
  })

  it('clears the file, not just the screen', async () => {
    const app = await startApp()
    app.rememberQuiz(join(root, 'a.tcq'), details)
    app.clearQuizHistory()
    expect(await readFile(join(root, 'triviacon-history.json'), 'utf-8')).not.toContain('a.tcq')
  })

  it('recovers from a damaged file', async () => {
    await writeFile(join(root, 'triviacon-history.json'), '{"version":1,"rec')
    const app = await startApp()
    expect(await app.listRecentQuizzes()).toEqual([])
    app.rememberQuiz(join(root, 'a.tcq'), details)
    expect(await (await startApp()).listRecentQuizzes()).toHaveLength(1)
  })

  it('keeps working for the session when the history cannot be written', async () => {
    settingsDir = join(root, 'no-such-dir')
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const app = await startApp()
    expect(() => app.rememberQuiz(join(root, 'a.tcq'), details)).not.toThrow()
    expect(await app.listRecentQuizzes()).toHaveLength(1)
    error.mockRestore()
  })
})
