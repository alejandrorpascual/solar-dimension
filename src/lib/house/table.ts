import { HOUSE_LIMITS } from './turn'

/** Rows kept in a summary, the heaviest first. */
const MOST_ROWS = 40
const HOUR_MS = 3_600_000
const HOURS_PER_DAY = 24
/** kWh in one of each energy unit Home Assistant exports. */
const KWH: Record<string, number> = { Wh: 0.001, kWh: 1, MWh: 1000, GWh: 1_000_000 }

interface Row { line: string; weight: number }
const round = (n: number) => Math.round(n * 100) / 100
const cellsOf = (line: string) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''))
/** NaN for an empty cell, which Number() would read as 0. */
const num = (cell: string | undefined) => (cell ? Number(cell) : NaN)

const heaviest = (rows: Row[]): string => [...rows].sort((a, b) => b.weight - a.weight).slice(0, MOST_ROWS).map((r) => r.line).join('\n')

/** History export (`entity_id,state,last_changed`): each reading holds until the next one, so averages are weighted by time. */
function summarizeHistory(lines: readonly string[]): string {
  const byEntity = new Map<string, { at: number; value: number }[]>()
  let end = 0
  for (const line of lines) {
    const [entity = '', state, changed = ''] = cellsOf(line)
    const point = { at: Date.parse(changed), value: num(state) }
    if (!entity || !Number.isFinite(point.at) || !Number.isFinite(point.value)) continue
    // Appended in place: a month of one sensor is tens of thousands of rows, and a new array for each would stall the page.
    const points = byEntity.get(entity)
    if (points) points.push(point)
    else byEntity.set(entity, [point])
    end = Math.max(end, point.at)
  }
  const rows = [...byEntity].flatMap(([entity, unsorted]): Row[] => {
    const points = [...unsorted].sort((a, b) => a.at - b.at)
    const span = end - points[0]!.at
    if (span <= 0) return []
    const area = points.reduce((sum, p, i) => sum + p.value * ((points[i + 1]?.at ?? end) - p.at), 0)
    const average = round(area / span)
    const highest = points.reduce((most, p) => Math.max(most, p.value), -Infinity)
    return [{ line: `${entity}: average ${average}, highest ${round(highest)}, over ${round(span / HOUR_MS / HOURS_PER_DAY)} days`, weight: average }]
  })
  return heaviest(rows)
}

/** Energy export (`entity_id,type,unit,<start of each period>…`): the energy used, added up, and the days it covers. */
function summarizeEnergy(header: readonly string[], lines: readonly string[]): string {
  const starts = header.slice(3).map((h) => Date.parse(h)).filter(Number.isFinite)
  const step = starts.slice(1).reduce((least, at, i) => Math.min(least, at - starts[i]!), Infinity)
  const days = starts.length > 1 ? (starts[starts.length - 1]! - starts[0]! + step) / HOUR_MS / HOURS_PER_DAY : null
  const rows = lines.flatMap((line): Row[] => {
    const [entity = '', type = '', unit = '', ...values] = cellsOf(line)
    const factor = KWH[unit]
    if (!entity || factor === undefined) return []
    const kwh = round(values.map(num).filter(Number.isFinite).reduce((a, b) => a + b, 0) * factor)
    return [{ line: `${entity} (${type}): ${kwh} kWh${days === null ? '' : ` over ${round(days)} days`}`, weight: kwh }]
  })
  return heaviest(rows)
}

/**
 * A usage table as the model reads it. Home Assistant's two exports run to thousands of rows, so the app does their
 * arithmetic and sends one line per device; any other table goes as it is. Null when it is empty or too long to send.
 */
export function readTable(text: string): string | null {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim())
  const header = cellsOf(lines[0] ?? '')
  const isEntity = header[0] === 'entity_id'
  const summary = isEntity && header[1] === 'state' && header[2] === 'last_changed' ? summarizeHistory(lines.slice(1))
    : isEntity && header[1] === 'type' && header[2] === 'unit' ? summarizeEnergy(header, lines.slice(1))
      : lines.join('\n')
  return summary !== '' && summary.length <= HOUSE_LIMITS.tableMax ? summary : null
}
