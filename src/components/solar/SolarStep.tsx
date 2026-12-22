import { useLocale } from '../../hooks/useLocale'
import type { Dictionary } from '../../i18n'
import type { Project, Store } from '../../lib/schema'
import { hasPanels, type SizingResult } from '../../lib/sizing'
import { setSolarIn, withSolarPanels } from '../../lib/store'
import { Fold } from '../Fold'
import { keepUnits } from '../keep-units'
import { OptionCard } from '../OptionCard'
import { SolarFigures } from './SolarFigures'
import { SolarMap } from './SolarMap'
import { SpaceControls } from './SpaceControls'

interface Props { store: Store; commit: (s: Store) => void; project: Project; result: SizingResult }

const SOLAR_WARNINGS = ['stringTooShort', 'solarBeyondKit', 'roofLimited'] as const

/** What the space or the size of the array keeps the kit from; at most one of them holds. */
function SolarNote({ result: r, t }: { result: SizingResult; t: Dictionary }) {
  const warning = r.warnings.find((w) => SOLAR_WARNINGS.some((code) => code === w.code))
  if (warning) return <p className="warn" role="note">{keepUnits(t.warnings[warning.code](warning.params))}</p>
  return r.solar?.panels === 0 && !r.empty ? <p className="hint">{t.ui.noPanelsYet}</p> : null
}

/** Step 3: panels or not, and if so how many, drawn to scale on the space there is. */
export function SolarStep({ store, commit, project, result }: Props) {
  const { t } = useLocale()
  const hasSolar = project.solar !== null
  const id = project.id
  return (
    <>
      <div className="opt-grid solar__choice" role="group" aria-label={t.ui.step3}>
        <OptionCard title={t.ui.solarNo} hint={t.ui.solarNoHelp} isOn={!hasSolar} onPick={() => commit(setSolarIn(store, id, false))} />
        <OptionCard title={t.ui.solarYes} hint={t.ui.solarYesHelp} isOn={hasSolar} onPick={() => commit(setSolarIn(store, id, true))} />
      </div>
      {!hasSolar && <p className="tile-card solar__skipped">{t.ui.solarSkipped}</p>}
      {hasSolar && result.solar && project.solar && (
        <div className="solar__cols">
          <SpaceControls store={store} commit={commit} projectId={id} choice={project.solar} solar={result.solar} />
          <div className="solar__view">
            <SolarMap solar={result.solar} unit={project.solar.unit} onPanels={(n) => commit(withSolarPanels(store, id, n))} />
            <SolarNote result={result} t={t} />
            {hasPanels(result) && <SolarFigures solar={result.solar} className="sfig--card" />}
            <Fold className="fold--plain" title={t.ui.howCounted}><p className="hint">{t.ui.solarAssumptions}{!result.solar.isBeyondKit && ` ${t.ui.solarPartsAdded}`}</p></Fold>
          </div>
        </div>
      )}
    </>
  )
}
