import { applianceCount, hoursText, panelCount, tr, type Dictionary } from '../i18n'
import { hasPanels, type SizingResult } from './sizing'
import type { Step } from './steps'

export interface StepCopy { eyebrow: string; title: string; intro: string }

/** The kit in sentences: what it backs up and for how long, why it runs past that, and what refills it. */
function kitIntro(t: Dictionary, r: SizingResult, projectName: string, isOversize: boolean): string {
  if (r.empty || !r.battery) return tr(t, 'nothingSelected', { name: projectName })
  // An oversized bank has a note of its own that says why it is big.
  const runsLonger = !isOversize && Math.round(r.battery.hoursActual) > r.hours
  return [
    tr(t, 'kitSummary', { appliances: applianceCount(t, r.items.length, r.units), hours: hoursText(t, r.hours), volts: r.volts, chemistry: t.chemistries[r.chemistry] }),
    runsLonger ? tr(t, 'runtimeLonger', { hours: r.hours }) : '',
    hasPanels(r) ? tr(t, r.solar.panels === 1 ? 'refilledByOne' : 'refilledBy', { panels: panelCount(t, r.solar.panels) }) : '',
  ].filter(Boolean).join(' ')
}

/** What opens each step: its name, the question it asks and what the answer sets. */
export function stepCopy(step: Step, t: Dictionary, r: SizingResult, projectName: string, isOversize: boolean): StepCopy {
  switch (step) {
    case 1: return { eyebrow: t.ui.step1, title: t.ui.q1, intro: t.ui.q1Help }
    case 2: return { eyebrow: t.ui.step2, title: t.ui.q2, intro: t.ui.q2Help }
    case 3: return { eyebrow: t.ui.step3, title: t.ui.q3, intro: t.ui.q3Help }
    case 4: return { eyebrow: t.ui.step4, title: t.ui.kitTitle, intro: kitIntro(t, r, projectName, isOversize) }
  }
}
