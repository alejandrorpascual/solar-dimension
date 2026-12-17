import { useId } from 'react'
import { tr, type Dictionary } from '../i18n'
import type { Part } from '../lib/kit-parts'
import { keepUnits } from './keep-units'

function PartRow({ part: pt }: { part: Part }) {
  return (
    <tr className="part" role="row">
      <th scope="row" role="rowheader" className="part__name">{pt.name}</th>
      <td role="cell" className="part__body">
        <div className="part__spec">{keepUnits(pt.spec)}</div>
        <div className="part__note">{keepUnits(pt.note)}</div>
      </td>
      <td role="cell" className="part__qty"><span aria-hidden="true">× </span>{pt.qty}</td>
    </tr>
  )
}

/**
 * What to buy, the battery side first and then the solar side. A real table, so every specification shares a column;
 * kit.css lays its rows out as cards and restacks them on phones. The explicit roles look redundant but are not:
 * Safari drops table semantics once CSS changes a table's `display`.
 */
export function PartsList({ parts, t }: { parts: readonly Part[]; t: Dictionary }) {
  const titleId = useId()
  const solar = parts.filter((p) => p.group === 'solar')
  const groups = [
    { title: t.ui.batterySide, note: t.ui.batterySideNote, parts: parts.filter((p) => p.group !== 'solar') },
    ...(solar.length > 0 ? [{ title: t.ui.solarSide, note: t.ui.solarSideNote, parts: solar }] : []),
  ]
  return (
    <section className="parts" aria-labelledby={titleId}>
      <div className="list__head">
        <h2 id={titleId} className="list__title">{t.ui.incParts}</h2>
        <span className="list__sum">{tr(t, parts.length === 1 ? 'partsCountOne' : 'partsCountMany', { count: parts.length })}</span>
      </div>
      <table className="parts__table" role="table" aria-labelledby={titleId}>
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader" className="lab">{t.ui.part}</th>
            <th scope="col" role="columnheader" className="lab">{t.ui.specification}</th>
            <th scope="col" role="columnheader" className="lab parts__col-qty">{t.ui.qtyShort}</th>
          </tr>
        </thead>
        {groups.map((g) => (
          <tbody key={g.title} role="rowgroup">
            <tr role="row" className="parts__group">
              <th scope="rowgroup" role="rowheader" colSpan={3} aria-colspan={3}><span className="parts__group-title">{g.title}</span> <span className="hint">{g.note}</span></th>
            </tr>
            {g.parts.map((pt) => <PartRow key={pt.id} part={pt} />)}
          </tbody>
        ))}
      </table>
    </section>
  )
}
