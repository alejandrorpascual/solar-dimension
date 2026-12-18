import type { CatalogItem, CompressorType } from './catalog'

export type GridEntry =
  | { kind: 'item'; item: CatalogItem; isGrouped: boolean }
  | { kind: 'acHeader'; acType: CompressorType }

const AC_ORDER: readonly CompressorType[] = ['inverter', 'conventional']

const plain = (item: CatalogItem): GridEntry => ({ kind: 'item', item, isGrouped: false })

function acGroup(ac: readonly CatalogItem[], acType: CompressorType): GridEntry[] {
  const inGroup = ac.filter((i) => i.acType === acType).sort((a, b) => (a.tons ?? 0) - (b.tons ?? 0))
  if (inGroup.length === 0) return []
  return [{ kind: 'acHeader', acType }, ...inGroup.map((item): GridEntry => ({ kind: 'item', item, isGrouped: true }))]
}

/**
 * A room's rows in catalog order, with air conditioners last and split into an inverter and a conventional group.
 * `isFlat` is for lists that mix rooms (a search, the open list): no groups, so every row keeps its full name.
 */
export function rowsOf(items: readonly CatalogItem[], isFlat: boolean): GridEntry[] {
  if (isFlat) return items.map(plain)
  const ac = items.filter((i) => i.acType)
  return [...items.filter((i) => !i.acType).map(plain), ...AC_ORDER.flatMap((t) => acGroup(ac, t))]
}
