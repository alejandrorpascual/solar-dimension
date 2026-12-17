import { useLocale } from '../hooks/useLocale'

export const signed = (n: number, fmt: (abs: number) => string): string => (n === 0 ? '' : `${n > 0 ? '+' : '−'}${fmt(Math.abs(n))}`)

/** How far a figure moved since the quick edit began; a screen reader hears what the bare "+1.2 h" is. */
export function Delta({ text }: { text: string }) {
  const { t } = useLocale()
  if (!text) return null
  return (
    <>
      <span className="delta">{text}</span>
      <span className="visually-hidden"> {t.ui.deltaSuffix}</span>
    </>
  )
}
