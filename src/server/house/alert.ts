import { waitUntil } from '@vercel/functions'
import { parseEmailList } from '../../lib/email-list'

type Env = Record<string, string | undefined>

const RESEND_URL = 'https://api.resend.com/emails'
/** Resend's shared sender: needs no domain, but only reaches the address the Resend account was opened with. */
const DEFAULT_FROM = 'Solar Dimension <onboarding@resend.dev>'
const SEND_TIMEOUT_MS = 10_000

export interface DaySpend { day: string; turns: number; limit: number }

async function emailAdmins({ day, turns, limit }: DaySpend, env: Env): Promise<void> {
  const to = [...parseEmailList(env.ADMIN_EMAILS)]
  if (!env.RESEND_API_KEY || to.length === 0) return
  const response = await fetch(RESEND_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': `house-budget-${day}-${limit}` },
    body: JSON.stringify({
      from: env.ALERT_FROM || DEFAULT_FROM, to,
      subject: `House assistant: ${turns} of ${limit} messages used today`,
      text: `The house assistant has used ${turns} of its ${limit} messages for ${day} (UTC). At ${limit} it stops until the next UTC day.\n\nIf this looks like abuse, set HOUSE_DAILY_TURNS=0 and redeploy to pause it. If it is real use, raise the number instead.`,
    }),
  })
  if (!response.ok) throw new Error(`Resend answered ${response.status}`)
}

/** Tells the owner the day's budget is nearly spent. Always logged; emailed when RESEND_API_KEY is set. Never fails or delays the message. */
export function alertNearBudget(spend: DaySpend, env: Env = process.env): void {
  console.error('[house] most of the daily message budget is spent', spend)
  waitUntil(emailAdmins(spend, env).catch((error: unknown) => console.error('[house] the budget alert email failed', { error })))
}
