import type { InverterLayout } from '../../lib/kit-scene'
import { at, Bar, Box, Copy, Dot, Face, Line, onGround, Shadow, times, TONE, type Art } from './iso'

const W = 130
const D = 65
const H = 167
const LEGS = 37
const GAP = 17
const CABLES = 'M0 -3v10q0 16 15 16t15 -16V-3M48 -3v10q0 16 15 16t15 -16v-10'

function Unit() {
  return (
    <>
      {times(2, (i) => {
        const x = 12 + i * 93
        return (
          <>
            <Box from={[x - 5, 7, 0]} size={[20, 65, 5]} front={TONE.dark} side={TONE.ink} top={TONE.edge} />
            <Box from={[x, 47, 5]} size={[10, 14, LEGS + 26]} front={TONE.dark} side={TONE.ink} top={TONE.shade} />
          </>
        )
      })}
      <Face on="front" from={at(23, 21, LEGS)}><Line d={CABLES} width={6} /><Line d={CABLES} stroke={TONE.edge} width={1.5} /></Face>
      <Box from={[0, 0, LEGS]} size={[W, D, H]} top={TONE.bright} width={2.1} />
      <Face on="top" from={at(0, 0, H + LEGS)}><Line d="M1 13H129" stroke={TONE.edge} width={1.3} />{times(11, (i) => <Bar x={17 + i * 9} y={31} w={4} h={18} r={2} fill={TONE.dark} />)}</Face>
      <Face on="side" from={at(W, 0, H + LEGS)}>
        {times(16, (i) => <Bar x={26} y={(i < 8 ? 16 : 53) + i * 6} w={26} h={3} r={1} fill={TONE.ink} />)}
        <Line d="M13 1V166" stroke={TONE.dark} width={1.4} /><Line d="M16 2V165" stroke={TONE.face} width={1.3} />
      </Face>
      <Face on="front" from={at(0, 0, H + LEGS)}>
        <Bar x={0} y={0} w={W} h={H} fill={TONE.bright} stroke={TONE.ink} width={2} />
        <Bar x={1} y={1} w={W - 2} h={13} fill={TONE.face} />
        <Line d="M4 117H126" stroke={TONE.edge} width={1.4} />
        <Bar x={22} y={34} w={86} h={54} r={8} fill={TONE.shade} /><Bar x={20} y={31} w={86} h={54} r={8} fill={TONE.ink} />
        <Bar x={30} y={41} w={65} h={23} r={3} fill={TONE.dark} stroke={TONE.edge} />
        <Line d="M36 53h7q6 -16 16 0t17 0h12" stroke={TONE.light} width={2} />
        {times(3, (i) => <Dot x={54 + i * 10} y={74} r={2.3} fill={i === 0 ? TONE.light : TONE.edge} />)}
        {times(13, (i) => <Bar x={23 + i * 6.7} y={131} w={3.7} h={19} r={1.85} fill={TONE.dark} />)}
        {times(4, (i) => <Dot x={9 + (i % 2) * 112} y={i < 2 ? 10 : 156} r={1.9} fill={TONE.edge} />)}
      </Face>
    </>
  )
}

/** A bigger inverter is a bigger box; a set of them stands side by side, each a little smaller. */
export function inverterArt({ unitKw, shown }: InverterLayout, id: string): Art {
  const span = shown * (W + GAP) - GAP
  return {
    w: onGround.width(span, D), h: H + LEGS + onGround.rise(span, D), bottom: onGround.front(span), anchor: at((span + D) / 2, 0, LEGS + 3),
    zoom: (shown > 1 ? 0.54 : 0.79) + 0.078 * unitKw,
    ground: <Shadow w={span} d={D} reach={1.25} />,
    body: <><defs><g id={id}><Unit /></g></defs>{times(shown, (i) => <Copy id={id} to={at(i * (W + GAP), 0)} />)}</>,
  }
}
