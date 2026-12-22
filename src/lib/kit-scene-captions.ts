import { tr, type Dictionary, type Locale } from '../i18n'
import { fmtInt, fmtKw, fmtKwh, fmtNumber } from '../i18n/format'
import { kitScene } from './kit-scene'
import type { SizingResult } from './sizing'
import { SOLAR } from './solar'

/** The words by one drawing: its total, what it is, then what it is made of. */
export interface Caption { total: string; name: string; details: string[]; badge: string | null }
export interface SceneCaptions { panels: Caption | null; battery: Caption; inverter: Caption }

/** Null exactly when there is no kit to draw. */
export function sceneCaptions(r: SizingResult, t: Dictionary, locale: Locale): SceneCaptions | null {
  const scene = kitScene(r)
  if (!scene || !r.battery) return null
  const { inverter, battery: b, solar } = r
  const badge = (isPart: boolean, count: number) => isPart ? tr(t, 'sceneInTotal', { count: fmtInt(count, locale) }) : null
  const isAgm = r.chemistry === 'agm'
  const ah = (n: number) => `${fmtInt(n, locale)} Ah`
  const inverterTotal = fmtKw(inverter.w, locale)
  const batteryName = b.count === 1
    ? t.ui[isAgm ? 'sceneAgmOne' : 'sceneLithiumOne']
    : tr(t, isAgm ? 'sceneAgmMany' : 'sceneLithiumMany', { count: fmtInt(b.count, locale) })
  return {
    panels: scene.panels && solar && {
      total: fmtKw(solar.arrayW, locale),
      name: solar.panels === 1 ? t.ui.scenePanelOne : t.parts.solarPanels,
      details: solar.panels === 1 ? [] : [`${fmtInt(solar.panels, locale)} × ${fmtKw(SOLAR.PANEL_W, locale)}`],
      badge: badge(scene.panels.isPart, solar.panels),
    },
    battery: {
      total: fmtKwh(b.bankWh, locale),
      name: batteryName,
      details: [
        `${r.volts} V · ${ah(b.bankAh)}`,
        ...(b.count === 1 ? [] : [tr(t, 'sceneEach', { unit: `${fmtNumber(b.unitWh / 1000, locale)} kWh · ${b.unitV} V · ${ah(b.unitAh)}` })]),
      ],
      badge: badge(scene.bank.isPart, b.count),
    },
    inverter: {
      total: inverterTotal,
      name: inverter.count === 1 ? t.parts.inverter : t.ui.sceneInverterMany,
      details: inverter.count === 1 ? [] : [`${inverter.count} × ${fmtKw(inverter.unitW, locale)}`],
      badge: badge(scene.inverter.isPart, inverter.count),
    },
  }
}
