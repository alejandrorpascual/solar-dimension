import { getTableColumns } from 'drizzle-orm'
import { expect, test } from 'vitest'
import { appliances, houseDailyUsage, houseUsage, projects, quotes, quoteSettings, quoteUsage } from './schema'

test('projects table has the columns the store needs', () => {
  const cols = Object.keys(getTableColumns(projects)).sort()
  expect(cols).toEqual(['batteryUnit', 'chemistry', 'createdAt', 'custom', 'dutyOverrides', 'electrical', 'fieldStamps', 'hours', 'id', 'name', 'qty', 'requester', 'solar', 'updatedAt', 'userId', 'volts'])
})

test('project settings columns default to empty objects so an old client can never null them', () => {
  const { dutyOverrides, electrical } = getTableColumns(projects)
  expect(dutyOverrides.notNull).toBe(true)
  expect(dutyOverrides.default).toEqual({})
  expect(electrical.notNull).toBe(true)
  expect(electrical.default).toEqual({})
})

test('appliances carry an optional load kind, surge class and burst figures', () => {
  const cols = getTableColumns(appliances)
  for (const name of ['kind', 'surgeClass', 'burstSeconds', 'cyclesPerHour'] as const) expect(cols[name].notNull).toBe(false)
})

test('appliance sources default to none, so every row written before them reads as having no sources', () => {
  const { sources } = getTableColumns(appliances)
  expect(sources.notNull).toBe(true)
  expect(sources.default).toEqual({})
})

test('quotes table has the columns processing and the verdict need', () => {
  expect(Object.keys(getTableColumns(quotes)).sort()).toEqual([
    'attempts', 'blobPathname', 'claimedAt', 'createdAt', 'error', 'extraction', 'fileHash', 'fileName', 'id', 'mime', 'modelUsed',
    'overrides', 'pages', 'processedAt', 'projectId', 'retries', 'seenAt', 'sizeBytes', 'status', 'totalOverride', 'usage', 'userId', 'vendorLabel',
  ])
})

test('a quote starts with no retries used', () => {
  const { retries } = getTableColumns(quotes)
  expect(retries.notNull).toBe(true)
  expect(retries.default).toBe(0)
})

test('quote_settings holds the must-haves per project', () => {
  expect(Object.keys(getTableColumns(quoteSettings)).sort()).toEqual(['musts', 'projectId', 'updatedAt', 'userId'])
})

test('quote_usage counts every upload per user and UTC month, and is never decremented', () => {
  expect(Object.keys(getTableColumns(quoteUsage)).sort()).toEqual(['month', 'uploads', 'userId'])
})

test('the house assistant keeps counts only, never what was said', () => {
  expect(Object.keys(getTableColumns(houseUsage)).sort()).toEqual(['day', 'minuteStart', 'minuteTurns', 'turns', 'userId'])
  expect(Object.keys(getTableColumns(houseDailyUsage)).sort()).toEqual(['day', 'turns'])
})
