import type { PanelLayout } from '../../lib/kit-scene'
import { at, Bar, Box, Copy, Dot, Line, onGround, Poly, Shadow, Slope, times, TONE, type Art } from './iso'

/** A 550 W panel is 1.13 by 2.28 m. */
const W = 100
const H = (100 * 2.28) / 1.13
const GAP = 3
const FRAME = 3
const [CELLS_X, CELLS_Y] = [6, 12]
const COS = 0.925
const SIN = Math.sqrt(1 - COS * COS)
/** Height of the array's front edge off the ground. */
const CLEARANCE = 52
const FOOT = { front: TONE.shade, side: TONE.edge, top: TONE.face }

function Panel() {
  const cellX = (i: number) => FRAME + ((i + 1) * (W - 2 * FRAME)) / CELLS_X
  const cellY = (i: number) => FRAME + ((i + 1) * (H - 2 * FRAME)) / CELLS_Y
  return (
    <>
      <Bar x={0} y={0} w={W} h={H} r={1} fill={TONE.bright} stroke={TONE.ink} width={1.6} />
      <Bar x={FRAME} y={FRAME} w={W - 2 * FRAME} h={H - 2 * FRAME} fill={TONE.panel} />
      {times(CELLS_X - 1, (i) => <Line d={`M${cellX(i)} ${FRAME}V${H - FRAME}`} stroke={TONE.cell} />)}
      {times(CELLS_Y - 1, (i) => <Line d={`M${FRAME} ${cellY(i)}H${W - FRAME}`} stroke={i === CELLS_Y / 2 - 1 ? TONE.edge : TONE.cell} width={1.5} />)}
      {times((CELLS_X - 1) * (CELLS_Y - 1), (i) => <Dot x={cellX(i % (CELLS_X - 1))} y={cellY(Math.floor(i / (CELLS_X - 1)))} r={1.05} fill={TONE.pale} />)}
    </>
  )
}

/** One tilted rack, held up at its ends and in between. */
export function panelArt({ cols, rows, shown }: PanelLayout, id: string): Art {
  const across = cols * (W + GAP) - GAP
  const down = rows * (H + GAP) - GAP
  const depth = down * COS
  const top = CLEARANCE + down * SIN
  /** A point of the panels' plane, `v` down it and `u` along it. */
  const on = (u: number, v: number, lift = 0) => at(v * COS, u, top - v * SIN + lift)
  const legs = Math.max(2, Math.ceil(cols / 2))
  return {
    w: onGround.width(depth, across), h: top + onGround.rise(depth, across), bottom: onGround.front(depth), zoom: 1.17,
    anchor: on(Math.max(0, (across - depth) / 2), Math.min(down, (across + depth) / 2 / COS), -3),
    ground: <Shadow w={depth} d={across} reach={1.65} />,
    body: (
      <>
        <defs><g id={id}><Panel /></g></defs>
        {times(legs, (i) => {
          const y = 16 + ((across - 32) * i) / (legs - 1)
          const [back, front] = [depth * 0.09, depth * 0.9]
          const [tall, short] = [top - down * 0.09 * SIN, top - down * 0.9 * SIN]
          const brace = `M${at(back + 4, y, 7).join(' ')}L${at(front + 4, y, short - 9).join(' ')}`
          return (
            <>
              <Box from={[back - 9, y - 6, 0]} size={[22, 15, 6]} {...FOOT} /><Box from={[front - 9, y - 6, 0]} size={[22, 15, 6]} {...FOOT} />
              <Box from={[back, y, 6]} size={[6, 6, tall - 8]} {...FOOT} /><Box from={[front, y, 6]} size={[6, 6, short - 8]} {...FOOT} />
              <Line d={brace} stroke={TONE.dark} width={5} /><Line d={brace} stroke={TONE.pale} width={2} />
            </>
          )
        })}
        <Poly points={[on(0, 0), on(0, down), on(0, down, -8), on(0, 0, -8)]} fill={TONE.shade} width={2} />
        <Poly points={[on(0, down), on(across, down), on(across, down, -8), on(0, down, -8)]} fill={TONE.edge} width={2} />
        <Slope from={on(0, 0)} cos={COS} sin={SIN}>{times(shown, (i) => <Copy id={id} to={[(i % cols) * (W + GAP), Math.floor(i / cols) * (H + GAP)]} />)}</Slope>
      </>
    ),
  }
}
