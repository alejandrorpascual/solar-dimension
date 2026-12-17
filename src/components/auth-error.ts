import type { UiKey } from '../i18n'

/** What Better Auth's client gives back for a call that failed; both are missing when the answer had no body to read. */
export interface AuthFailure { status?: number; code?: string }

export type AuthErrorKey = Extract<UiKey, 'authFailed' | 'authExists' | 'authTooMany' | 'authUnavailable'>

const TOO_MANY_REQUESTS = 429
const isAnswer = (status: number): boolean => status >= 400 && status < 500

/**
 * Which message a failed sign-in or sign-up gets. The email and the password are blamed only when the server read them
 * and turned them down; a server that failed, or never answered, says to try again.
 */
export function authErrorKey({ status = 0, code = '' }: AuthFailure): AuthErrorKey {
  if (code.startsWith('USER_ALREADY_EXISTS')) return 'authExists'
  if (status === TOO_MANY_REQUESTS) return 'authTooMany'
  return isAnswer(status) ? 'authFailed' : 'authUnavailable'
}
