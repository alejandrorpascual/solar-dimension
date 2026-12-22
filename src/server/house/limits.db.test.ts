// Runs only with `npm run test:db`, on the test database (see server/quotes/limits.db.test.ts).
import { randomUUID } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { user } from '../../db/auth-schema'
import { db } from '../../db/client'
import { houseUsage } from '../../db/schema'
import { HOUSE_LIMITS } from '../../lib/house/turn'
import { utcDay } from '../../lib/quote-budget'
import { takeHouseTurn } from './limits'

/** Each message is a round trip to a database far away. */
const SLOW_MS = 30_000
const userId = `test-db-${randomUUID()}`
// Every run on this database shares today's total: a budget no run can spend.
const OPEN = { HOUSE_DAILY_TURNS: '1000000' }
const used = async () => (await db.select().from(houseUsage).where(eq(houseUsage.userId, userId))).map((r) => r.turns)

beforeAll(async () => { await db.insert(user).values({ id: userId, name: 'test-db', email: `${userId}@test-db.invalid` }) })
afterAll(async () => { await db.delete(user).where(eq(user.id, userId)) })

it('counts each message, and refuses all when the assistant is paused', async () => {
  expect(await takeHouseTurn(userId, OPEN)).toBeNull()
  expect(await used()).toEqual([1])
  expect(await takeHouseTurn(userId, { HOUSE_DAILY_TURNS: '0' })).toBe('daily_limit')
}, SLOW_MS)

it('admits exactly what is left of an account\'s day, even for messages sent at once', async () => {
  await db.update(houseUsage).set({ day: utcDay(new Date()), turns: HOUSE_LIMITS.perDay - 2 }).where(eq(houseUsage.userId, userId))
  const answers = await Promise.all(Array.from({ length: 6 }, () => takeHouseTurn(userId, OPEN)))
  expect(answers.filter((a) => a === null)).toHaveLength(2)
  expect(answers.filter((a) => a === 'your_limit')).toHaveLength(4)
  expect(await used()).toEqual([HOUSE_LIMITS.perDay])
}, SLOW_MS)
