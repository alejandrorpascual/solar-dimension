import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { AccountMenu } from '../components/AccountMenu'
import { ApplianceStep } from '../components/ApplianceStep'
import { BackupWindow } from '../components/BackupWindow'
import { DownloadPanel } from '../components/DownloadPanel'
import { HeaderBar } from '../components/HeaderBar'
import { HouseAssistant } from '../components/house/HouseAssistant'
import { KitRail } from '../components/KitRail'
import { KitStep } from '../components/KitStep'
import { LegalLinks } from '../components/LegalLinks'
import { ProjectButton } from '../components/ProjectButton'
import { RailSheet, type RailTab } from '../components/SideRail'
import { SolarStep } from '../components/solar/SolarStep'
import { StepActions, type StepActionsProps } from '../components/StepActions'
import { StepHead } from '../components/StepHead'
import { WizardFooter } from '../components/WizardFooter'
import { useCatalog } from '../hooks/useCatalog'
import { useConnectGoogle } from '../hooks/useConnectGoogle'
import { useLocale } from '../hooks/useLocale'
import { useProjectStore } from '../hooks/useProjectStore'
import { useQuickEdit } from '../hooks/useQuickEdit'
import { useRootData } from '../hooks/useRootData'
import { useSignOut } from '../hooks/useSignOut'
import { signedInUser } from '../lib/account-session'
import { parseEntry, type HouseEntry } from '../lib/house/flow'
import { oversizeNote } from '../lib/oversize'
import { computeProject } from '../lib/project-summary'
import { runtimeStatus } from '../lib/runtime-text'
import { stepCopy } from '../lib/step-copy'
import { parseStep, type Step } from '../lib/steps'
import { patchCurrent } from '../lib/store'

/** `from` says step 1 or 2 was opened from the kit, so its main action goes back there. Step 2 then starts at the voltage, the one thing the kit sends anyone there for. `house` has the assistant open over the step it was opened from. */
interface Search { step: Step; from?: 'kit'; house?: HouseEntry }

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): Search => {
    const house = parseEntry(search.house)
    return { step: parseStep(search.step), ...(search.from === 'kit' ? { from: 'kit' as const } : {}), ...(house ? { house } : {}) }
  },
  component: KitBuilderPage,
})

/**
 * The step's heading, focused when the step changes (Next, Back, the stepper) so a screen reader announces the new
 * step. Not on the first render: a page that just loaded keeps focus where the browser put it. Nor while focus is in the
 * projects panel, where a new project moves the page to step 1 with its name field in use, or already inside the step,
 * which put it there itself.
 */
function useStepHeadingFocus(step: Step, isHouseOpen: boolean) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  // The house has headings of its own; closing it comes back to the step's.
  const place = isHouseOpen ? 'house' : step
  const shownStep = useRef<Step | 'house'>(place)
  useEffect(() => {
    if (shownStep.current === place) return
    shownStep.current = place
    if (!document.activeElement?.closest('.rsheet, .stage')) headingRef.current?.focus()
  }, [place])
  return headingRef
}

/** How long a figure rests before it is read out, so a slider being dragged is not read at every step. */
const FIGURE_REST_MS = 600
/**
 * What the one status region reads out: the runtime after an edit moves it (not on a new step, whose heading takes
 * focus), and any message `announce` is given.
 */
function useStatusLine(step: Step, figure: string) {
  const [line, setLine] = useState('')
  const shown = useRef({ step, figure })
  // A figure moved by the action that just gave a message: the message already speaks for it. Lasts until the next frame.
  const isMessageFresh = useRef(false)
  useEffect(() => {
    const before = shown.current
    shown.current = { step, figure }
    if (before.step !== step || before.figure === figure) return
    if (isMessageFresh.current) return
    const timer = window.setTimeout(() => setLine(figure), FIGURE_REST_MS)
    return () => window.clearTimeout(timer)
  }, [step, figure])
  const announce = useCallback((message: string) => {
    isMessageFresh.current = true
    requestAnimationFrame(() => { isMessageFresh.current = false })
    setLine(message)
  }, [])
  return { line, announce }
}

