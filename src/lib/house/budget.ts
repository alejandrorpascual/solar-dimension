const DEFAULT_DAILY_TURNS = 500
const WHOLE_NUMBER = /^(0|[1-9]\d{0,8})$/

/** HOUSE_DAILY_TURNS: messages the assistant reads per UTC day across every account. 0 turns it off; unset or not a whole number is the default. */
export function dailyTurns(raw: string | undefined): number {
  const text = (raw ?? '').trim()
  return WHOLE_NUMBER.test(text) ? Number(text) : DEFAULT_DAILY_TURNS
}

const ALERT_SHARE = 0.8

/** The message of the day that warns the owner. The count goes up by one at a time, so exactly one message lands on it. */
export const alertTurn = (limit: number): number => Math.ceil(limit * ALERT_SHARE)
