import type { Category, ChemistryId, Voltage } from '../lib/catalog'
import type { ScheduleKind } from '../lib/load-kinds'
import type { ItemId } from '../lib/quote-items'
import type { InverterNote, ParallelNote, WarningCode, WarningParams } from '../lib/sizing'
import type { houseEn } from './house-en'
import type { quotesEn } from './quotes-en'
import type { requesterEn } from './requester-en'

export type Locale = 'en' | 'es'

export interface Dictionary {
  locale: Locale
  ui: Record<UiKey, string>
  categories: Record<Category | 'All', string>
  chemistries: Record<ChemistryId, string>
  voltageHints: Record<Voltage, string>
  warnings: Record<WarningCode, (p: WarningParams) => string>
  parts: Record<'inverter' | 'batteries' | 'mainCable' | 'interconnects' | 'stringLeads' | 'fuse' | 'stringFuses' | 'solarPanels' | 'chargeController' | 'controllerBattery' | 'pvCable' | 'pvDisconnect' | 'mounting', string>
  /** Load kinds as the schedule groups them. */
  kinds: Record<ScheduleKind, string>
  /** Installation notes a bank with parallel strings carries. */
  parallelNotes: Record<ParallelNote, string>
  inverterNotes: Record<InverterNote, string>
  privacy: LegalPage
  terms: LegalPage
  /** The kit step's glossary, in order. `{lightDuty}` and the other scenario figures in a body are filled in from the sizing scenarios. */
  glossary: { title: string; entries: readonly GlossaryEntry[] }
  quotes: Record<QuoteKey, string>
  quoteItems: Record<ItemId, string>
  /** Item names as they read inside a sentence: "does your quote include a battery charger?" */
  quoteItemsInline: Record<ItemId, string>
  quoteItemsShort: Record<ItemId, string>
  /** Item names in a comma list: "Includes charger, Wi-Fi and installation". */
  quoteItemsList: Record<ItemId, string>
  requester: Record<RequesterKey, string>
  /** The house assistant (`/?house=ask`). */
  house: Record<HouseKey, string>
}

export interface GlossaryEntry { term: string; body: string }

/** `{email}` in a body is replaced with the contact address as a mailto link; `{date}` in `updated` with the date. */
export interface LegalPage { title: string; updated: string; sections: readonly { heading: string; body: string }[] }