function KitBuilderPage() {
  const { step, from, house } = Route.useSearch()
  const { t, locale } = useLocale()
  const navigate = useNavigate({ from: '/' })
  const { session } = useRootData()
  const user = signedInUser(session)
  const appliances = useCatalog()
  const { store, project, commit, syncing, saving, syncError } = useProjectStore()
  const { signOut, hasFailed: hasSignOutFailed } = useSignOut(user)
  const google = useConnectGoogle(user)
  const result = computeProject(project, appliances)
  const oversize = oversizeNote(project, appliances)
  const quickEdit = useQuickEdit(store, project, step === 4 && !house, commit)
  const go = (next: Step) => navigate({ search: { step: next } })
  const headingRef = useStepHeadingFocus(step, house !== undefined)
  const wasLoadedInHouse = useRef(house !== undefined)
  useEffect(() => { if (!house) wasLoadedInHouse.current = false }, [house])
  const openFromKit = (next: 1 | 2) => navigate({ search: { step: next, from: 'kit' } })
  const openHouse = (entry: HouseEntry) => navigate({ search: { step, ...(from ? { from } : {}), house: entry } })
  const isFromKit = from === 'kit' && step <= 2
  // Kept here, so the kit's appliance list is still open on coming back from the appliances step.
  const [isKitListOpen, setKitListOpen] = useState(false)
  const [railTab, setRailTab] = useState<RailTab>('projects')
  const [isSheetOpen, setSheetOpen] = useState(false)
  const openSheet = (tab: RailTab) => {
    setRailTab(tab)
    setSheetOpen(true)
  }
  const status = useStatusLine(step, runtimeStatus(t, result, locale))
  const actions: StepActionsProps = {
    step,
    isLocked: result.empty,
    onBack: () => go((step - 1) as Step),
    onNext: () => go((step + 1) as Step),
    onDownload: () => openSheet('download'),
    onBackToKit: isFromKit ? () => go(4) : undefined,
    onAddAppliances: step === 4 && result.empty ? () => openFromKit(1) : undefined,
  }
  const rail = { result, baseline: quickEdit.baseline, isKitStep: step === 4 }

  if (house) {
    return (
      <HouseAssistant
        key={project.id} store={store} commit={commit} result={result} entry={house} takesFocus={!wasLoadedInHouse.current}
        onClose={() => navigate({ search: { step, ...(from ? { from } : {}) } })} onByHand={() => go(1)} onFullKit={() => go(4)}
      />
    )
  }
  return (
    // The header and the footer are siblings of main, so they read as the page's banner and contentinfo.
    <div className="page page--kit">
      <HeaderBar
        stepper={{ step, onGo: go, hasAppliances: !result.empty }}
        project={<ProjectButton name={project.name} count={store.projects.length} onOpen={() => openSheet('projects')} />}
        account={<AccountMenu session={session} busy={syncing || saving} onSignOut={signOut} google={google} step={step} />}
      />
      {hasSignOutFailed && <div className="error" role="alert">{t.ui.signOutFailed}</div>}
      {google.hasFailed && <div className="error" role="alert">{t.quotes.connectGoogleFailed}</div>}
      {session.status === 'unreachable' && <div className="warn" role="status">{t.ui.accountUnreachable}</div>}
      {syncError && <div className="error" role="status">{t.ui.syncFailed}</div>}
      {syncing && <div className="muted">{t.ui.syncing}</div>}
      <div className={`cols${step === 3 ? ' cols--strip' : ''}`}>
        <main className="cols__main">
          <section className={`stage${step === 3 ? ' stage--solar' : ''}`} key={step}>
            <StepHead headingRef={headingRef} copy={stepCopy(step, t, result, project.name, oversize !== null)} />
            {step === 1 && <ApplianceStep key={project.id} store={store} commit={commit} onAnnounce={status.announce} onHouse={() => openHouse('ask')} />}
            {step === 2 && <BackupWindow store={store} commit={commit} result={result} startsAtVoltage={isFromKit} />}
            {step === 3 && <SolarStep store={store} commit={commit} project={project} result={result} />}
            {step === 4 && (
              <KitStep
                store={store} commit={commit} project={project} result={result} oversize={oversize} isSaving={saving || syncing}
                quickEdit={quickEdit} isListOpen={isKitListOpen} onListOpen={setKitListOpen}
                onHouse={() => openHouse('kit')} onAllAppliances={() => openFromKit(1)} onPanels={() => go(3)} onChangeVoltage={() => openFromKit(2)} rail={<KitRail {...rail} placement="inline" />}
              />
            )}
          </section>
        </main>
        <KitRail {...rail} placement={step === 3 ? 'strip' : 'side'}>
          <StepActions {...actions} />
          {result.empty && step < 4 && <p className="krail__locked">{t.ui.nextLocked}</p>}
        </KitRail>
      </div>
      <LegalLinks />
      <div className="visually-hidden" role="status">{status.line}</div>
      <WizardFooter {...actions} result={result} />
      <RailSheet
        store={store} commit={commit} tab={railTab} onTab={setRailTab} isOpen={isSheetOpen} onOpenChange={setSheetOpen} onProjectCreated={() => go(1)}
        download={<DownloadPanel project={project} result={result} onRequesterChange={(requester) => commit(patchCurrent(store, { requester }))} />}
      />
    </div>
  )
}
