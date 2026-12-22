const DEFAULT_DAILY_TURNS = 500
const WHOLE_NUMBER = /^(0|[1-9]\d{0,8})$/

/** HOUSE_DAILY_TURNS: messages the assistant reads per UTC day across every account. 0 turns it off; unset or not a whole number is the default. */
export function dailyTurns(raw: string | undefined): number {
  const text = (raw ?? '').trim()
  return WHOLE_NUMBER.test(text) ? Number(text) : DEFAULT_DAILY_TURNS
}
