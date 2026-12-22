import type { BankLayout, BatteryForm } from '../../lib/kit-scene'
import { at, Bar, Box, Copy, Dot, Face, Line, onGround, Shadow, times, TONE, type Art } from './iso'

type Size = readonly [w: number, d: number, h: number]
const SIZE: Record<BatteryForm, Size> = { cabinet: [145, 74, 181], module: [182, 99, 94], block: [111, 59, 73], smallBlock: [76, 64, 75] }
/** A 48 V rack module is slimmer than a 24 V one. */
const SLIM_MODULE: Size = [182, 99, 60]
const BASE_ZOOM: Record<BatteryForm, number> = { cabinet: 0.64, module: 0.72, block: 0.76, smallBlock: 0.76 }
/** Room between one shelf and the next, over the battery. */
const HEADROOM: Record<BatteryForm, number> = { cabinet: 20, module: 19, block: 30, smallBlock: 30 }

function Post({ x, y, z, r, h, fill }: { x: number; y: number; z: number; r: number; h: number; fill: string }) {
  const [u, v] = at(x, y, z)
  const cap = (up: number, tone: string) => <ellipse cx={u} cy={v - up} rx={r} ry={r / 2} fill={tone} stroke={TONE.ink} strokeWidth={1.35} />
  return <>{cap(0, TONE.ink)}<Bar x={u - r} y={v - h} w={2 * r} h={h} fill={fill} stroke={TONE.ink} width={1.2} />{cap(h, TONE.bright)}</>
}

/** A label and ribs on a lead-acid block; a charge gauge and a carrying handle on a lithium one. */
function Block({ size: [w, d, h], isAgm, caps }: { size: Size; isAgm: boolean; caps: number }) {
  return (
    <>
      <Box from={[2, 2, 0]} size={[w - 4, d - 4, h - 10]} front={isAgm ? TONE.edge : TONE.bright} side={isAgm ? TONE.dark : TONE.shade} />
      <Face on="front" from={at(2, 2, h - 11)}>
        {isAgm ? (
          <>
            {times(7, (i) => <Bar x={4 + (i * (w - 10)) / 7} y={1} w={3} h={h - 18} r={1} fill={TONE.shade} />)}
            <Bar x={13} y={13} w={w - 30} h={27} r={2} fill={TONE.face} stroke={TONE.ink} /><Bar x={18} y={18} w={w - 40} h={6} r={1} fill={TONE.dark} />
            <Line d={`M18 29h${w - 46}M18 33h${w - 52}`} stroke={TONE.edge} width={1.5} />
          </>
        ) : (
          <>
            <Bar x={11} y={12} w={31} h={13} r={3} fill={TONE.ink} />
            {times(4, (i) => <Bar x={15 + i * 6} y={15} w={4} h={7} r={1} fill={i === 3 ? TONE.edge : TONE.light} />)}
            <Line d={`M12 36H${w - 19}M12 42H${w - 19}M12 48H${w - 19}`} stroke={TONE.pale} width={2} />
          </>
        )}
      </Face>
      <Face on="side" from={at(w - 2, 2, h - 11)}>{times(4, (i) => <Bar x={9 + i * 11} y={4} w={4} h={h - 22} r={1} fill={isAgm ? TONE.ink : TONE.edge} />)}</Face>
      <Box from={[0, 0, h - 11]} size={[w, d, 11]} front={TONE.ink} side={TONE.dark} top={isAgm ? TONE.edge : TONE.shade} />
      {times(2, (i) => <Post x={10 + i * (w - 20)} y={12} z={h} r={6} h={7} fill={i === 0 ? TONE.green : TONE.dark} />)}
      {isAgm ? times(caps, (i) => <Post x={10 + ((w - 20) * (i + 0.5)) / caps} y={d * 0.61} z={h} r={5.7} h={4} fill={TONE.dark} />) : (
        <>
          {times(2, (i) => <Box from={[21 + i * (w - 48), 27, h]} size={[6, 7, 13]} front={TONE.dark} side={TONE.ink} top={TONE.edge} />)}
          <Box from={[21, 27, h + 13]} size={[w - 42, 7, 5]} front={TONE.dark} side={TONE.ink} top={TONE.edge} />
        </>
      )}
    </>
  )
}

const FEET = 5

