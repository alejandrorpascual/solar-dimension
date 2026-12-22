import { sql } from 'drizzle-orm'
import { db } from '../../db/client'
import { dailyTurns } from '../../lib/house/budget'
import { HOUSE_LIMITS, type HouseRefusal } from '../../lib/house/turn'
import { utcDay } from '../../lib/quote-budget'

/**
 * Takes one of the account's messages for today, then one of the day's across every account, in one statement; null
 * when both were left. Each upsert locks its row and re-checks the count on it, so parallel messages cannot pass a
 * limit (see takeDailyRead in server/quotes/limits.ts).
 */
export async function takeHouseTurn(userId: string, env: Record<string, string | undefined> = process.env): Promise<Extract<HouseRefusal, 'your_limit' | 'daily_limit'> | null> {
  const day = utcDay(new Date())
  const limit = dailyTurns(env.HOUSE_DAILY_TURNS)
  const { rows } = await db.execute(sql`
    with mine as (
      insert into house_usage (user_id, day, turns) values (${userId}, ${day}::date, 1)
      on conflict (user_id, day) do update set turns = house_usage.turns + 1 where house_usage.turns < ${HOUSE_LIMITS.perDay}::integer
      returning 1
    ), everyone as (
      insert into house_daily_usage (day, turns) select ${day}::date, 1 where exists (select 1 from mine) and ${limit}::integer > 0
      on conflict (day) do update set turns = house_daily_usage.turns + 1 where house_daily_usage.turns < ${limit}::integer
      returning 1
    )
    select exists (select 1 from mine) as mine, exists (select 1 from everyone) as everyone`)
  const row = rows[0] as { mine?: boolean; everyone?: boolean } | undefined
  if (row?.mine !== true) return 'your_limit'
  return row.everyone === true ? null : 'daily_limit'
}
