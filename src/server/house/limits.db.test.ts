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

const today = { day: utcDay(new Date()), minuteStart: null, minuteTurns: 0 }
const setUsage = (turns: number, rest = {}) => db.update(houseUsage).set({ ...today, turns, ...rest }).where(eq(houseUsage.userId, userId))
const setAge = (days: number) => db.update(user).set({ createdAt: new Date(Date.now() - days * 86_400_000) }).where(eq(user.id, userId))
const sendAtOnce = (n: number) => Promise.all(Array.from({ length: n }, () => takeHouseTurn(userId, OPEN)))

beforeAll(async () => { await db.insert(user).values({ id: userId, name: 'test-db', email: `${userId}@test-db.invalid`, createdAt: new Date(Date.now() - 2 * 86_400_000) }) })
afterAll(async () => { await db.delete(user).where(eq(user.id, userId)) })

it('counts each message, and refuses all when the assistant is paused', async () => {
  expect(await takeHouseTurn(userId, OPEN)).toBeNull()
  expect(await used()).toEqual([1])
  expect(await takeHouseTurn(userId, { HOUSE_DAILY_TURNS: '0' })).toBe('daily_limit')
}, SLOW_MS)

it('admits exactly what is left of an account\'s day, even for messages sent at once', async () => {
  await setUsage(HOUSE_LIMITS.perDay - 2)
  const answers = await sendAtOnce(6)
  expect(answers.filter((a) => a === null)).toHaveLength(2)
  expect(answers.filter((a) => a === 'your_limit')).toHaveLength(4)
  expect(await used()).toEqual([HOUSE_LIMITS.perDay])
}, SLOW_MS)

it('admits six in a minute, even sent at once, and opens again when the minute is over', async () => {
  await setUsage(0)
  const answers = await sendAtOnce(9)
  expect(answers.filter((a) => a === null)).toHaveLength(6)
  expect(answers.filter((a) => a === 'too_fast')).toHaveLength(3)
  expect(await used()).toEqual([6])
  await setUsage(6, { minuteStart: new Date(Date.now() - 61_000), minuteTurns: 6 })
  expect(await takeHouseTurn(userId, OPEN)).toBeNull()
}, SLOW_MS)

it('gives an account under a day old fifteen messages, and the full day after that', async () => {
  await setAge(0.9)
  await setUsage(14)
  expect(await takeHouseTurn(userId, OPEN)).toBeNull()
  expect(await takeHouseTurn(userId, OPEN)).toBe('your_limit')
  await setAge(1.1)
  expect(await takeHouseTurn(userId, OPEN)).toBeNull()
}, SLOW_MS)
