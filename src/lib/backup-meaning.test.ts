import { expect, test } from 'vitest'
import { getDictionary } from '../i18n'
import { backupMeaning } from './backup-meaning'

const line = (hours: number) => getDictionary('en').ui[backupMeaning(hours)]

test('each window is told by the part of a day it lasts, up to and including its last hour', () => {
  expect(line(1)).toBe('A short cut, the kind that ends before the evening.')
  expect(line(4)).toBe('A short cut, the kind that ends before the evening.')
  expect(line(5)).toBe('An evening, or a working day at the office.')
  expect(line(10)).toBe('A night, from dusk until morning.')
  expect(line(24)).toBe('A full day and night.')
  expect(line(48)).toBe('Two days without the grid.')
  expect(line(72)).toBe('Up to three days, for long outages.')
})
