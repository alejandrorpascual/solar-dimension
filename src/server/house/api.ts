import { createServerFn } from '@tanstack/react-start'
import { HOUSE_LIMITS, HouseStateSchema, type HouseReply } from '../../lib/house/turn'
import { QUOTE_LIMITS, sniffMime } from '../../lib/quote-limits'
import { loadCatalog } from '../catalog'
import { AccountClaim, requireQuoteUser } from '../session'
import { takeHouseTurn } from './limits'
import { houseModel, type HouseAsk } from './model'

const PDF = 'application/pdf'

const textOf = (d: FormData, key: string, max: number): string => {
  const value = d.get(key)
  if (value === null) return ''
  if (typeof value !== 'string' || value.length > max) throw new Error(`Invalid ${key}`)
  return value
}

/** The photo's bytes and real type, or null when it is not a picture the model can read. */
async function readPhoto(file: File): Promise<HouseAsk['photo']> {
  if (file.size > QUOTE_LIMITS.maxBytes) return null
  const bytes = new Uint8Array(await file.arrayBuffer())
  const mime = sniffMime(bytes)
  return mime && mime !== PDF ? { bytes, mime } : null
}

/**
 * One message to the house. Only from an account that may start quote reads, as both spend the owner's model budget.
 * Nothing of the message is stored: not its words, its picture or its table, only that a message was sent today.
 */
export const askHouse = createServerFn({ method: 'POST' })
  .validator((d: unknown) => {
    if (!(d instanceof FormData)) throw new Error('Expected FormData')
    const photo = d.get('photo')
    if (photo !== null && !(photo instanceof File)) throw new Error('Expected a file')
    return {
      account: AccountClaim.parse(d.get('account') ?? undefined), photo,
      text: textOf(d, 'text', HOUSE_LIMITS.textMax).trim(), table: textOf(d, 'table', HOUSE_LIMITS.tableMax),
      state: HouseStateSchema.parse(JSON.parse(String(d.get('state')))),
    }
  })
  .handler(async ({ data }): Promise<HouseReply> => {
    const access = await requireQuoteUser(data.account)
    if (!access.ok) return { ok: false, reason: 'unverified' }
    const photo = data.photo && await readPhoto(data.photo)
    if ((data.photo && !photo) || (!data.text && !data.table && !photo)) return { ok: false, reason: 'file' }
    const refusal = await takeHouseTurn(access.userId)
    if (refusal === 'daily_limit') console.warn('[house] the daily message budget is spent; a message was refused', { userId: access.userId })
    if (refusal) return { ok: false, reason: refusal }
    try {
      return { ok: true, turn: await houseModel().hear({ text: data.text, table: data.table || null, photo, state: data.state }, await loadCatalog()) }
    } catch (error) {
      console.error('[house] reading a message failed', { userId: access.userId, error })
      return { ok: false, reason: 'busy' }
    }
  })
