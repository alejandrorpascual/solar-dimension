import { describe, expect, test } from 'vitest'
import { panelsAt, panelSlider } from './panel-slider'

describe('the panel slider', () => {
  test('counts panels one by one on a roof', () => {
    expect(panelSlider(10, 25)).toEqual({ max: 25, position: 10 })
  })

  test('an arrow key always moves to the next count that wires: 11 does not at 48 V', () => {
    expect([panelsAt(11, 10, 25, 48), panelsAt(11, 12, 25, 48)]).toEqual([12, 10])
  })

  test('runs by ratio on a farm, end to end', () => {
    expect(panelSlider(622_590, 622_590)).toEqual({ max: 1000, position: 1000 })
    expect([panelsAt(1000, 10, 622_590, 48), panelsAt(0, 10, 622_590, 48)]).toEqual([622_590, 0])
  })

  test('one key press on a farm still moves the count, both ways', () => {
    const { position } = panelSlider(10, 622_590)
    expect([panelsAt(position + 1, 10, 622_590, 48), panelsAt(position - 1, 10, 622_590, 48)]).toEqual([12, 8])
  })
})
