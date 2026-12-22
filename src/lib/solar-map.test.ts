import { describe, expect, test } from 'vitest'
import { cellsPath, freePath, isSpeck, landGrid, MAP, MAP_LEVELS, mapView, onMap, panelsPath, scaleBar, slotBox, solarSite } from './solar-map'

const ACRE = 4046.8564224
const home = { place: 'roof', panels: 10, wiredFit: 25, roofM2: 80 } as const
const farm = { place: 'land', panels: 1_815, wiredFit: 622_590, roofM2: 1000 * ACRE } as const
const count = (path: string) => path.split('M').length - 1

describe('a roof', () => {
  const site = solarSite(home)
  test('draws the panels and every free place', () => {
    expect([site.isPlan, count(panelsPath(site, 10)), count(freePath(site, 10))]).toEqual([true, 10, 15])
  })
  test('is one wide plan, two rows of 13', () => {
    expect([site.cols, slotBox(site, 13).x]).toEqual([13, slotBox(site, 0).x])
  })
})

describe('a farm', () => {
  const site = solarSite(farm)
  test('keeps its true area, and the array its true size on it', () => {
    expect(site.land.w * site.land.h).toBeCloseTo(1000 * ACRE, 0)
    // 1,815 panels at 6.5 m² are 11,797.5 m²; the last row may not be full.
    expect(site.array.w * site.array.h).toBeGreaterThanOrEqual(11_797)
    expect(site.array.w * site.array.h).toBeLessThan(11_797 * 1.02)
  })
  test('shows no free places, and cells only up close', () => {
    expect([freePath(site, 1_815), cellsPath(site, 1_815, 'whole'), cellsPath(site, 1_815, 'close') === '']).toEqual(['', '', false])
  })
  test('marks 1,000 acres in squares of 10', () => {
    expect(landGrid(site, ACRE).square).toBe(10)
  })
  test('ten panels are a speck on it, 1,815 are not', () => {
    const few = solarSite({ ...farm, panels: 10 })
    expect([isSpeck(few, mapView(few, 'whole')), isSpeck(site, mapView(site, 'whole'))]).toEqual([true, false])
  })
  test('half a million panels draw as a few hundred strips', () => {
    expect(count(panelsPath(solarSite({ ...farm, panels: 622_590 }), 622_590))).toBeLessThanOrEqual(400)
  })
})

test('all the space and all the panels stay inside the map at their zoom', () => {
  for (const s of [home, farm, { ...farm, panels: 622_590 }, { ...home, place: 'land', wiredFit: 12 } as const]) {
    const site = solarSite(s)
    for (const [level, box] of [['whole', site.land], ['panels', site.array]] as const) {
      const v = mapView(site, level)
      const [a, b] = [onMap(v, box.x, box.y), onMap(v, box.x + box.w, box.y + box.h)]
      for (const share of [a.x, a.y, b.x, b.y]) expect(share).toBeGreaterThanOrEqual(0)
      for (const share of [a.x, a.y, b.x, b.y]) expect(share).toBeLessThanOrEqual(1)
    }
  }
})

test('the scale bar is a round length that fits at every zoom', () => {
  const site = solarSite(farm)
  for (const level of MAP_LEVELS) {
    const { metres, share } = scaleBar(mapView(site, level))
    expect(String(metres)).toMatch(/^[125]0*$/)
    expect(share * MAP.W).toBeLessThanOrEqual(170)
  }
})
