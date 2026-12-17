import { describe, expect, test } from 'vitest'
import { rowsOf, type GridEntry } from './appliance-groups'
import { CATALOG_SNAPSHOT } from './catalog-snapshot'

const ids = (entries: readonly GridEntry[]) => entries.map((e) => (e.kind === 'item' ? e.item.id : `#${e.acType}`))
const airConditioners = CATALOG_SNAPSHOT.filter((a) => a.cat === 'Air conditioning')

describe('rowsOf', () => {
  test('the air conditioning room holds the inverter then the conventional group, each smallest first', () => {
    expect(ids(rowsOf(airConditioners, false))).toEqual([
      '#inverter', 'ac1i', 'ac15i', 'ac2i', 'ac3i', 'ac4i', 'ac5i',
      '#conventional', 'ac1c', 'ac15c', 'ac2c', 'ac3c', 'ac4c', 'ac5c',
    ])
  })

  test('a group with no matching items gets no header', () => {
    const onlyInverter = airConditioners.filter((a) => a.acType === 'inverter')
    expect(ids(rowsOf(onlyInverter, false))).not.toContain('#conventional')
  })

  test('a flat list has no groups, so air conditioners keep their full names among the rest', () => {
    const hits = CATALOG_SNAPSHOT.filter((a) => a.id.startsWith('ac2') || a.cat === 'Kitchen')
    const rows = rowsOf(hits, true)
    expect(rows).toHaveLength(hits.length)
    expect(rows.every((r) => r.kind === 'item' && !r.isGrouped)).toBe(true)
  })

  test('no items means no rows', () => {
    expect(rowsOf([], false)).toEqual([])
  })
})
