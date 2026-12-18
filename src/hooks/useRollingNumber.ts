import { useEffect, useRef, useState } from 'react'

/** How long a figure takes to roll to its new value: --dur-roll in tokens.css. */
const ROLL_MS = 320
const easeOut = (t: number): number => 1 - (1 - t) ** 3

/** `target`, reached by counting from the value shown before. A reader who asked for less motion gets it at once. */
export function useRollingNumber(target: number): number {
  const [shown, setShown] = useState(target)
  const shownRef = useRef(target)
  useEffect(() => {
    const from = shownRef.current
    if (from === target) return
    const show = (n: number) => {
      shownRef.current = n
      setShown(n)
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return show(target)
    let start: number | null = null
    let frame = requestAnimationFrame(function roll(now) {
      start ??= now
      const progress = Math.min(1, (now - start) / ROLL_MS)
      show(progress === 1 ? target : from + (target - from) * easeOut(progress))
      if (progress < 1) frame = requestAnimationFrame(roll)
    })
    return () => cancelAnimationFrame(frame)
  }, [target])
  return shown
}
