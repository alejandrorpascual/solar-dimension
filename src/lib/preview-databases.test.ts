import { expect, test } from 'vitest'
import { obsoletePreviews, type DatabaseBranch } from './preview-databases'

const NOW = Date.parse('2026-12-22T12:00:00Z')
const branch = (name: string, part: Partial<DatabaseBranch> = {}): DatabaseBranch =>
  ({ id: `br-${name}`, name, default: false, protected: false, created_at: '2026-12-01T00:00:00Z', ...part })
const JUST_MADE = { created_at: '2026-12-22T11:00:00Z' }
const names = (branches: DatabaseBranch[], state: { open?: string[]; closed?: string } = {}) =>
  obsoletePreviews(branches, { open: [], now: NOW, ...state }).map((b) => b.name)

test('removes the database of the pull request that just closed, however new', () => {
  expect(names([branch('preview/feat/a', JUST_MADE), branch('preview/feat/b', JUST_MADE)], { closed: 'feat/a' })).toEqual(['preview/feat/a'])
})
test('sweeps up what an earlier run missed, and leaves a day to open a pull request', () => {
  expect(names([branch('preview/old'), branch('preview/new', JUST_MADE)])).toEqual(['preview/old'])
})
test('keeps the database of an open pull request, also when another from the same branch closed', () => {
  expect(names([branch('preview/feat/a')], { open: ['feat/a'], closed: 'feat/a' })).toEqual([])
})
test('keeps staging when the pull request that promotes it closes', () => {
  expect(names([branch('preview/staging'), branch('preview/main')], { closed: 'staging' })).toEqual([])
})
test('never touches a database that is not a preview, or that is the default or protected', () => {
  const others = [branch('main', { default: true }), branch('e2e'), branch('previews'), branch('preview/x', { default: true }), branch('preview/y', { protected: true })]
  expect(names(others, { closed: 'e2e' })).toEqual([])
})
test('keeps a database whose age cannot be read', () => {
  expect(names([branch('preview/odd', { created_at: 'unknown' })])).toEqual([])
})
