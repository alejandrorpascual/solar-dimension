/**
 * How the appliances a person switches on are really used: for how many hours of a day, and in which of them. What runs
 * by itself (a fridge, a router, an air conditioner) is not here and keeps its catalog duty, and so does any appliance
 * this list does not know.
 *
 * Shapes: ANSI/RESNET/ICC 301-2025 tables C101.3(1), (3) and (5), as published in OpenStudio-HPXML's default_schedules.csv.
 * Hours: beside each, what was measured and where. CREST-CA is the NRC Canada build of the CREST appliance model
 * (cycles a year × minutes a cycle). The hours used here are for a day the appliance is used, so they sit above those averages.
 */
const TV = [.014, .007, .004, .003, .004, .006, .010, .015, .020, .025, .028, .031, .033, .038, .042, .046, .054, .062, .080, .110, .132, .125, .077, .034]
const LIGHT = [.012, .010, .010, .010, .011, .018, .030, .038, .041, .041, .039, .037, .036, .035, .037, .041, .050, .065, .086, .106, .110, .079, .040, .018]
const COOKING = [.008, .008, .008, .008, .008, .015, .023, .039, .046, .046, .046, .054, .062, .046, .039, .054, .076, .134, .114, .058, .039, .031, .023, .015]
const LAUNDRY = [.009, .007, .004, .004, .007, .011, .022, .049, .073, .086, .084, .075, .067, .060, .049, .051, .050, .049, .049, .049, .049, .047, .032, .017]
const HOT_WATER = [.012, .006, .004, .005, .010, .034, .078, .086, .080, .067, .056, .047, .040, .035, .033, .031, .038, .051, .060, .060, .055, .048, .038, .026]
const PLUG = [.036, .036, .036, .036, .036, .036, .038, .041, .042, .042, .042, .042, .042, .042, .042, .044, .047, .050, .051, .050, .048, .044, .040, .037]

/** Things people keep one of on for as long as they are there, and use the rest of as they would any day. */
export type KeptOn = 'tv' | 'light' | 'computer'

export interface UsePattern {
  hoursPerDay: number
  /** The share of those hours that falls in each hour of the day; it adds up to 1. */
  shape: readonly number[]
  /** The largest one of the group counts as on for the whole power cut. */
  keptOn?: KeptOn
  /** Used while a meal is made, so likely to be on with the others that are. */
  isCooking?: boolean
}

/** The chance that a meal is being made in each hour: people cook 15.2% of the day (CREST-CA). */
const COOKING_HOURS = 0.152 * 24
export const cookingShare: readonly number[] = COOKING.map((s) => Math.min(1, s * COOKING_HOURS))

const cooking = (hoursPerDay: number): UsePattern => ({ hoursPerDay, shape: COOKING, isCooking: true })
/** 5 h: DOE's television test procedure (10 CFR 430, appendix H). CREST-CA: 3.1. */
const tv: UsePattern = { hoursPerDay: 5, shape: TV, keptOn: 'tv' }
/** CREST-CA: 6.2 h for a laptop, 2.7 for a desktop. */
const computer: UsePattern = { hoursPerDay: 6, shape: PLUG, keptOn: 'computer' }

const PATTERNS: Readonly<Record<string, UsePattern>> = {
  micro: cooking(0.3), // CREST-CA: 0.07
  kettle: cooking(0.4), // CREST-CA: 0.17
  coffee: cooking(0.5), // estimate
  toaster: cooking(0.2), // estimate
  hotplate1: cooking(1.5), // CREST-CA: 0.5 for the busiest burner; this one may be the only one
  induction1: cooking(1.5),
  hotplate2: cooking(1), // at both burners' watts
  cooktop4: cooking(0.5), // at all four burners' watts; CREST-CA comes to 0.22
  washer: { hoursPerDay: 1, shape: LAUNDRY }, // CREST-CA: 0.39
  wheater: { hoursPerDay: 3, shape: HOT_WATER }, // estimate: about 13 kWh a day at 4,500 W
  dryer: { hoursPerDay: 0.25, shape: HOT_WATER }, // hair dryer; CREST-CA: 0.08
  lights: { hoursPerDay: 3, shape: LIGHT, keptOn: 'light' }, // DOE 2020: 1.6 for the average lamp, about 3 for the busiest
  ...Object.fromEntries(['tv', 'tv32', 'tv43', 'tv50', 'tv65', 'tv75', 'tv85', 'tv100'].map((id) => [id, tv])),
  ...Object.fromEntries(['laptop', 'desktop', 'desktop-gaming', 'desktop-workstation'].map((id) => [id, computer])),
}

export const usePatternOf = (id: string): UsePattern | null => (Object.hasOwn(PATTERNS, id) ? PATTERNS[id]! : null)

/** The share of each hour of the day it runs. */
export const hourlyShares = ({ hoursPerDay, shape }: UsePattern): number[] => shape.map((s) => Math.min(1, s * hoursPerDay))