/** A lithium case with its terminals and gauge on a dark plate: tall on the floor, or low in a rack. */
function Case({ size: [w, d, h], isTall }: { size: Size; isTall: boolean }) {
  const left = isTall ? 15 : 25
  const plate = isTall ? 20 : (h - 38) / 2
  return (
    <>
      {times(2, (i) => <Box from={[11 + i * (w - 32), 3, 0]} size={[10, d - 8, FEET]} front={TONE.dark} side={TONE.ink} top={TONE.edge} />)}
      <Box from={[0, 0, FEET]} size={[w, d, h]} top={TONE.bright} width={2} />
      <Face on="front" from={at(0, 0, h + FEET)}>
        <Bar x={left} y={plate} w={w - 2 * left} h={37} r={4} fill={TONE.ink} />
        {times(2, (i) => <Dot x={left + 16 + i * 24} y={plate + 18} r={8} fill={i === 0 ? TONE.green : TONE.dark} stroke={TONE.edge} />)}
        <Line d={`M${left + 12} ${plate + 18}h8M${left + 16} ${plate + 14}v8M${left + 36} ${plate + 18}h8`} stroke={TONE.face} width={1.9} />
        <Bar x={left + 55} y={plate + 9} w={31} h={19} r={3} fill={TONE.dark} />
        {times(4, (i) => <Bar x={left + 59 + i * 6} y={plate + 14} w={4} h={9} r={1} fill={i === 3 ? TONE.edge : TONE.light} />)}
        <Bar x={w - left - 22} y={plate + 11} w={12} h={15} r={2} fill={TONE.face} /><Bar x={w - left - 20} y={plate + 19} w={8} h={5} r={1} fill={TONE.edge} />
        {isTall ? (
          <><Line d={`M0 73H${w}`} stroke={TONE.edge} width={1.3} />{times(5, (i) => <Bar x={21} y={h - 50 + 6 * i} w={65} h={2.8} r={1.4} fill={TONE.edge} />)}</>
        ) : times(2, (i) => (
          <><Bar x={7 + i * (w - 24)} y={h / 2 - 17} w={10} h={34} r={3} fill={TONE.dark} stroke={TONE.ink} /><Bar x={10 + i * (w - 24)} y={h / 2 - 13} w={4} h={26} r={1} fill={TONE.shade} /></>
        ))}
        {times(4, (i) => <Dot x={8 + (i % 2) * (w - 16)} y={i < 2 ? 8 : h - 8} r={1.8} fill={TONE.edge} />)}
      </Face>
      <Face on="side" from={at(w, 0, h + FEET)}>
        <Line d={`M12 0V${h}`} stroke={TONE.dark} width={1.4} /><Line d={`M15 2V${h - 3}`} stroke={TONE.bright} width={1.1} />
        <Bar x={24} y={14} w={d - 36} h={15} r={3} fill={TONE.dark} stroke={TONE.ink} /><Bar x={27} y={21} w={d - 42} h={5} r={1} fill={TONE.edge} />
        {times(isTall ? 8 : 3, (i) => <Bar x={22} y={h - 12 - i * 5} w={d - 34} h={2.5} r={1.2} fill={TONE.dark} />)}
      </Face>
      <Face on="top" from={at(0, 0, h + FEET)}>
        <Line d={`M0 12H${w}`} stroke={TONE.edge} width={1.2} />{isTall && times(9, (i) => <Bar x={28 + i * 10} y={32} w={4} h={23} r={1.7} fill={TONE.edge} />)}
      </Face>
    </>
  )
}

/** The bank on the floor in one row, or on a rack with a shelf for each row. */
export function batteryArt({ form, isAgm, unitV, unitKwh, cols, rows, shown }: BankLayout, id: string): Art {
  const size = form === 'module' && unitV >= 48 ? SLIM_MODULE : SIZE[form]
  const [w, d, h] = size
  const isCase = form === 'cabinet' || form === 'module'
  const pitch = w + (form === 'cabinet' ? 11 : 9)
  const span = cols * pitch - (pitch - w)
  const rise = h + HEADROOM[form]
  const height = (rows - 1) * rise + h + (isCase ? FEET : 18)
  const isRacked = rows > 1
  const base = isRacked ? 8 : 0
  return {
    w: onGround.width(span, d), h: height + base + onGround.rise(span, d + 14), bottom: onGround.front(span) + 7, anchor: at((span + d) / 2, 0, base + 6),
    zoom: BASE_ZOOM[form] + 0.117 * Math.sqrt(unitKwh),
    ground: <Shadow w={span} d={d} />,
    body: (
      <>
        <defs><g id={id}>{isCase ? <Case size={size} isTall={form === 'cabinet'} /> : <Block size={size} isAgm={isAgm} caps={form === 'smallBlock' ? 3 : 6} />}</g></defs>
        {isRacked && times(2, (i) => <Box from={[-9 + i * (span + 12), d + 1, 0]} size={[6, 6, height - 8]} front={TONE.dark} side={TONE.ink} top={TONE.edge} />)}
        {times(rows, (row) => (
          <>
            {isRacked && <Box from={[-10, -6, row * rise]} size={[span + 20, d + 14, 7]} front={TONE.shade} side={TONE.edge} top={TONE.pale} />}
            {times(Math.min(cols, shown - row * cols), (col) => <Copy id={id} to={at(col * pitch, 0, row * rise + base)} />)}
          </>
        ))}
        {isRacked && times(2, (i) => <Box from={[-10 + i * (span + 14), -6, 0]} size={[6, 6, height - 10]} front={TONE.shade} side={TONE.dark} top={TONE.pale} />)}
      </>
    ),
  }
}
