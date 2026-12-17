/** The units that stand after a figure in either language. */
const UNITS = ['kWh', 'Wh', 'kW', 'W', 'V', 'kA', 'Ah', 'A', 'mm²', 'm²', 'cm', 'm', '°C', 'AWG', 'h', 'hours?', 'horas?', 'min', 's'].join('|')
const FIGURE_AND_UNIT = new RegExp(`(\\d) (?=(?:${UNITS})(?![\\p{L}\\d]))`, 'gu')
const NO_BREAK_SPACE = '\u00a0'

/**
 * The same sentence with each figure held to its unit, so a line never ends between "12" and "V". Only for text on its
 * way to the screen: the saved data, the CSV and the printed sheet keep their plain spaces.
 */
export const keepUnits = (text: string): string => text.replace(FIGURE_AND_UNIT, `$1${NO_BREAK_SPACE}`)
