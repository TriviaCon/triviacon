import { describe, it, expect } from 'vitest'
import { posix, win32 } from 'path'
import {
  MAX_RECENT,
  addRecent,
  parseHistory,
  resolveStoredPath,
  serializeHistory,
  storedFileName,
  toStoredPath,
  type RecentEntry
} from './recentQuizzes'

const entry = (path: string, name = path): RecentEntry => ({
  path,
  name,
  author: 'Author',
  categoryCount: 2,
  questionCount: 10
})

describe('stored paths', () => {
  it('follows a quiz on the stick to a different drive letter', () => {
    const stored = toStoredPath('E:\\app\\quizzes\\pub.tcq', 'E:\\app', win32)
    expect(stored).toBe('quizzes/pub.tcq')
    expect(resolveStoredPath(stored, 'F:\\app', win32)).toBe('F:\\app\\quizzes\\pub.tcq')
  })

  it('follows a quiz on the stick from Windows to Linux', () => {
    const stored = toStoredPath('E:\\app\\quizzes\\pub.tcq', 'E:\\app', win32)
    expect(resolveStoredPath(stored, '/media/a/stick/app', posix)).toBe(
      '/media/a/stick/app/quizzes/pub.tcq'
    )
  })

  it('keeps quizzes outside the portable root absolute', () => {
    expect(toStoredPath('/home/a/pub.tcq', '/opt/app', posix)).toBe('/home/a/pub.tcq')
    expect(toStoredPath('/opt/pub.tcq', '/opt/app', posix)).toBe('/opt/pub.tcq')
    expect(toStoredPath('/opt/app-2/pub.tcq', '/opt/app', posix)).toBe('/opt/app-2/pub.tcq')
    expect(toStoredPath('C:\\pub.tcq', 'E:\\app', win32)).toBe('C:\\pub.tcq')
  })

  it('treats a name that merely starts with dots as inside the root', () => {
    expect(toStoredPath('/opt/app/..pub.tcq', '/opt/app', posix)).toBe('..pub.tcq')
  })

  it("leaves the other platform's absolute paths alone", () => {
    expect(resolveStoredPath('C:\\q\\pub.tcq', '/opt/app', posix)).toBe('C:\\q\\pub.tcq')
  })

  it('finds the file name in either separator style', () => {
    expect(storedFileName('C:\\q\\pub.tcq')).toBe('pub.tcq')
    expect(storedFileName('quizzes/pub.tcq')).toBe('pub.tcq')
  })
})

describe('addRecent', () => {
  it('moves a reopened quiz to the top with its new details', () => {
    const list = [entry('a.tcq'), entry('b.tcq', 'Old title')]
    expect(addRecent(list, entry('b.tcq', 'New title'), false)).toEqual([
      entry('b.tcq', 'New title'),
      entry('a.tcq')
    ])
  })

  it('matches paths by case only where the file system does', () => {
    const list = [entry('Pub.tcq')]
    expect(addRecent(list, entry('pub.tcq'), true)).toHaveLength(1)
    expect(addRecent(list, entry('pub.tcq'), false)).toHaveLength(2)
  })

  it('drops the oldest past the cap', () => {
    let list: RecentEntry[] = []
    for (let i = 0; i <= MAX_RECENT; i++) list = addRecent(list, entry(`${i}.tcq`), false)
    expect(list).toHaveLength(MAX_RECENT)
    expect(list[0].path).toBe(`${MAX_RECENT}.tcq`)
    expect(list.some((e) => e.path === '0.tcq')).toBe(false)
  })
})

describe('parseHistory', () => {
  it('reads back what was written', () => {
    const list = [entry('a.tcq'), entry('/b.tcq')]
    expect(parseHistory(serializeHistory(list))).toEqual(list)
  })

  it.each(['', '{', 'null', '[]', '{"version":1}', '{"version":2,"recentQuizzes":[]}'])(
    'treats %j as an empty list',
    (raw) => expect(parseHistory(raw)).toEqual([])
  )

  it('skips broken entries and fills in missing details', () => {
    const raw = JSON.stringify({
      version: 1,
      recentQuizzes: [null, 'x', { name: 'No path' }, { path: 'a.tcq', questionCount: 'many' }]
    })
    expect(parseHistory(raw)).toEqual([
      { path: 'a.tcq', name: '', author: '', categoryCount: 0, questionCount: 0 }
    ])
  })
})
