import { useLocale } from '../../hooks/useLocale'
import type { Project, Store } from '../../lib/schema'
import type { SizingResult } from '../../lib/sizing'
import { setSolarIn, withSolarPanels, withSolarRoof, withSolarSun } from '../../lib/store'
import { OptionCard } from '../OptionCard'
import { ClearDayCard } from './ClearDayCard'
import { RoofPlanner } from './RoofPlanner'

interface Props { store: Store; commit: (s: Store) => void; project: Project; result: SizingResult }

/** Step 3: panels or not, and if so how many, laid out on the roof. */
export function SolarStep({ store, commit, project, result }: Props) {
  const { t } = useLocale()
  const hasSolar = project.solar !== null
  const id = project.id
  return (
    <div className="solar">
      <div className="opt-grid solar__choice" role="group" aria-label={t.ui.step3}>
        <OptionCard title={t.ui.solarNo} hint={t.ui.solarNoHelp} isOn={!hasSolar} onPick={() => commit(setSolarIn(store, id, false))} />
        <OptionCard title={t.ui.solarYes} hint={t.ui.solarYesHelp} isOn={hasSolar} onPick={() => commit(setSolarIn(store, id, true))} />
      </div>
      {!hasSolar && <p className="tile-card solar__skipped">{t.ui.solarSkipped}</p>}
      {hasSolar && result.solar && project.solar && (
        <div className="solar__cols">
          <RoofPlanner
            solar={result.solar}
            onRoof={(m2) => commit(withSolarRoof(store, id, m2))}
            onPanels={(n) => commit(withSolarPanels(store, id, n))}
            onSun={(h) => commit(withSolarSun(store, id, h))}
          />
          <ClearDayCard result={result} />
        </div>
      )}
    </div>
  )
}