export type UiKey =
  | 'applianceOne' | 'applianceOneAndUnits' | 'yourList' | 'rooms' | 'searchResults' | 'restoreExample' | 'listSum' | 'emptyListTitle' | 'emptyListText' | 'specStart'
  | 'specRuns' | 'specBursts' | 'hourWordOne' | 'hourWordMany' | 'hoursShortCut' | 'hoursEvening' | 'hoursNight' | 'hoursDay' | 'hoursTwoDays'
  | 'hoursThreeDays' | 'needLabel' | 'startsNote' | 'cableHelp' | 'kitTitle' | 'changeVoltage' | 'refilledBy' | 'refilledByOne' | 'changeAppliances' | 'changePanels'
  | 'partsCountOne' | 'partsCountMany' | 'qtyShort' | 'batterySide' | 'batterySideNote' | 'solarSide' | 'solarSideNote'
 
  | 'howCounted' | 'railTitle' | 'coversOne' | 'coversMany' | 'shortOne' | 'shortMany' | 'askedFor' | 'runtimeStatus'
  | 'noLoadTitle' | 'noLoadText' | 'railBattery' | 'railVoltage' | 'railBackup' | 'railSolar' | 'none' | 'downloadKit' | 'nextLocked'
  | 'openProjects'
  | 'measureTitle' | 'measureHelp' | 'measureWires' | 'measureTwo' | 'measureOne' | 'measureTwoHint' | 'measureOneHint' | 'measureVoltsTwo' | 'measureAmps1' | 'measureAmps2'
  | 'measureStart' | 'measureShare' | 'measureShareAll' | 'measureShareSome' | 'measureShareHint' | 'measureTotal' | 'measureKeep' | 'measureUse' | 'measureUpdate' | 'measureUsed'
  | 'errReadVolts' | 'errReadAmps' | 'errReadBig' | 'errReadStart' | 'measuredLoad' | 'measuredPlus' | 'step2SummaryMeasured'
  | 'siteDescription'
  | 'steps' | 'step1' | 'step2' | 'step3' | 'step4'
  | 'project' | 'projectName' | 'newProject' | 'duplicate' | 'delete' | 'untitled' | 'loadShare'
  | 'firstProject' | 'projectNumbered' | 'copySuffix' | 'customTag'
  | 'deleteProject' | 'deleteProjectOne' | 'deleteProjectMany' | 'deleteProjectAny' | 'deleteProjectYes'
  | 'q1' | 'q1Help' | 'sampleNote' | 'clearAll' | 'skipList' | 'acSearchTerms' | 'categoryFilter' | 'acInverter' | 'acInverterHelp' | 'acConventional' | 'acConventionalHelp' | 'acSizeOne' | 'acSizeMany'
  | 'search' | 'nothingMatches' | 'customEmpty' | 'customAddLink' | 'customAdded' | 'powerEntry' | 'add' | 'addOne' | 'qtyOf' | 'removeOne' | 'remove'
  | 'running' | 'surge' | 'splitPhase' | 'checkNameplate240'
  | 'customTitle' | 'customHelp' | 'watts' | 'voltsAmps' | 'name' | 'runningW' | 'volts' | 'amps' | 'surgeOptional' | 'sameAsRunning' | 'dutyPctLabel' | 'addAppliance'
  | 'errName' | 'errNameLong' | 'errVa' | 'errWatts' | 'errSurge' | 'errThousands' | 'errDuty'
  | 'customUnreadOne' | 'customUnreadMany' | 'customUnreadClearOne' | 'customUnreadClearMany'
  | 'q2' | 'q2Help' | 'hoursLabel' | 'hoursPresets' | 'step2Empty' | 'step2Summary' | 'batteryVoltage' | 'batteryChemistry' | 'usableCapacity' | 'fewInvertersNote' | 'kitSummary' | 'runtimeLonger'
  | 'runningLoad' | 'averageDraw' | 'averageDrawAll' | 'wattsEach' | 'startupPeak' | 'batteryNeeded' | 'runtime'
  | 'part' | 'specification' | 'quantity' | 'nothingSelected'
  | 'inverterSpec' | 'splitPhaseOutput' | 'inverterNote' | 'inverterNoteTight' | 'inverterNoteTightPeak' | 'inverterNoteUnder' | 'inverterNotePeak' | 'inverterSurge' | 'inverterSurgeSet' | 'inverterParallelNote' | 'batteriesNote' | 'mainCableSpec' | 'mainCableNote' | 'mainCableParallelNote' | 'interconnectsSpec' | 'seriesLinksNote' | 'seriesLinksSharedNote' | 'stringLeadsSpec' | 'stringLeadsNote' | 'fuseSpec' | 'fuseNote' | 'perRun' | 'perInverter' | 'perRunOfInverter'
  | 'legal' | 'estimateNotice' | 'fine'
  | 'oversizeNote' | 'oversizeNoteSmallest' | 'batterySize' | 'batterySizeHelp' | 'batteryAuto' | 'batteryRecommended' | 'batteryGroup' | 'batteryInSeries' | 'manyStrings' | 'lowContinuous' | 'lowPeak'
  | 'batteryCountOne' | 'batteryCountMany' | 'panelCountOne' | 'panelCountMany' | 'inverterSizeOne' | 'inverterSizeMany' | 'footerEmpty'
  | 'sceneLabel' | 'sceneLithiumOne' | 'sceneLithiumMany' | 'sceneAgmOne' | 'sceneAgmMany' | 'scenePanelOne' | 'sceneInverterMany' | 'sceneEach' | 'sceneInTotal'
  | 'back' | 'next' | 'buildKit' | 'backToKit' | 'addAppliances'
  | 'continueGoogle' | 'orDivider' | 'googleExists' | 'googleFailed' | 'connectGoogle' | 'signOutFailed'
  | 'signIn' | 'signUp' | 'signOut' | 'email' | 'password' | 'noAccount' | 'haveAccount' | 'authFailed' | 'authExists' | 'authTooMany' | 'authUnavailable' | 'signedInAs' | 'syncing' | 'syncFailed' | 'language'
  | 'recoverAccess' | 'quotesNeedGoogle' | 'signInWhy'
  | 'notFound' | 'backHome' | 'errorTitle' | 'serverError' | 'reload' | 'updating' | 'accountUnreachable'
  | 'projects' | 'current' | 'quickEdit' | 'done' | 'projectMeta' | 'heaviestMore' | 'bank' | 'inverter' | 'close'
  | 'appliancesOnly' | 'appliancesAndUnits' | 'windowLabel' | 'hoursValueText' | 'hoursValueTextOne' | 'deltaSuffix' | 'hourLess' | 'hourMore' | 'hoursShort' | 'saved' | 'undo' | 'allAppliances'
  | 'addApplianceSearch' | 'noSearchMatch' | 'alreadyOnList'
  | 'download' | 'format' | 'include' | 'includeCount' | 'batteryDetails' | 'checksAllPass' | 'preview' | 'previewOpen' | 'previewTitle' | 'previewPage' | 'previewImage'
  | 'fmtPdf' | 'fmtPdfHint' | 'fmtPng' | 'fmtPngHint' | 'fmtCsv' | 'fmtCsvHint'
  | 'incSummary' | 'incAppliances' | 'incParts' | 'incNotes' | 'incRequester'
  | 'downloadPdf' | 'downloadPng' | 'downloadCsv' | 'share' | 'making' | 'downloadReady' | 'exportFailed'
  | 'sheetAttention' | 'sheetAttentionChecks' | 'sheetAttentionNotes' | 'sheetNotes'
  | 'sheetTitle' | 'sheetEstimate' | 'date' | 'loadSchedule' | 'appliance' | 'each' | 'overHours' | 'total' | 'note' | 'eachW' | 'runningWatts' | 'whOver'
  | 'spaceLabel' | 'spaceUnit' | 'unitM2' | 'unitFt2' | 'unitAcreOne' | 'unitAcreMany' | 'unitHaOne' | 'unitHaMany' | 'placeLabel'
  | 'placeRoof' | 'placeLand' | 'panelsLabel' | 'panelsLess' | 'panelsMore' | 'aimsLabel' | 'aimBattery' | 'aimDay' | 'aimRoof'
  | 'aimLand' | 'aimBudget' | 'budget' | 'pricePerW' | 'budgetHint' | 'budgetBuys' | 'plannerRoof' | 'plannerLand' | 'mapLabel'
  | 'mapZoom' | 'zoomWhole' | 'zoomPanels' | 'zoomClose' | 'mapRoof' | 'mapLand' | 'mapGrid' | 'mapArray' | 'mapSize'
  | 'mapPitch' | 'mapPanel' | 'mapRows' | 'figPower' | 'figClearDay' | 'figCloudy' | 'figCover' | 'figCoverTimes' | 'figRefill'
  | 'refillInHours' | 'refillInDays' | 'refillSoon'
  | 'q3' | 'q3Help' | 'solarNo' | 'solarNoHelp' | 'solarYes' | 'solarYesHelp' | 'solarSkipped'
  | 'setPanels' | 'setNoPanels'
  | 'sunHours' | 'sunValueText' | 'sunHint'
 
  | 'noPanelsYet' | 'solarAssumptions' | 'solarPartsAdded' | 'nextSolar'
  | 'solarPanelsSpec' | 'solarPanelsNote' | 'chargeControllerSpec' | 'chargeControllerNote' | 'controllerBatterySpec' | 'controllerBatteryNote'
  | 'pvCableSpec' | 'pvCableNote' | 'solarNotSized'
  | 'pvDisconnectSpec' | 'pvDisconnectNote' | 'mountingSpec' | 'mountingNote' | 'fineSolar'
  | 'stringsOne' | 'stringsMany'
  | 'average' | 'averageWatts' | 'kind'
  | 'runsLabel' | 'dutyOf' | 'dutyOption' | 'dutyTypical' | 'dutyNonstop'
  | 'rename' | 'projectActions' | 'stepLocked' | 'stepGo'
  | 'startsLabel' | 'startsOne' | 'startsOneHelp' | 'startsTwo' | 'startsTwoHelp' | 'startsAll' | 'startsAllHelp'
  | 'cableRun' | 'cableSummary' | 'cableBundledShort' | 'runLength' | 'ambientLabel' | 'ambient30' | 'ambient40' | 'ambient50'
  | 'bundledLabel' | 'bundledHelp' | 'insulationLabel' | 'insulation75' | 'insulation90'
  | 'runtimeHardDay' | 'runtimeLightDay'
  | 'checks' | 'incChecks' | 'checkPass' | 'checkWarn' | 'checkNote' | 'checksAttentionOne' | 'checksAttentionMany'
  | 'checkSurge' | 'checkSurgeOk' | 'checkSurgeOkMany' | 'checkSurgeOkNoStart' | 'checkSurgeOkManyNoStart' | 'checkConnected' | 'checkConnectedOver' | 'checkSurgeContributors' | 'checkBatteryContinuous' | 'checkBatteryContinuousOk' | 'checkBatteryContinuousOkMany'
  | 'checkBatteryPeak' | 'checkBatteryPeakOk' | 'checkBatteryPeakOkNoStart' | 'checkParallel' | 'checkParallelOk' | 'checkParallelSingle'
  | 'checkFuse' | 'checkFuseOk' | 'checkCable' | 'checkCableOk'
  | 'fuseAicNote' | 'stringFuseSpec' | 'stringFuseNote' | 'batteriesCurrentNote'
  | 'batteriesForContinuous' | 'batteriesForPeak' | 'batteriesForLead'
  | 'fineStartsOne' | 'fineStartsTwo' | 'fineStartsAll' | 'fineBundled' | 'fineRatings' | 'fineAcDuty'

export type HouseKey = keyof typeof houseEn
export type QuoteKey = keyof typeof quotesEn
export type RequesterKey = keyof typeof requesterEn
