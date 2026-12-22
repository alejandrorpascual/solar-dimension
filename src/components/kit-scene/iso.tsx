import type { ReactNode } from 'react'

/** The drawing's tones, by what they are for. Light comes from the front left. */
export const TONE = {
  ink: 'var(--ink)', dark: 'var(--muted)', edge: 'var(--field-line)', green: 'var(--link)', light: 'var(--lime)',
  bright: 'var(--ground)', face: 'var(--surface)', soft: 'var(--fill)', pale: 'var(--fill-press)', shade: 'var(--fill-deep)',
  panel: 'var(--panel)', cell: 'var(--panel-line)',
} as const

/** One ground step to the right and down the page: x runs to the front, y to the back, z up. */
const AX = 0.92
const AY = 0.39
export type Point = readonly [number, number]
export const at = (x: number, y: number, z = 0): Point => [AX * (x + y), AY * (x - y) - z]
export const onGround = { width: (w: number, d: number) => AX * (w + d), rise: (w: number, d: number) => AY * (w + d), front: (w: number) => AY * w }

/** Something drawn in its own units. `bottom` is how far its lowest corner is below the origin; `anchor` is where its leader starts. */
export interface Art { w: number; h: number; bottom: number; anchor: Point; zoom: number; ground: ReactNode; body: ReactNode }

export const times = (n: number, draw: (i: number) => ReactNode): ReactNode[] => Array.from({ length: n }, (_, i) => <g key={i}>{draw(i)}</g>)

interface Stroke { stroke?: string; width?: number; fill?: string }
export const Line = ({ d, stroke = TONE.ink, width = 1.65, fill = 'none' }: Stroke & { d: string }) => <path d={d} stroke={stroke} strokeWidth={width} fill={fill} />
export const Poly = ({ points, ...stroke }: Stroke & { points: readonly Point[] }) => <Line d={`M${points.map((p) => p.join(' ')).join('L')}Z`} {...stroke} />
export const Bar = ({ x, y, w, h, r = 0, fill, stroke = 'none', width = 1.4 }: Stroke & { x: number; y: number; w: number; h: number; r?: number }) =>
  <rect x={x} y={y} width={w} height={h} rx={r} fill={fill} stroke={stroke} strokeWidth={width} />
export const Dot = ({ x, y, r, fill, stroke = 'none', width = 1 }: Stroke & { x: number; y: number; r: number }) => <circle cx={x} cy={y} r={r} fill={fill} stroke={stroke} strokeWidth={width} />

/** A flat drawing laid on one side of a solid, from that side's top left corner. */
const FACES = { front: `${AX} ${AY} 0 1`, side: `${AX} ${-AY} 0 1`, top: `${AX} ${AY} ${AX} ${-AY}` } as const
export const Face = ({ on, from, children }: { on: keyof typeof FACES; from: Point; children: ReactNode }) => <g transform={`matrix(${FACES[on]} ${from.join(' ')})`}>{children}</g>
/** A flat drawing on a surface that leans down towards the reader, `cos` and `sin` of its tilt. */
export const Slope = ({ from, cos, sin, children }: { from: Point; cos: number; sin: number; children: ReactNode }) =>
  <g transform={`matrix(${AX} ${-AY} ${AX * cos} ${AY * cos + sin} ${from.join(' ')})`}>{children}</g>

interface BoxProps { from: readonly [number, number, number]; size: readonly [number, number, number]; front?: string; side?: string; top?: string; stroke?: string; width?: number }
export function Box({ from: [x, y, z], size: [w, d, h], front = TONE.bright, side = TONE.shade, top = TONE.face, stroke = TONE.ink, width = 1.7 }: BoxProps) {
  const [X, Y, Z] = [x + w, y + d, z + h]
  return (
    <>
      <Poly points={[at(x, y, z), at(X, y, z), at(X, y, Z), at(x, y, Z)]} fill={front} stroke={stroke} width={width} />
      <Poly points={[at(X, y, z), at(X, Y, z), at(X, Y, Z), at(X, y, Z)]} fill={side} stroke={stroke} width={width} />
      <Poly points={[at(x, y, Z), at(X, y, Z), at(X, Y, Z), at(x, Y, Z)]} fill={top} stroke={stroke} width={width} />
    </>
  )
}

export const Shadow = ({ w, d, reach = 1 }: { w: number; d: number; reach?: number }) => (
  <>
    <Poly points={[at(-6, -3), at(w + 6, -3), at(w + 30 * reach, d + 30 * reach), at(12 * reach, d + 30 * reach)]} fill={TONE.soft} stroke="none" />
    <Poly points={[at(-3, 0), at(w + 6, -2), at(w + 9, d + 5), at(-3, d + 4)]} fill={TONE.pale} stroke="none" />
  </>
)

export const Copy = ({ id, to = [0, 0] }: { id: string; to?: Point }) => <use href={`#${id}`} x={to[0]} y={to[1]} />
