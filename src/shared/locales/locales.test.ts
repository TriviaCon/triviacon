import { describe, it, expect } from 'vitest'
import i18next from 'i18next'
import { resources } from './index'

type Tree = { [key: string]: string | Tree }

const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/

function flatten(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out[path] = value
    else Object.assign(out, flatten(value, path))
  }
  return out
}

const locales = Object.fromEntries(
  Object.entries(resources).map(([lang, { translation }]) => [lang, flatten(translation as Tree)])
)
const others = Object.keys(locales).filter((lang) => lang !== 'en')

/** Keys with plural suffixes folded together: a/b_one + a/b_other -> a/b. */
function baseKeys(flat: Record<string, string>): string[] {
  return [...new Set(Object.keys(flat).map((k) => k.replace(PLURAL_SUFFIX, '')))].sort()
}

function placeholders(flat: Record<string, string>, base: string): string[] {
  const found = new Set<string>()
  for (const [key, value] of Object.entries(flat)) {
    if (key.replace(PLURAL_SUFFIX, '') !== base) continue
    for (const m of value.matchAll(/\{\{\s*(\w+)\s*\}\}/g)) found.add(m[1])
  }
  return [...found].sort()
}

describe('locales', () => {
  it.each(others)('%s has the same keys as English', (lang) => {
    expect(baseKeys(locales[lang])).toEqual(baseKeys(locales.en))
  })

  it.each(Object.keys(locales))('%s has every plural form its language uses', (lang) => {
    const needed = new Intl.PluralRules(lang).resolvedOptions().pluralCategories
    const flat = locales[lang]
    const pluralBases = new Set(
      Object.keys(flat)
        .filter((k) => PLURAL_SUFFIX.test(k))
        .map((k) => k.replace(PLURAL_SUFFIX, ''))
    )
    for (const base of pluralBases) {
      for (const category of needed) {
        expect(flat, `${lang}: ${base}_${category}`).toHaveProperty([`${base}_${category}`])
      }
    }
  })

  // A translation that drops or renames {{count}} or {{name}} shows the raw
  // placeholder, or nothing, on screen.
  it.each(others)('%s uses the same placeholders as English', (lang) => {
    for (const base of baseKeys(locales.en)) {
      expect(placeholders(locales[lang], base), `${lang}: ${base}`).toEqual(
        placeholders(locales.en, base)
      )
    }
  })

  it('picks the Polish plural form by count', async () => {
    const i18n = i18next.createInstance()
    await i18n.init({ resources, lng: 'pl', interpolation: { escapeValue: false } })
    const count = (n: number) => i18n.t('builder.questionCount', { count: n })
    expect(count(1)).toBe('1 pytanie')
    expect(count(2)).toBe('2 pytania')
    expect(count(5)).toBe('5 pytań')
    expect(count(12)).toBe('12 pytań')
    expect(count(22)).toBe('22 pytania')
    expect(count(25)).toBe('25 pytań')
  })

  it('picks the English plural form by count', async () => {
    const i18n = i18next.createInstance()
    await i18n.init({ resources, lng: 'en', interpolation: { escapeValue: false } })
    expect(i18n.t('builder.questionCount', { count: 1 })).toBe('1 question')
    expect(i18n.t('builder.questionCount', { count: 3 })).toBe('3 questions')
  })
})
