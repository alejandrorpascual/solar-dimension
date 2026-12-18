import { expect, test } from 'vitest'
import { authErrorKey } from './auth-error'

test('an email that already has an account is told to sign in, whichever of the two codes says so', () => {
  expect(authErrorKey({ status: 422, code: 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' })).toBe('authExists')
  expect(authErrorKey({ status: 422, code: 'USER_ALREADY_EXISTS' })).toBe('authExists')
})

test('the email and password are blamed only when the server turned them down', () => {
  expect(authErrorKey({ status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' })).toBe('authFailed')
  expect(authErrorKey({ status: 400, code: 'INVALID_EMAIL' })).toBe('authFailed')
})

test('too many tries says to wait, not that the password is wrong', () => {
  expect(authErrorKey({ status: 429 })).toBe('authTooMany')
})

test('a server that failed, or never answered, says to try again', () => {
  for (const failure of [{ status: 500 }, { status: 503, code: 'UNAVAILABLE' }, { status: 0 }, {}]) expect(authErrorKey(failure)).toBe('authUnavailable')
})
