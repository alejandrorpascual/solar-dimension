import { useState, type CSSProperties } from 'react'
import { useLocale } from '../../hooks/useLocale'
import { panelCount, tr } from '../../i18n'
import { fmtDecimal, fmtInt } from '../../i18n/format'
import { nextWirable, SOLAR, type SolarPick } from '../../lib/solar'
import { boxPath, cellsPath, freePath, isSpeck, landGrid, MAP, MAP_LEVELS, mapView, onMap, panelsPath, scaleBar, slotBox, solarSite, type MapLevel, type Site, type View } from '../../lib/solar-map'
import { SPACE_UNITS, type SpaceUnit } from '../../lib/space'
import { keepUnits } from '../keep-units'
import { spaceText, squareText } from './space-text'

interface Props { solar: SolarPick; unit: SpaceUnit; onPanels: (n: number) => void }

/** Past this many places a tap is a guess and Tab a chore; the count's own field and slider set it instead. */
const MOST_TAPPABLE = 60

const pct = (share: number) => `${(share * 100).toFixed(2)}%`
const placeAt = (v: View, x: number, y: number): CSSProperties => {
  const at = onMap(v, x, y)
  return { left: pct(at.x), top: pct(at.y) }
}

/** The drawing, in metres. Every line keeps its width at any zoom. */
function Drawing({ solar: s, site, view, level, unit }: Props & { site: Site; view: View; level: MapLevel }) {
  const { land, array, pitch } = site
  return (
    <svg className="map__svg" viewBox={`0 0 ${MAP.W} ${MAP.H}`} aria-hidden="true">
      <g className="map__world" style={{ transform: `translate(${view.dx}px, ${view.dy}px) scale(${view.scale})` }}>
        <path className="map__land" d={boxPath(land)} />
        {!site.isPlan && level === 'whole' && <path className="map__grid" d={landGrid(site, SPACE_UNITS[unit]).path} />}
        {pitch && level === 'panels' && <path className="map__pitch" d={`${boxPath(pitch)}M${pitch.x + pitch.w / 2} ${pitch.y}v${pitch.h}`} />}
        <path className="map__free" d={freePath(site, s.panels)} />
        <path className="map__panels" d={panelsPath(site, s.panels)} />
        <path className="map__cells" d={cellsPath(site, s.panels, level)} />
        {!site.isPlan && s.panels > 0 && level === 'whole' && isSpeck(site, view) && (
          <circle className="map__ring" cx={array.x + array.w / 2} cy={array.y + array.h / 2} r={12 / view.scale} />
        )}
      </g>
    </svg>
  )
}

/** A button over each place on a plan: a tap fills up to it, or empties from it. */
function Places({ solar: s, site, view, onPanels }: Props & { site: Site; view: View }) {
  const { t } = useLocale()
  return (
    <div className="map__places" role="group" aria-label={s.place === 'roof' ? t.ui.plannerRoof : t.ui.plannerLand}>
      {Array.from({ length: site.slots }, (_, i) => {
        const { x, y, w, h } = slotBox(site, i)
        const isOn = i < s.panels
        // Only counts that wire are on offer: the label names the one this place gives.
        const count = isOn ? nextWirable(i + 1, -1, s.volts) : nextWirable(i, 1, s.volts)
        return (
          <button key={i} type="button" className="tile" aria-pressed={isOn} aria-label={count === 0 ? t.ui.setNoPanels : tr(t, 'setPanels', { panels: panelCount(t, count) })}
            style={{ ...placeAt(view, x, y), width: pct((w * view.scale) / MAP.W), height: pct((h * view.scale) / MAP.H) }} onClick={() => onPanels(count)} />
        )
      })}
    </div>
  )
}

/** What the drawing shows, in words on it: the space, the array and, up close, one panel. */
function Tags({ solar: s, site, view, level, unit }: Props & { site: Site; view: View; level: MapLevel }) {
  const { t } = useLocale()
  const { array, land, pitch } = site
  const panels = panelCount(t, s.panels)
  const space = spaceText(t, s.roofM2, unit)
  const used = spaceText(t, s.roofUsedM2, unit)
  const tag = (x: number, y: number, side: 'above' | 'below', text: string, isDark = false) => (
    <span key={text} className={`map__tag map__tag--${side}${isDark ? ' map__tag--dark' : ''}`} style={placeAt(view, x, y)}>{keepUnits(text)}</span>
  )
  if (site.isPlan) return tag(land.x, land.y, 'above', tr(t, s.place === 'roof' ? 'mapRoof' : 'mapLand', { space, used }))
  const metres = (n: number) => fmtInt(n, t.locale)
  if (level === 'whole') {
    return (
      <>
        {tag(land.x, land.y, 'above', tr(t, 'mapGrid', { space, square: squareText(t, landGrid(site, SPACE_UNITS[unit]).square, unit) }))}
        {s.panels > 0 && tag(array.x, array.y + array.h, 'below', tr(t, 'mapArray', { panels, space: used }), true)}
      </>
    )
  }
  if (level === 'panels') {
    return (
      <>
        {tag(array.x, array.y, 'above', tr(t, 'mapSize', { panels, w: metres(array.w), h: metres(array.h) }), true)}
        {pitch && tag(pitch.x, pitch.y + pitch.h, 'below', t.ui.mapPitch)}
      </>
    )
  }
  return (
    <>
      {tag(array.x, array.y, 'above', tr(t, 'mapPanel', { size: SOLAR.PANEL_SIZE, w: `${SOLAR.PANEL_W} W` }), true)}
      {s.place === 'land' && tag(array.x, array.y + 2.6, 'below', tr(t, 'mapRows', { m: fmtDecimal(site.rowM, 1, t.locale) }))}
    </>
  )
}

/** The space and its panels, drawn to scale: a roof as places to tap, a big site as a map to zoom into. */
export function SolarMap(props: Props) {
  const { solar: s, unit } = props
  const { t, locale } = useLocale()
  const [zoom, setZoom] = useState<MapLevel>('whole')
  const site = solarSite(s)
  const hasZoom = !site.isPlan && s.panels > 0
  const level = hasZoom ? zoom : 'whole'
  const view = mapView(site, level)
  const bar = scaleBar(view)
  const levelNames: Record<MapLevel, string> = { whole: t.ui.zoomWhole, panels: t.ui.zoomPanels, close: t.ui.zoomClose }
  return (
    <figure className="map">
      <figcaption className="visually-hidden">{tr(t, 'mapLabel', { panels: panelCount(t, s.panels), space: spaceText(t, s.roofM2, unit) })}</figcaption>
      <div className="map__stage">
        <Drawing {...props} site={site} view={view} level={level} />
        {site.isPlan && site.slots > 0 && site.slots <= MOST_TAPPABLE && <Places {...props} site={site} view={view} />}
        <Tags {...props} site={site} view={view} level={level} />
        <div className="map__scale" aria-hidden="true" style={{ width: pct(bar.share) }}><span className="figure">{`${fmtInt(bar.metres, locale)} m`}</span></div>
      </div>
      {hasZoom && (
        <div className="map__zoom" role="group" aria-label={t.ui.mapZoom}>
          {MAP_LEVELS.map((id) => <button key={id} type="button" className={`chip chip--sm${id === level ? ' chip--on' : ''}`} aria-pressed={id === level} onClick={() => setZoom(id)}>{levelNames[id]}</button>)}
        </div>
      )}
    </figure>
  )
}
