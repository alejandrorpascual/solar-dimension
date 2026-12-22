import { and, eq, sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { houseUsage } from '../../db/schema'
import { alertTurn, dailyTurns } from '../../lib/house/budget'
import { HOUSE_LIMITS, type HouseRefusal } from '../../lib/house/turn'
import { utcDay } from '../../lib/quote-budget'
import { alertNearBudget } from './alert'

type LimitRefusal = Extract<HouseRefusal, 'your_limit' | 'too_fast' | 'daily_limit'>

/**
 * Takes one of the account's messages for today and for this minute, then one of the day's across every account, in one
 * statement; null when all were left. An account under a day old gets fewer, so a batch of new ones cannot spend
 * everybody's day. Each upsert locks its row and re-checks the counts on it, so parallel messages cannot pass a limit
 * (see takeDailyRead in server/quotes/limits.ts). A refused message is not counted against the account.
 */
export async function takeHouseTurn(userId: string, env: Record<string, string | undefined> = process.env): Promise<LimitRefusal | null> {
  const day = utcDay(new Date())
  const limit = dailyTurns(env.HOUSE_DAILY_TURNS)
  const isNewMinute = sql`(house_usage.minute_start is null or house_usage.minute_start <= now() - interval '1 minute')`
  const { rows } = await db.execute(sql`
    with account as (
      select id, case when created_at > (now() at time zone 'utc') - interval '1 day'
        then ${HOUSE_LIMITS.perFirstDay}::integer else ${HOUSE_LIMITS.perDay}::integer end as per_day
      from "user" where id = ${userId}
    ), mine as (
      insert into house_usage (user_id, day, turns, minute_start, minute_turns) select id, ${day}::date, 1, now(), 1 from account
      on conflict (user_id, day) do update set
        turns = house_usage.turns + 1,
        minute_start = case when ${isNewMinute} then now() else house_usage.minute_start end,
        minute_turns = case when ${isNewMinute} then 1 else house_usage.minute_turns + 1 end
      where house_usage.turns < (select per_day from account)
        and (${isNewMinute} or house_usage.minute_turns < ${HOUSE_LIMITS.perMinute}::integer)
      returning 1
    ), everyone as (
      insert into house_daily_usage (day, turns) select ${day}::date, 1 where exists (select 1 from mine) and ${limit}::integer > 0
      on conflict (day) do update set turns = house_daily_usage.turns + 1 where house_daily_usage.turns < ${limit}::integer
      returning turns
    )
    select exists (select 1 from mine) as mine, (select per_day from account) as per_day, (select turns from everyone) as turns`)
  const row = rows[0] as { mine: boolean; per_day: number | null; turns: number | null } | undefined
  if (row?.mine !== true) return (await turnsToday(userId, day)) >= (row?.per_day ?? 0) ? 'your_limit' : 'too_fast'
  if (row.turns === null) return 'daily_limit'
  if (row.turns === alertTurn(limit)) alertNearBudget({ day, turns: row.turns, limit })
  return null
}

/** Read after the refusal, not with it: the statement that refused still sees the count from before the messages it waited for. */
async function turnsToday(userId: string, day: string): Promise<number> {
  const [row] = await db.select({ turns: houseUsage.turns }).from(houseUsage).where(and(eq(houseUsage.userId, userId), eq(houseUsage.day, day)))
  return row?.turns ?? 0
}
