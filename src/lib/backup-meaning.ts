import type { UiKey } from '../i18n'

/** What a backup window means in an owner's day, by the longest window each line still describes. */
const MEANINGS: readonly { upTo: number; key: UiKey }[] = [
  { upTo: 4, key: 'hoursShortCut' },
  { upTo: 8, key: 'hoursEvening' },
  { upTo: 12, key: 'hoursNight' },
  { upTo: 24, key: 'hoursDay' },
  { upTo: 48, key: 'hoursTwoDays' },
]

/** The line that says what `hours` without the grid is like. */
export function backupMeaning(hours: number): UiKey {
  return MEANINGS.find((m) => hours <= m.upTo)?.key ?? 'hoursThreeDays'
}
