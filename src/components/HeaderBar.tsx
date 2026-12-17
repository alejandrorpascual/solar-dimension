import type { ReactNode } from 'react'
import { APP_NAME } from '../lib/brand'
import { LanguageSwitch } from './LanguageSwitch'
import { Stepper, type StepperProps } from './Stepper'

interface Props {
  /** Left out on pages outside the step flow, like /privacy: the header then has no stepper. */
  stepper?: StepperProps
  /** The open project's button, on the kit builder. */
  project?: ReactNode
  account?: ReactNode
}

/**
 * Brand, steps, open project, language and account. The layout lives in shell.css: the steps and the project have a
 * row of their own under the rest, and join it only where the header itself is wide enough to hold all of them.
 * The inner bar is there because that rule asks the header for its width, and an element cannot ask itself.
 */
export function HeaderBar({ stepper, project, account }: Props) {
  return (
    <header className="header">
      <div className="header__bar">
        <div className="brand">{APP_NAME}</div>
        {stepper && <Stepper {...stepper} />}
        {project && <div className="header__project">{project}</div>}
        <div className="header__lang"><LanguageSwitch /></div>
        {account && <div className="header__account">{account}</div>}
      </div>
    </header>
  )
}
