import type { Voltage } from './catalog'
import { nextWirable } from './solar'

/** Past this many panels the slider runs by ratio, so ten panels and half a million both have room on it. */
const LINEAR_MAX = 200
const RATIO_STEPS = 1000

export interface PanelSlider { max: number; position: number }

export function panelSlider(panels: number, most: number): PanelSlider {
  if (most <= LINEAR_MAX) return { max: Math.max(1, most), position: Math.min(panels, most) }
  return { max: RATIO_STEPS, position: panels <= 1 ? 0 : Math.round((RATIO_STEPS * Math.log(panels)) / Math.log(most)) }
}

/** The count a move to `position` asks for: always past the one it left, so an arrow key never sticks between counts that wire. */
export function panelsAt(position: number, panels: number, most: number, volts: Voltage): number {
  const from = panelSlider(panels, most).position
  if (position === from) return panels
  if (position <= 0) return 0
  const asked = most <= LINEAR_MAX ? position : Math.round(most ** (position / RATIO_STEPS))
  return position > from
    ? Math.min(most, nextWirable(Math.max(asked, panels + 1) - 1, 1, volts) || most)
    : nextWirable(Math.min(asked, panels - 1) + 1, -1, volts)
}
