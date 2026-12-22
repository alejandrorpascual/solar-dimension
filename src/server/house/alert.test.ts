import { waitUntil } from '@vercel/functions'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { alertNearBudget } from './alert'

vi.mock('@vercel/functions', () => ({ waitUntil: vi.fn() }))

const SPEND = { day: '2026-12-22', turns: 400, limit: 500 }
const ENV = { RESEND_API_KEY: 'key', ADMIN_EMAILS: 'Owner@example.com, two@example.com' }
const send = vi.fn<typeof fetch>()
const settled = () => Promise.all(vi.mocked(waitUntil).mock.calls.map(([p]) => p))
let logged: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  send.mockResolvedValue(new Response('{}'))
  vi.stubGlobal('fetch', send)
  logged = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); send.mockReset(); vi.mocked(waitUntil).mockReset() })

test('emails every admin how much of the day is spent, and logs it', async () => {
  alertNearBudget(SPEND, ENV)
  await settled()
  expect(send).toHaveBeenCalledTimes(1)
  const body = JSON.parse(String(send.mock.calls[0]![1]!.body))
  expect(body).toMatchObject({ to: ['owner@example.com', 'two@example.com'], subject: 'House assistant: 400 of 500 messages used today' })
  expect(logged).toHaveBeenCalledTimes(1)
})
test('with no email key, or no admin, it is only logged', async () => {
  alertNearBudget(SPEND, { ADMIN_EMAILS: 'owner@example.com' })
  alertNearBudget(SPEND, { RESEND_API_KEY: 'key' })
  await settled()
  expect(send).not.toHaveBeenCalled()
  expect(logged).toHaveBeenCalledTimes(2)
})
test('an email that cannot be sent is logged and breaks nothing', async () => {
  send.mockResolvedValue(new Response('no', { status: 403 }))
  alertNearBudget(SPEND, ENV)
  await expect(settled()).resolves.toBeDefined()
  expect(logged).toHaveBeenLastCalledWith('[house] the budget alert email failed', { error: new Error('Resend answered 403') })
})
