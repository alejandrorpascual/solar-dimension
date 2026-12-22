import { describe, expect, test } from 'vitest'
import { fmtSpaceNumber, fromM2, parseQuantity, parseUnitPrice, shownUnit, toM2 } from './space'

describe('space units', () => {
  test('1,000 acres is 4,046,856 m² and reads back as 1,000', () => {
    expect(Math.round(toM2(1000, 'acre'))).toBe(4_046_856)
    expect(fmtSpaceNumber(toM2(1000, 'acre'), 'acre', 'en')).toBe('1,000')
  })

  test('500 ft² survives the trip through square metres', () => {
    expect(fromM2(toM2(500, 'ft2'), 'ft2')).toBeCloseTo(500, 6)
  })

  test('a small part of a farm reads in square metres', () => {
    expect([shownUnit(65, 'acre'), shownUnit(11_797.5, 'acre')]).toEqual(['m2', 'acre'])
    expect(fmtSpaceNumber(11_797.5, 'acre', 'en')).toBe('2.92')
  })
})

test('a roof typed in hectares or acres never reads as nothing', () => {
  expect([fmtSpaceNumber(40, 'ha', 'en'), fmtSpaceNumber(5, 'acre', 'en')]).toEqual(['0.004', '0.0012'])
})

test('a price per watt with three decimals is not thousands', () => {
  expect(['1.125', '1,125', '0.8', '2', 'x'].map(parseUnitPrice)).toEqual([1.125, 1.125, 0.8, 2, null])
})

describe('parseQuantity', () => {
  test('reads grouped numbers, decimals in both conventions and a fraction under one', () => {
    expect(['1,000', '80.5', '80,5', '0.125', '0,95', ' 12 '].map(parseQuantity)).toEqual([1000, 80.5, 80.5, 0.125, 0.95, 12])
  })

  test('refuses what is not a number', () => {
    expect(['', 'abc', '-5', '1e6'].map(parseQuantity)).toEqual([null, null, null, null])
  })
})
