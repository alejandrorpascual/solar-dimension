import type { ConductorKind, WarningParams } from '../lib/sizing'
import { hasBms, isInverterSet as isSet } from '../lib/sizing/warnings'
import type { Dictionary } from './types'
import { quoteItemsEs, quoteItemsInlineEs, quoteItemsListEs, quoteItemsShortEs, quotesEs } from './quotes-es'
import { houseEs } from './house-es'
import { requesterEs } from './requester-es'

/** What a bank with no BMS (AGM) does past its rating, said where a lithium bank's BMS would cut out. */
const NO_BMS = 'su voltaje podría caer lo bastante para apagar el inversor'

/** The cable rows as a warning names them mid-sentence. */
const CONDUCTORS: Record<ConductorKind, string> = { mainCable: 'el cable principal', interconnects: 'las interconexiones', stringLeads: 'los cables de rama' }

/** Said after a fuse's rating: nothing on the main run, which cable it sits on when that is a string lead. */
const onLead = (p: WarningParams): string => (p.conductor === 'stringLeads' ? ' del cable de rama' : '')

/** What to do about a cable row that falls short: only the ways out the engine says would work for it, ending with the one that always does. */
function cableRemedy(p: WarningParams): string {
  const ways = [
    ...(p.canCool ? ['lleva el banco a un lugar más fresco'] : []),
    ...(p.canRaiseInsulation ? ['usa cable de 90 °C'] : []),
    ...(p.nextVolts ? [`sube el voltaje a ${p.nextVolts} V`] : []),
    'reduce la carga',
  ]
  const list = ways.length > 1 ? `${ways.slice(0, -1).join(', ')} o ${ways[ways.length - 1]}` : ways[0]!
  return `${list[0]!.toUpperCase()}${list.slice(1)}.`
}

export const es: Dictionary = {
  locale: 'es',
  ui: {
    siteDescription: 'Dimensiona un kit solar de respaldo: elige los aparatos que deben seguir encendidos, indica las horas y obtén inversor, baterías, cables y lista de piezas.',
    steps: 'Pasos', step1: 'Electrodomésticos', step2: 'Horas de respaldo', step3: 'Paneles solares', step4: 'Tu kit',
    project: 'Proyecto', projectName: 'Nombre del proyecto', newProject: '+ Nuevo proyecto', duplicate: 'Duplicar', delete: 'Eliminar', untitled: 'Sin nombre', loadShare: 'Carga en marcha frente a tu proyecto más grande',
    firstProject: 'Casa', projectNumbered: 'Proyecto {n}', copySuffix: ' (copia)', customTag: 'Personalizado',
    deleteProject: '¿Eliminar “{name}”? No se puede deshacer.',
    deleteProjectOne: '¿Eliminar “{name}” y 1 cotización? Su archivo también se elimina. No se puede deshacer.',
    deleteProjectMany: '¿Eliminar “{name}” y sus {count} cotizaciones? Sus archivos también se eliminan. No se puede deshacer.',
    deleteProjectAny: '¿Eliminar “{name}” y las cotizaciones que tenga? Sus archivos también se eliminan. No se puede deshacer.',
    deleteProjectYes: 'Eliminar proyecto',
    acInverter: 'Aire acondicionado inverter', acInverterHelp: 'Arranque suave. Cuida el inversor.', acConventional: 'Aire acondicionado convencional', acConventionalHelp: 'Arranca con ~3× su potencia en marcha. Necesita un inversor más grande.', acSizeOne: '{tons} tonelada · {btu}k BTU', acSizeMany: '{tons} toneladas · {btu}k BTU',
    q1: '¿Qué debe seguir encendido?', q1Help: 'Agrega lo que usarías durante un apagón. Su potencia define la batería y el inversor.', sampleNote: 'Tu lista parte de una casa típica. Quédate con lo que necesitas.', clearAll: 'Vaciar la lista', skipList: 'Saltar la lista', acSearchTerms: 'aire acondicionado split minisplit', categoryFilter: 'Categoría',
    search: 'Buscar aparatos', nothingMatches: 'Nada coincide. Prueba otra palabra o agrégalo abajo.', customEmpty: 'Aún no hay aparatos propios. Crea uno con el formulario de abajo.', customAddLink: 'Agregar el tuyo', customAdded: 'Agregado: {name}.', powerEntry: 'Indicar la potencia en',
    add: 'Agregar', addOne: 'Agregar {name}', qtyOf: 'Cantidad de {name}', removeOne: 'Quitar un {name}', remove: 'Quitar {name}',
    running: 'en marcha', surge: 'potencia de arranque', splitPhase: 'Requiere un inversor de 240 V / fase partida', checkNameplate240: 'Revisa en la placa si es de 240 V',
    customTitle: '¿No está en la lista?', customHelp: 'Agrégalo con los vatios de su etiqueta, o con sus voltios y amperios.',
    watts: 'Vatios', voltsAmps: 'Voltios × amperios', name: 'Nombre', runningW: 'W en marcha', volts: 'Voltios', amps: 'Amperios', surgeOptional: 'Potencia de arranque, W (opcional)', sameAsRunning: 'igual que en marcha', dutyPctLabel: '% de cada hora que funciona', addAppliance: 'Agregar aparato',
    errName: 'Ponle un nombre al aparato.', errNameLong: 'El nombre puede tener hasta {max} caracteres.', errVa: 'Ingresa voltios y amperios que den de 1 a {maxW} vatios.', errWatts: 'Ingresa de 1 a {maxW} vatios en marcha.', errSurge: 'La potencia de arranque debe ir de los vatios en marcha hasta {maxSurge} W.',
    errThousands: 'Escribe los vatios como número entero sin separador: 1500, no 1.500 ni 1,500.',
    errDuty: 'Escribe qué parte de cada hora funciona, de {min} a 100%. Déjalo vacío si no se apaga nunca.',
    customUnreadOne: 'No se pudo cargar 1 aparato personalizado de este proyecto, así que el kit lo deja fuera. Agrégalo de nuevo abajo y luego quita el que no cargó.',
    customUnreadMany: 'No se pudieron cargar {count} aparatos personalizados de este proyecto, así que el kit los deja fuera. Agrégalos de nuevo abajo y luego quita los que no cargaron.',
    customUnreadClearOne: 'Quitar el que no cargó', customUnreadClearMany: 'Quitar los que no cargaron',
    q2: '¿Cuánto tiempo debe funcionar sin la red?', q2Help: 'La batería se dimensiona para sostener tu lista durante estas horas. Cada aparato cuenta por las horas que una casa lo usa normalmente; el televisor, la luz y la computadora más grandes quedan encendidos todo el tiempo.',
    hoursLabel: 'Horas sin red eléctrica', hoursPresets: 'Opciones rápidas', step2Empty: 'Vuelve y agrega al menos un aparato.',
    step2Summary: 'Tus {appliances} consumen hasta {running} a la vez y usan unos {load} en {hours}. Las pérdidas del inversor y el {dod}% aprovechable de una batería lo llevan a {need}. El kit lleva {batteries} de {unit}.',
    batteryVoltage: 'Voltaje del banco', batteryChemistry: 'Química de la batería', usableCapacity: '{pct}% de capacidad utilizable',
    fewInvertersNote: 'Se venden pocos inversores para {volts} V, así que la mayoría de los kits salen sobredimensionados: un inversor más grande de lo que pide la carga y un banco capaz de darle toda su corriente.',
    kitSummary: 'Respalda {appliances} durante {hours} con un banco de {volts} V {chemistry}.', runtimeLonger: 'El banco se dimensiona para las {hours} h que pediste. Las baterías vienen enteras, así que estas duran más.',
    runningLoad: 'Carga en marcha', averageDraw: '~{w} de promedio', averageDrawAll: '~{w} de promedio en total', wattsEach: '{qty} × {w}', startupPeak: 'Potencia de arranque', batteryNeeded: 'Batería necesaria', runtime: 'Autonomía',
    part: 'Parte', specification: 'Especificación', quantity: 'Cantidad', nothingSelected: '{name} aún no tiene nada seleccionado.',
    inverterSpec: '{w} continuos, no VA, onda pura, entrada {volts} V CC{output}', splitPhaseOutput: ', salida de fase partida 120/240 V', inverterNote: '{surge} · cubre {running} en marcha y {peak} de potencia de arranque',
    inverterNoteTight: '{surge} · {running} en marcha dejan {pct}% de margen, {peak} de potencia de arranque', inverterNoteUnder: '{surge} · menor que la carga en marcha de {running}',
    inverterNotePeak: '{surge} · cubre {running} en marcha, no los {peak} de potencia de arranque',
    inverterNoteTightPeak: '{surge} · {running} en marcha dejan {pct}% de margen, {peak} de potencia de arranque sin cubrir',
    inverterSurge: '{surge} de potencia pico', inverterSurgeSet: '{surge} de potencia pico en total',
    inverterParallelNote: '{count} en paralelo trabajan como un inversor de {total} y toman hasta {amps} A de las barras colectoras',
    batteriesNote: '{series} en serie × {parallel} en paralelo ({config}) · banco de {bank}, {usable} utilizables',
    mainCableSpec: '{gauge} ({mm2} mm²) de cobre, {length} m cada uno', mainCableNote: 'De batería a inversor · {amps} A de corriente de diseño{perRun} · {ampacity} A tras la corrección · {runDrop}% de caída, {drop}% al arrancar',
    mainCableParallelNote: 'Mismo largo y terminales idénticos',
    interconnectsSpec: 'Puentes {gauge}, {cm} cm cada uno',
    seriesLinksNote: 'Entre baterías en serie · {amps} A de corriente de diseño · {ampacity} A tras la corrección',
    seriesLinksSharedNote: 'Entre baterías en serie · {each} puentes idénticos lado a lado en cada enlace · {amps} A de corriente de diseño cada uno · {ampacity} A tras la corrección',
    stringLeadsSpec: '{gauge} ({mm2} mm²) de cobre, {cm} cm cada uno',
    stringLeadsNote: 'Un positivo y un negativo de cada rama a las barras colectoras (barras no incluidas) · {amps} A de corriente de diseño · {ampacity} A tras la corrección',
    fuseSpec: '{amps} A clase {class}{perRun}', fuseNote: 'En línea en el cable positivo, lo más cerca posible del banco', perRun: ' por tramo', perInverter: ' por inversor', perRunOfInverter: ' por tramo, {n} tramos a cada inversor',
    fuseAicNote: '{aic} kA de capacidad de interrupción', stringFuseSpec: '{amps} A clase {class}, uno por rama en paralelo', stringFuseNote: 'En el positivo de cada rama, para que una rama en corto se aísle sola',
    batteriesCurrentNote: '{cont} A continuos, {peak} A de corriente pico del banco (valores supuestos)',
    batteriesForContinuous: '{parallel} en paralelo por la corriente continua; la energía sola pide {energy}',
    batteriesForPeak: '{parallel} en paralelo por la corriente pico; la energía sola pide {energy}',
    batteriesForLead: '{parallel} en paralelo para que los cables de ninguna rama lleven más de lo que soportan; la energía sola pide {energy}',
    oversizeNote: 'Este banco guarda {ratio} veces los {need} que necesita la carga: tiene que dar toda la corriente de un inversor de {inverter}. A {volts} V el kit llevaría un banco de {bank}, el más pequeño que cumple las mismas verificaciones.',
    oversizeNoteSmallest: 'Este banco guarda {ratio} veces los {need} que necesita la carga: el kit no puede armar un banco más pequeño a {kitVolts} V. A {volts} V el kit llevaría un banco de {bank}, el más pequeño que cumple las mismas verificaciones.',
    batterySize: 'Tamaño de batería', batterySizeHelp: 'Elige la batería que piensas comprar. Automático toma la que más verificaciones cumple, con menos baterías. Si ninguna puede alimentar el inversor, toma la que da más corriente.', batteryAuto: 'Automático',
    batteryRecommended: 'La mejor opción', batteryGroup: 'Baterías de {v} V', batteryInSeries: '{n} en serie', manyStrings: 'Muchas ramas en paralelo',
    lowContinuous: 'Corriente continua insuficiente', lowPeak: 'Corriente pico insuficiente',
    batteryCountOne: '{count} batería', batteryCountMany: '{count} baterías', panelCountOne: '{count} panel', panelCountMany: '{count} paneles',
    inverterSizeOne: 'inversor de {w}', inverterSizeMany: '{count} inversores de {w}',
    sceneLabel: 'Tu kit en dibujo', sceneLithiumOne: 'Batería de litio', sceneLithiumMany: '{count} baterías de litio', sceneAgmOne: 'Batería AGM', sceneAgmMany: '{count} baterías AGM',
    scenePanelOne: 'Panel solar', sceneInverterMany: 'Inversores', sceneEach: '{unit} cada una', sceneInTotal: '{count} en total',
    legal: 'Legal',
    estimateNotice: 'Una estimación para pedir cotizaciones, no un diseño de instalación. Pide a un electricista matriculado que la verifique con los equipos reales y la normativa eléctrica local antes de comprar o instalar nada.',
    fine: 'Cuenta el uso diario normal, en las horas de más consumo. Supone {efficiency}% de eficiencia del inversor, {headroom}% de margen, {dod}% de profundidad de descarga, {perTon} por tonelada de refrigeración, {starts}, cable de cobre con aislamiento de {insulation} °C a {ambient} °C{bundled}. Tablas de ampacidad NEC; verifica con la normativa local. Los tamaños de inversor son vatios continuos, no VA, a temperatura ambiente; el margen de {headroom}% cubre el factor de potencia y el calor.',
    fineStartsOne: 'un solo motor arrancando a la vez', fineStartsTwo: 'dos motores arrancando juntos', fineStartsAll: 'todos los motores arrancando a la vez', fineBundled: ', agrupado',
    fineAcDuty: ' El aire acondicionado funciona {typical} de cada hora en un día típico y {hard} en un día duro.',
    fineRatings: ' Valores supuestos, no de la ficha de un fabricante: cada batería de {battery} entrega {cont} A continuos y {peak} A de corriente pico durante {peakSeconds} s, como máximo {parallel} en paralelo, y {shortCircuit} A por Ah en cortocircuito; cada inversor de {inverter} tiene una potencia pico de {surge} durante {surgeSeconds} s.',
    footerEmpty: 'Nada seleccionado todavía',
    back: 'Atrás', next: 'Siguiente: horas de respaldo', nextSolar: 'Siguiente: paneles solares', buildKit: 'Armar mi kit', backToKit: 'Volver a tu kit', addAppliances: 'Agregar aparatos',
    continueGoogle: 'Continuar con Google', orDivider: 'o', googleExists: 'Este correo ya tiene una cuenta. Inicia sesión con tu contraseña y luego conecta Google desde el menú de tu cuenta.', googleFailed: 'No se completó el inicio con Google. Inténtalo de nuevo.', connectGoogle: 'Conectar Google',
    signOutFailed: 'No se pudo cerrar sesión. Sigues con la sesión iniciada. Inténtalo de nuevo.',
    signIn: 'Iniciar sesión', signUp: 'Crear cuenta', signOut: 'Cerrar sesión', email: 'Correo', password: 'Contraseña', noAccount: '¿No tienes cuenta? Crea una', haveAccount: '¿Ya tienes cuenta? Inicia sesión', authFailed: 'No funcionó. Revisa el correo y la contraseña.', signedInAs: 'Sesión iniciada como {email}', syncing: 'Sincronizando tus proyectos…', syncFailed: 'No se pudo guardar en tu cuenta. Los cambios quedan en este dispositivo.', language: 'Idioma',
    authExists: 'Este correo ya tiene una cuenta. Inicia sesión.', authTooMany: 'Demasiados intentos. Espera un minuto e inténtalo de nuevo.', authUnavailable: 'No se completó. Revisa tu conexión e inténtalo de nuevo.',
    recoverAccess: '¿Olvidaste tu contraseña? Aún no podemos restablecerla aquí. Escribe a {email} y te ayudamos a volver a entrar.',
    signInWhy: 'Una cuenta guarda tus proyectos y las cotizaciones de tus instaladores.',
    quotesNeedGoogle: 'Subir cotizaciones requiere una cuenta de Google. Una cuenta con correo igual guarda tus proyectos.',
    notFound: 'Página no encontrada', backHome: 'Volver al kit', errorTitle: 'Algo interrumpió el armado del kit.', serverError: 'Error del servidor. Referencia', reload: 'Recargar', updating: 'Cargando la versión más reciente…',
    accountUnreachable: 'No se pudo conectar con tu cuenta. Puedes seguir armando el kit; los cambios quedan solo en esta página.',
    projects: 'Proyectos', current: 'Actual', quickEdit: 'Edición rápida', done: 'Listo',
    projectMeta: '{volts} V · {hours} h · {appliances}', heaviestMore: '{list} y {count} más', bank: 'Banco', inverter: 'Inversor', close: 'Cerrar',
    appliancesOnly: '{count} aparatos', appliancesAndUnits: '{count} aparatos ({units} unidades)', windowLabel: 'Horas de respaldo', hoursValueText: '{hours} horas', hoursValueTextOne: '1 hora', deltaSuffix: 'cambio desde tu edición', hourLess: 'Una hora menos', hourMore: 'Una hora más', hoursShort: '{hours} h',
    saved: 'Guardado', undo: 'Deshacer', allAppliances: 'Todos los aparatos',
    addApplianceSearch: 'Agregar un aparato', noSearchMatch: 'Nada coincide. Búscalo en Todos los aparatos o agrega el tuyo ahí.', alreadyOnList: '{name} ya está en tu lista',
    download: 'Descargar', format: 'Formato', include: 'Incluir', includeCount: '{count} de {total}', batteryDetails: 'Batería y motores', checksAllPass: 'Las {count} cumplen', preview: 'Vista previa del archivo', previewOpen: 'Ver en grande', previewTitle: 'Vista previa', previewPage: 'Página {page} de {pages}', previewImage: 'Toda la ficha en una sola imagen',
    fmtPdf: 'Ficha técnica (PDF)', fmtPdfHint: 'Para el instalador: primero las partes, luego el cuadro de cargas.', fmtPng: 'Imagen resumen (PNG)', fmtPngHint: 'La ficha en una sola imagen. Ideal para WhatsApp.',
    fmtCsv: 'Lista de partes (CSV)', fmtCsvHint: 'Se abre en Excel. Para cotizar con un proveedor. Usa las listas de aparatos y partes.',
    incSummary: 'Cifras resumen', incAppliances: 'Lista de aparatos', incParts: 'Lista de partes', incNotes: 'Supuestos', incRequester: 'Datos del solicitante',
    downloadPdf: 'Descargar PDF', downloadPng: 'Descargar imagen', downloadCsv: 'Descargar CSV', share: 'Compartir', making: 'Preparando el archivo…', downloadReady: 'Archivo listo. Descarga iniciada.',
    exportFailed: 'No se pudo crear el archivo. Inténtalo de nuevo.',
    sheetAttention: 'Leer antes de cotizar', sheetAttentionChecks: 'Verificaciones por resolver: {count}', sheetAttentionNotes: 'Notas: {count}', sheetNotes: 'Notas',
    sheetTitle: 'Kit de respaldo · ficha técnica', sheetEstimate: 'Estimación', date: 'Fecha', loadSchedule: 'Cuadro de cargas', appliance: 'Aparato', each: 'C/u', overHours: 'En {hours} h', total: 'Total', note: 'Nota',
    eachW: 'C/u (W)', runningWatts: 'En marcha (W)', whOver: 'Wh en {hours} h',
    q3: '¿Tienes espacio para paneles?', q3Help: 'Los paneles recargan la batería en los días de sol. Cuánto reponen depende del sol y del espacio. Puedes saltarte este paso y quedarte con un kit solo de baterías.',
    solarNo: 'No, solo baterías', solarNoHelp: 'Se recarga desde la red o un generador', solarYes: 'Sí, agregar paneles', solarYesHelp: 'Indica el espacio y luego elige los paneles',
    solarSkipped: 'Perfecto. El kit queda solo con baterías, recargadas desde la red o un generador. Puedes volver a este paso cuando quieras.',
    setPanels: 'Usar {panels}', setNoPanels: 'No usar paneles',
    spaceLabel: 'Espacio que tienes', spaceUnit: 'Unidad', unitM2: 'm²',
    unitFt2: 'ft²', unitAcreOne: 'acre', unitAcreMany: 'acres',
    unitHaOne: 'hectárea', unitHaMany: 'hectáreas', placeLabel: 'Dónde van los paneles',
    placeRoof: 'Techo', placeLand: 'Terreno', panelsLabel: 'Cuántos paneles',
    panelsLess: 'Menos paneles', panelsMore: 'Más paneles', aimsLabel: 'Qué define el número de paneles',
    aimBattery: 'Recargar la batería', aimDay: 'Cubrir el consumo de un día', aimRoof: 'Llenar el techo',
    aimLand: 'Llenar el terreno', aimBudget: 'Usar un presupuesto', budget: 'Presupuesto',
    pricePerW: 'Precio por vatio', budgetHint: 'Usa la misma moneda en los dos. Tu instalador puede decirte cuánto cuesta un vatio instalado.', budgetBuys: '{panels} a ese precio suman unos {cost}.',
    plannerRoof: 'Tu techo · toca para poner o quitar', plannerLand: 'Tu terreno · toca para poner o quitar', mapLabel: '{panels}, a escala sobre {space}',
    mapZoom: 'Acercamiento', zoomWhole: 'Todo el espacio', zoomPanels: 'Todos los paneles',
    zoomClose: 'De cerca', mapRoof: 'Tu techo, {space} · los paneles ocupan {used}', mapLand: 'Tu terreno, {space} · los paneles ocupan {used}',
    mapGrid: '{space} · cada cuadro es {square}', mapArray: '{panels} en {space}', mapSize: '{panels}, {w} × {h} m',
    mapPitch: 'Cancha de fútbol, para comparar', mapPanel: 'Un panel mide {size}, {w}', mapRows: '{m} m de fila a fila, para que no se den sombra',
    figPower: 'Potencia', figClearDay: 'Día despejado', figCloudy: '{wh} si nublado',
    figCover: 'Del consumo diario', figCoverTimes: 'Veces tu consumo', figRefill: 'Batería llena tras',
    refillInHours: '{hours} de sol', refillInDays: '{days} días de sol', refillSoon: 'Minutos de sol',
    sunHours: 'Horas de sol pleno al día', sunValueText: '{hours} horas de sol pleno al día', sunHint: 'Caracas promedia unas 4.8 h. Baja el valor si hay árboles que dan sombra o el techo no mira al sol.',
    noPanelsYet: 'Aún no hay paneles. Agrega algunos para ver cuánto aportan.',
    solarAssumptions: 'El 75% de lo que producen los paneles llega a la batería, sin sombra al mediodía. Un panel ocupa unos 3 m² en un techo, con pasillos, y 6.5 m² en un terreno.', solarPartsAdded: 'Tu kit suma los paneles, un controlador de carga MPPT con su cable y fusible a la batería, cable fotovoltaico, un seccionador de CC y la estructura.',
    solarPanelsSpec: '{w} monocristalino, {size}', solarPanelsNote: '{strings} · arreglo de {kw} · unos {m2} m² con pasillos',
    chargeControllerSpec: 'MPPT {amps} A · {voc} V máx. FV · banco de {volts} V', chargeControllerNote: '{chargeA} A hacia el banco a pleno sol · {stringVoc} V en circuito abierto por cadena',
    controllerBatterySpec: 'Fusible de {fuse} A clase {class} · {gauge} ({mm2} mm²) de cobre',
    controllerBatteryNote: 'Fusible de al menos 1.25 × el controlador de {amps} A · el cable soporta {ampacity} A tras la corrección, al aire libre · verifica que entre en los bornes del controlador · conéctalo del lado de la batería con su propio fusible',
    pvCableSpec: 'Cable solar de {mm2} mm² ({awg}), {length} m cada uno', pvCableNote: 'De los paneles al controlador · un par por cadena · terminales MC4',
    pvDisconnectSpec: 'Breaker de CC de {amps} A, 500 V', pvDisconnectNote: 'Entre los paneles y el controlador, accesible desde el suelo',
    mountingSpec: 'Rieles de aluminio y grapas para {panels}', mountingNote: 'Inclinación de 10° hacia el sur en el suelo o en techo plano; a ras en techo inclinado',
    fineSolar: ' La parte solar supone paneles de {w}, 75% de eficiencia de panel a batería y {sun} horas de sol pleno al día.',
    solarNotSized: 'De la parte solar, este kit no dimensiona la protección contra fallas a tierra y sobretensiones, la puesta a tierra, la ventana de voltaje del controlador ni la estructura que sostiene los paneles; las diseña un instalador calificado.',
    stringsOne: '1 cadena de {n} en serie', stringsMany: '{strings} cadenas de {n} en serie',
    average: 'Promedio', averageWatts: 'Promedio (W)', kind: 'Tipo',
    runsLabel: 'Funciona', dutyOf: '{name}: parte de cada hora que funciona', dutyOption: '{pct}% de cada hora', dutyTypical: '{pct}% · típico', dutyNonstop: '100% · no se apaga',
    rename: 'Renombrar', projectActions: 'Más acciones de {name}', stepLocked: 'Agrega al menos un aparato primero', stepGo: 'Paso {n}: {label}', 
    startsLabel: 'Motores que arrancan a la vez',
    startsOne: 'Uno a la vez', startsOneHelp: 'Lo típico: arranca el motor más grande mientras los demás funcionan.',
    startsTwo: 'Dos a la vez', startsTwoHelp: 'La nevera y el aire pueden arrancar en el mismo segundo.',
    startsAll: 'Todos a la vez', startsAllHelp: 'Todo arranca junto cuando se va la red.',
    cableRun: 'Tramo de cable', cableSummary: '{length} m · {ambient} °C · cable de {insulation} °C{bundled}', cableBundledShort: ' · agrupados',
    runLength: 'De la batería al inversor, un sentido', ambientLabel: 'Temperatura alrededor de los cables',
    ambient30: 'cuarto fresco', ambient40: 'garaje, cuarto de máquinas', ambient50: 'ático o caja al sol',
    bundledLabel: 'Los cables van en un mismo tubo o atados', bundledHelp: 'Factor de agrupamiento del cable principal: {factor}%',
    insulationLabel: 'Aislamiento del cable', insulation75: 'THW, cable de soldadura', insulation90: 'THHN, XHHW-2, cable de batería común',
    runtimeHardDay: '{hours} en un día duro', runtimeLightDay: '{hours} en un día ligero',
    checks: 'Verificaciones', incChecks: 'Verificaciones', checkPass: 'Cumple', checkWarn: 'Revisar', checkNote: 'Nota',
    checksAttentionOne: '1 verificación necesita atención', checksAttentionMany: '{count} verificaciones necesitan atención',
    checkSurge: 'Tamaño del inversor', checkSurgeOk: '{running} en marcha con un inversor de {inverter} · {peak} de potencia de arranque durante {seconds} s, dentro de su potencia pico supuesta de {rating}',
    checkSurgeOkMany: '{running} en marcha con {count} inversores de {unit} ({inverter} en total) · {peak} de potencia de arranque durante {seconds} s, dentro de su potencia pico supuesta de {rating}',
    checkSurgeOkNoStart: '{running} en marcha con un inversor de {inverter} · sin potencia de arranque adicional, dentro de su potencia pico supuesta de {rating}',
    checkSurgeOkManyNoStart: '{running} en marcha con {count} inversores de {unit} ({inverter} en total) · sin potencia de arranque adicional, dentro de su potencia pico supuesta de {rating}',
    checkConnected: 'Todo encendido a la vez consumiría {connected}. Eso casi nunca pasa en una casa, así que el inversor se calcula para {running}.',
    checkConnectedOver: 'Todo encendido a la vez consumiría {connected}, más que los {inverter} que da este inversor. Eso casi nunca pasa en una casa, así que se calcula para {running}: no uses todos los aparatos grandes al mismo tiempo.',
    checkSurgeContributors: '{running} en marcha + {list} arrancando',
    checkBatteryContinuous: 'Corriente continua de la batería', checkBatteryContinuousOk: 'El banco entrega {bankA} A continuos supuestos; el inversor toma hasta {needA} A',
    checkBatteryContinuousOkMany: 'El banco entrega {bankA} A continuos supuestos; los {count} inversores toman hasta {needA} A en total',
    checkBatteryPeak: 'Corriente pico de la batería', checkBatteryPeakOk: 'La corriente pico supuesta del banco, {bankA} A, cubre los {needA} A de arranque durante {seconds} s',
    checkBatteryPeakOkNoStart: 'La corriente pico supuesta del banco, {bankA} A, cubre los {needA} A que toma',
    checkParallel: 'Ramas en paralelo', checkParallelOk: '{parallel} en paralelo, dentro del límite supuesto de {max}', checkParallelSingle: 'Una sola rama, nada que balancear · límite supuesto de {max} en paralelo',
    checkFuse: 'Fusible', checkFuseOk: '{amps} A clase {class}: bajo los {ampacity} A del cable, {aic} kA de interrupción ante una corriente de cortocircuito estimada de {fault} A, arranque de {startA} A dentro de lo que aguanta',
    checkCable: 'Cable', checkCableOk: '{gauge} soporta {ampacity} A tras la corrección ({ambient} °C{bundled}) para {designA} A de diseño{perRun} · {runDrop}% de caída, {drop}% al arrancar',
    applianceOne: '{count} aparato', applianceOneAndUnits: '{count} aparato ({units} unidades)', yourList: 'Tu lista', rooms: 'Ambientes', searchResults: 'Resultados', restoreExample: 'Volver al ejemplo', listSum: '{appliances} · {w}',
    emptyListTitle: 'Tu lista está vacía', emptyListText: 'Elige un ambiente y agrega lo que debe seguir encendido, o vuelve al ejemplo para partir de una casa típica.',
    specStart: '{surge} al arrancar', specRuns: 'funciona {pct}% del tiempo', specBursts: 'funciona unos {min} min por hora', hourWordOne: 'hora', hourWordMany: 'horas',
    hoursShortCut: 'Un corte breve, de los que terminan antes de la noche.', hoursEvening: 'Una noche en casa, o una jornada en la oficina.',
    hoursNight: 'Toda la noche, del anochecer a la mañana.', hoursDay: 'Un día y una noche completos.', hoursTwoDays: 'Dos días sin la red.',
    hoursThreeDays: 'Hasta tres días, para apagones largos.', needLabel: 'que debe guardar la batería',
    startsNote: 'Potencia de arranque con esta opción: {w}. El inversor debe soportarlo por un momento.',
    cableHelp: 'Esto define qué tan grueso debe ser el cable de batería de tu kit. Más calor, más distancia y cables agrupados piden un cable más grueso.',
    kitTitle: 'Esto es lo que hace falta', changeVoltage: 'Cambiar el voltaje del banco', refilledBy: '{panels} la recargan en los días de sol.', refilledByOne: '{panels} la recarga en los días de sol.',
    changeAppliances: 'Cambiar aparatos', changePanels: 'Cambiar paneles', partsCountOne: '{count} parte', partsCountMany: '{count} partes', qtyShort: 'Cant.',
    batterySide: 'Lado de la batería', batterySideNote: 'Guarda la energía y la convierte en corriente para usar', solarSide: 'Lado solar',
    solarSideNote: 'Recarga la batería con el sol', 
    howCounted: 'Cómo se calcula',
    railTitle: 'Tu kit hasta ahora', coversOne: 'Cubre la hora que pediste.', coversMany: 'Cubre las {hours} horas que pediste.', shortOne: 'No llega a la hora que pediste.',
    shortMany: 'No llega a las {hours} horas que pediste.', askedFor: 'Pediste {hours}', runtimeStatus: 'Unas {runtime} de autonomía. {verdict}', noLoadTitle: 'Aún sin carga',
    noLoadText: 'Agrega al menos un aparato para ver cuánto dura la batería.', railBattery: 'Batería', railVoltage: 'Voltaje', railBackup: 'Respaldo', railSolar: 'Solar', none: 'Ninguno',
    measureTitle: '¿Mediste el consumo de tu casa?', measureHelp: 'Escribe los voltios y amperios de tu medidor en lugar de elegir aparatos.',
    measureWires: 'Cables con corriente que llegan a tu casa', measureTwo: 'Dos cables · 240 V', measureOne: 'Un cable · 120 V',
    measureTwoHint: 'Mide los amperios de cada cable con corriente por separado. Si los dos marcan igual, escribe ese número dos veces.', measureOneHint: 'Mide los amperios del único cable con corriente que alimenta la casa.',
    measureVoltsTwo: 'Voltios entre los cables', measureAmps1: 'Amperios del cable 1', measureAmps2: 'Amperios del cable 2', measureStart: 'Máximo de amperios al arrancar (opcional)',
    measureShare: 'En promedio, tu casa usa', measureShareAll: 'Todo esto, todo el tiempo', measureShareSome: 'El {pct}% de esto', measureShareHint: 'Esto define la batería. Si mediste en el momento de más consumo, elige un porcentaje menor.',
    measureTotal: 'Son {w} en marcha, {average} en promedio.', measureKeep: 'Contar también mi lista: {appliances}. Estaba apagada cuando medí.',
    measureUse: 'Usar esta medición', measureUpdate: 'Actualizar la medición', measureUsed: 'Tu kit ahora usa {name}.',
    errReadVolts: 'Escribe los voltios que mediste, de {min} a {max}.', errReadAmps: 'Escribe los amperios que mediste en este cable.', errReadBig: 'Esta medición pasa de {maxW} W, lo máximo que este kit puede dimensionar.',
    errReadStart: 'Los amperios de arranque deben ser al menos los que mediste, y hasta {maxSurge} W en total.',
    measuredLoad: 'un consumo medido', measuredPlus: 'un consumo medido + {appliances}',
    step2SummaryMeasured: 'Tu kit cuenta {appliances}: {running} en marcha y unos {load} en {hours}. Las pérdidas del inversor y el {dod}% aprovechable de una batería lo llevan a {need}. El kit lleva {batteries} de {unit}.',
    downloadKit: 'Descargar el kit', nextLocked: 'Agrega un aparato primero: el kit se dimensiona con lo que consume.', openProjects: '{name}. Proyectos · {count}',
  },
  categories: { All: 'Todos', Kitchen: 'Cocina', Living: 'Sala', Climate: 'Clima', 'Air conditioning': 'Aire acondicionado', Work: 'Trabajo', Utility: 'Servicios', Security: 'Seguridad', Personal: 'Personal', Custom: 'Personalizados' },
  chemistries: { lifepo4: 'litio LiFePO₄', agm: 'plomo-ácido AGM' },
  voltageHints: { 12: 'Sistemas pequeños hasta ~2 kW', 24: 'Medianos, hasta ~5 kW', 36: 'Poco común; bancos de carrito de golf', 48: 'Casa completa, 3 kW o más' },
  warnings: {
    inverterVoltage: (p) => `Los inversores de ${p.unitW?.toLocaleString('es-419')} W normalmente son de ${p.voltsList} V. Cambia el voltaje del banco o reduce la carga.`,
    highCurrent: (p) => `${p.amps?.toLocaleString('es-419')} A ${isSet(p) ? 'hacia cada inversor' : 'en el lado de CC'} a ${p.volts} V es difícil de cablear con seguridad${p.nextVolts ? `. Considera ${p.nextVolts} V.` : '.'}`,
    parallelStrings: (p) => `${p.strings} ramas en paralelo se desbalancean. Prefiere unidades más grandes o un voltaje mayor.`,
    homeUse: (p) => `${p.itemName}. ${p.isPeakGuessed ? 'Es la hora de más consumo, no el momento más alto: dentro de una hora la potencia puede subir muy por encima de su promedio. Averigua los vatios máximos de tu casa antes de comprar el inversor.' : 'Un motor al arrancar puede pasar de eso por unos segundos y pedir un inversor más grande.'}`,
    homeReading: (p) => `${p.itemName}. Es un solo momento en el medidor: lo que estaba apagado no cuenta.${p.hasStart ? '' : ' No indicaste los amperios de arranque, así que un motor al arrancar puede pedir un inversor más grande.'}${p.wireW ? ` Un cable necesita ${p.wireW.toLocaleString('es-419')} W, más de la mitad del inversor de ${p.inverterW?.toLocaleString('es-419')} W. Muchos inversores de fase partida dan solo la mitad a cada cable, así que revísalo con tu instalador.` : ''}`,
    dominantLoad: (p) => `${p.itemName} es el ${p.sharePct}% de la energía. Quitarlo es la forma más barata de reducir el banco.`,
    splitPhase: (p) => `${p.itemName} normalmente funciona a 240 V. Necesitas un inversor de fase partida (240 V) o dos unidades acopladas.`,
    lockedRotor: (p) => `${p.itemName}: la potencia de arranque es una estimación y la placa puede indicar más amperios de rotor bloqueado. Compara amperios de rotor bloqueado × voltios con la potencia pico del inversor, o instala un arrancador suave.`,
    inverterUndersized: (p) => {
      const [inverter, unit, running] = [p.inverterW ?? 0, p.unitW ?? 0, p.runningW ?? 0].map((n) => n.toLocaleString('es-419'))
      const isUnder = (p.inverterW ?? 0) < (p.runningW ?? 0)
      // A set is already the most the list can put in parallel, so the advice no longer points there.
      if (isSet(p)) {
        const advice = 'Reduce la carga o pregunta a un instalador por un sistema hecho para ella.'
        const set = `Los ${p.inverters} inversores de ${unit} W en paralelo (${inverter} W)`
        return isUnder
          ? `${set} son menores que la carga en marcha de ${running} W y no pueden sostenerla. ${advice}`
          : `${set} dejan ${p.headroomPct}% de margen sobre la carga en marcha de ${running} W; este kit prevé ${p.needPct}%. ${advice}`
      }
      const advice = 'Reduce la carga o pregunta a un instalador por un inversor mayor o por equipos hechos para trabajar en paralelo.'
      return isUnder
        ? `El inversor de ${inverter} W es menor que la carga en marcha de ${running} W y no puede sostenerla. ${advice}`
        : `El inversor de ${inverter} W deja ${p.headroomPct}% de margen sobre la carga en marcha de ${running} W; este kit prevé ${p.needPct}%. ${advice}`
    },
    surgeDuration: (p) => {
      const start = `Una potencia de arranque de ${p.surgeW?.toLocaleString('es-419')} W`
      const [rated, surge] = [p.ratedW, p.inverterSurgeW].map((n) => n?.toLocaleString('es-419'))
      // A set is already the most the list can put in parallel, so the advice no longer offers a bigger inverter.
      if (isSet(p)) {
        const set = `de los ${p.inverters} inversores de ${p.unitW?.toLocaleString('es-419')} W`
        const reason = p.tooLong
          ? `${start} durante ${p.seconds} s dura más que la potencia pico ${set}; juntos solo sostienen ${rated} W ese tiempo.`
          : `${start} supera los ${surge} W de potencia pico ${set} juntos.`
        return `${reason} Deja que arranquen menos motores a la vez.`
      }
      const inverter = `del inversor de ${p.inverterW?.toLocaleString('es-419')} W`
      const reason = p.tooLong
        ? `${start} durante ${p.seconds} s dura más que la potencia pico ${inverter}; solo sostiene ${rated} W ese tiempo.`
        : `${start} supera los ${surge} W de potencia pico ${inverter}.`
      return `${reason} Elige un inversor mayor o deja que arranquen menos motores a la vez.`
    },
    bankDischarge: (p) => `${isSet(p) ? `Los ${p.inverters} inversores toman hasta ${p.needA?.toLocaleString('es-419')} A en total` : `El inversor toma hasta ${p.needA?.toLocaleString('es-419')} A`} a plena carga; ${p.strings} × ${p.unitLabel} permite ${p.maxA?.toLocaleString('es-419')} A continuos y ${hasBms(p) ? 'su BMS cortaría' : NO_BMS}. Elige una unidad mayor o más voltaje.`,
    bankPeak: (p) => {
      const peak = `${p.maxA?.toLocaleString('es-419')} A de corriente pico`
      const limit = hasBms(p) ? `el BMS del banco permite ${peak} y podría apagarse` : `el banco permite ${peak} y ${NO_BMS}`
      return `El arranque exige ${p.needA?.toLocaleString('es-419')} A durante ${p.seconds} s; ${limit}. Deja que arranquen menos motores a la vez o agrega una rama.`
    },
    fuseAboveBank: (p) => {
      const fuse = `${(p.count ?? 1) > 1 ? 'un' : 'el'} fusible`
      const overload = hasBms(p) ? `cortaría el BMS y no ${fuse} en una sobrecarga` : `una sobrecarga forzaría las baterías antes de que se queme ${fuse}`
      const source = p.conductor === 'stringLeads' ? 'una rama' : 'el banco'
      return `${(p.count ?? 1) > 1 ? `Los ${p.count} fusibles de ${p.fuseA} A están dimensionados` : `El fusible de ${p.fuseA} A${onLead(p)} está dimensionado`} para más de los ${p.maxA?.toLocaleString('es-419')} A que ${source} puede entregar, así que ${overload}. Elige un banco que entregue más.`
    },
    fuseAboveCable: (p) => {
      const maxA = p.maxA?.toLocaleString('es-419')
      const way = 'Sube el voltaje o reduce la carga.'
      if (p.conductor === 'stringLeads') return `Ni el cable más grueso soporta más de ${maxA} A, menos que el fusible de ${p.fuseA} A${onLead(p)}. ${way}`
      if ((p.count ?? 1) === 1) return `El cable más grueso solo soporta ${maxA} A, menos que el fusible de ${p.fuseA} A que necesita. ${way}`
      return `Ni ${p.count} tramos del cable más grueso soportan más de ${maxA} A cada uno, menos que el fusible de ${p.fuseA} A que necesitan. ${way}`
    },
    fuseSurge: (p) => `El arranque pasa ${p.surgeA?.toLocaleString('es-419')} A por un fusible de ${p.fuseA} A${onLead(p)} durante ${p.seconds} s; puede quemarse en un arranque normal.`,
    fuseInterrupt: (p) => p.conductor === 'stringLeads'
      ? `Una batería en corto puede entregar una corriente estimada de ${p.shortCircuitA?.toLocaleString('es-419')} A, más que los ${p.aicA?.toLocaleString('es-419')} A de interrupción del fusible${onLead(p)}. Usa un fusible con esa capacidad.`
      : `Un banco en corto puede entregar una corriente estimada de ${p.shortCircuitA?.toLocaleString('es-419')} A, más que los ${p.aicA?.toLocaleString('es-419')} A de interrupción del fusible. Usa un fusible con esa capacidad o menos ramas.`,
    fuseVoltage: (p) => `El fusible de ${p.fuseA} A${onLead(p)} solo está clasificado para ${p.maxVdc} V CC, y un banco de ${p.volts} V necesita ${p.needVdc} V CC o más: podría no cortar una falla. Usa un fusible clasificado para al menos ${p.needVdc} V CC.`,
    cableDrop: (p) => `El cable cae ${p.dropPct}% a plena carga, más del ${p.maxDropPct}% previsto, aun con el calibre más grueso. Acorta el tramo o elige un voltaje de banco mayor.`,
    startupDrop: (p) => `El cable cae ${p.dropPct}% con la corriente de arranque; el inversor puede apagarse cuando arranque un motor. Acorta el tramo o sube un calibre.`,
    cableAmbient: (p) => `Ningún cable de la tabla está clasificado para aire a ${p.ambientC} °C. Lleva el tramo a un lugar más fresco.`,
    cableUndersized: (p) => `El ${p.gauge} para ${CONDUCTORS[p.conductor!]} solo soporta ${p.maxA?.toLocaleString('es-419')} A tras la corrección, menos que la corriente de diseño de ${p.needA?.toLocaleString('es-419')} A de cada cable. ${cableRemedy(p)}`,
    missingAppliances: (p) => p.count === 1
      ? 'No se pudo cargar 1 aparato de este proyecto, así que este kit lo deja fuera. Recarga en un minuto; si sigue faltando, agrégalo de nuevo.'
      : `No se pudieron cargar ${p.count} aparatos de este proyecto, así que este kit los deja fuera. Recarga en un minuto; si siguen faltando, agrégalos de nuevo.`,
    solarBeyondKit: (p) => `Esto es más grande que un kit. La lista de partes llega a ${p.fit} paneles, así que deja fuera la parte solar. La distribución y la potencia de aquí siguen valiendo, y un ingeniero diseña el resto. Tu lista sola necesita ${p.need} paneles.`,
    roofLimited: (p) => `En tu espacio caben ${p.fit} paneles; con ${p.need} el banco se recargaría en un día despejado. Igual se recarga en más días de sol.`,
    stringTooShort: (p) => {
      const fits = `en el espacio ${p.fit === 1 ? 'cabe' : 'caben'} solo ${p.fit}`
      return p.volts === 36
        ? `A 36 V un panel es marginal: en un día caluroso no alcanza el voltaje al que carga el controlador, y ${fits}. Este kit no lleva paneles; haz espacio para ${p.count} en serie.`
        : `Una cadena necesita al menos ${p.count} paneles en serie para cargar un banco de ${p.volts} V, y ${fits}. Este kit no lleva paneles; haz espacio para ${p.count} o más.`
    },
  },
  parts: { inverter: 'Inversor', batteries: 'Baterías', mainCable: 'Cable principal', interconnects: 'Interconexiones', stringLeads: 'Cables de rama', fuse: 'Fusible', stringFuses: 'Fusibles por rama', solarPanels: 'Paneles solares', chargeController: 'Controlador de carga', controllerBattery: 'Controlador a batería: cable y fusible', pvCable: 'Cable fotovoltaico', pvDisconnect: 'Seccionador FV', mounting: 'Estructura'  },
  kinds: { measured: 'Medido', continuous: 'Siempre encendidos', cycling: 'Encienden y apagan', momentary: 'Ráfagas cortas' },
  parallelNotes: {
    sameModelAge: 'Mismo modelo y edad en cada rama',
    equalLeadsOrBusbar: 'Cables de igual largo a las barras colectoras',
    stringFuses: 'Un fusible en cada rama',
    bmsComms: 'BMS enlazados (CAN o RS485) para que repartan la carga',
  },
  inverterNotes: {
    builtForParallel: 'Mismo modelo, hechos y enlazados para trabajar en paralelo',
    ownRunAndFuse: 'Cada uno con sus propios cables con fusible, de igual largo, desde las barras colectoras',
  },
  privacy: {
    title: 'Privacidad',
    updated: 'Última actualización: {date}',
    sections: [
      { heading: 'Qué guardamos', body: 'Tu correo y tu nombre y, si inicias sesión con Google, el identificador de tu cuenta de Google. También guardamos los proyectos que guardes: aparatos, horas, voltaje y elección de baterías y, si los añades, los datos del solicitante para la ficha (nombre, número de documento, teléfono, correo y dirección). Los clientes que guardas con "Guardar en mis clientes", y un formulario de cliente que cerraste sin guardar, se quedan solo en este navegador. Si subes cotizaciones de instaladores, guardamos los archivos y los precios y componentes que leemos de ellos.' },
      { heading: 'Para qué', body: 'Para iniciar tu sesión y mantener tus proyectos en todos tus dispositivos. Si subes cotizaciones de instaladores, también las leemos para compararlas con tu kit (mira Cotizaciones más abajo).' },
      { heading: 'Con quién lo compartimos', body: 'No vendemos ni compartimos tus datos, salvo con los proveedores que hacen funcionar la app: Vercel y Neon para el alojamiento y la base de datos y OpenAI, para leer las cotizaciones de instaladores que subas y los mensajes que envíes al asistente de la casa (mira Cotizaciones y Asistente de la casa más abajo).' },
      { heading: 'Cotizaciones', body: 'Si subes cotizaciones de instaladores, guardamos los archivos de forma privada en Vercel y enviamos cada uno a OpenAI para leer sus precios y componentes, enviándolo de nuevo si falla una lectura o lo reintentas. OpenAI no entrena con los datos enviados a través de su API. OpenAI puede conservar cada archivo que le enviamos hasta 30 días para detectar abusos, o más tiempo si la ley lo exige o hace falta para evitar daños. Guardamos cuántas cotizaciones subes cada mes para aplicar el límite mensual; ese recuento se mantiene aunque borres una cotización. Al eliminar una cotización, o el proyecto al que pertenece, se elimina el archivo.' },
      { heading: 'Asistente de la casa', body: 'Cuando envías un mensaje al asistente de la casa, enviamos a OpenAI tus palabras y la foto o la tabla de consumo que agregues, junto con los aparatos, las horas y los paneles que ya tiene el proyecto abierto. No guardamos el mensaje, la foto ni la tabla: solo los cambios que hacen en tu proyecto y cuántos mensajes envías por día y por minuto, para aplicar los límites. OpenAI no entrena con los datos enviados a través de su API, y puede conservar un mensaje hasta 30 días para detectar abusos, o más tiempo si la ley lo exige o hace falta para evitar daños. Si hablas, tu navegador convierte tu voz en texto y puede usar para ello el servicio de su fabricante, como el de Google en Chrome o el de Apple en Safari. Nunca recibimos el sonido.' },
      { heading: 'Datos de Google', body: 'Solo pedimos tu perfil básico (nombre y correo). No accedemos a Gmail, Drive ni a nada más de tu cuenta de Google.' },
      { heading: 'Cookies', body: 'Una cookie de sesión para iniciar sesión y una de idioma. Sin anuncios ni rastreo.' },
      { heading: 'Borrar tus datos', body: 'Escribe a {email} y borraremos tu cuenta y tus proyectos.' },
    ],
  },
  terms: {
    title: 'Términos de uso',
    updated: 'Última actualización: {date}',
    sections: [
      { heading: 'Qué es esto', body: 'Solar Dimension estima el inversor, las baterías, los cables y los fusibles de un sistema de respaldo a partir de los aparatos y las horas que indiques. Es de uso gratuito.' },
      { heading: 'Estimaciones, no un plan de instalación', body: 'Los resultados son estimaciones basadas en consumos típicos de los aparatos y en los supuestos que se muestran en la página del kit. Pide a un electricista matriculado que revise el diseño según la normativa eléctrica local antes de comprar o instalar nada. Las baterías y el cableado de corriente continua pueden causar incendios o lesiones si se instalan mal.' },
      { heading: 'Sin garantía', body: 'La app se ofrece "tal cual", sin garantías de ningún tipo. No garantizamos que los resultados sean exactos, completos o adecuados para tu caso.' },
      { heading: 'Limitación de responsabilidad', body: 'En la medida en que la ley lo permita, no somos responsables de ninguna pérdida o daño derivado del uso de la app o de confiar en sus resultados.' },
      { heading: 'Tu cuenta', body: 'Mantén tu contraseña en privado. Puedes pedirnos que borremos tu cuenta en cualquier momento (ver Privacidad).' },
      { heading: 'Cambios', body: 'Podemos actualizar estos términos. La fecha de arriba indica la versión vigente.' },
      { heading: 'Contacto', body: '{email}' },
    ],
  },
  glossary: {
    title: 'Glosario',
    entries: [
      { term: 'Vatios en marcha', body: 'Lo que consume un aparato mientras funciona. Definen cuánta energía debe guardar la batería.' },
      { term: 'Carga en marcha', body: 'Lo máximo que tus aparatos pueden consumir en un mismo momento, según lo probable. Una lista larga casi nunca está toda encendida, así que puede ser menos que la suma de los vatios en marcha.' },
      { term: 'Potencia de arranque', body: 'La potencia extra que toma un motor o un compresor para arrancar, durante unos segundos como mucho. Define el tamaño del inversor.' },
      { term: 'Potencia pico', body: 'Lo que el inversor puede dar durante unos segundos por encima de sus vatios continuos, para cubrir la potencia de arranque.' },
      { term: 'Inversor', body: 'El equipo que convierte la corriente continua de la batería en la corriente alterna que usan tus aparatos. No es el aire acondicionado inverter, que tiene un compresor de velocidad variable y arranca suave.' },
      { term: 'Banco de baterías', body: 'Todas las baterías del kit, conectadas para trabajar como una sola.' },
      { term: 'Profundidad de descarga', body: 'La parte de la energía del banco que el kit prevé usar antes de recargar. Usar menos que el total alarga la vida de las baterías.' },
      { term: 'En serie y en paralelo', body: 'En serie, las baterías se unen de positivo a negativo y sus voltajes se suman. En paralelo, positivo con positivo, y se suman su capacidad y su corriente.' },
      { term: 'BMS', body: 'Sistema de gestión de batería: el circuito de una batería de litio que la desconecta antes de que se recaliente, se sobrecargue o entregue más corriente de la que puede.' },
      { term: 'Capacidad de interrupción del fusible', body: 'La mayor corriente de cortocircuito que un fusible puede cortar con seguridad. Un banco de baterías puede dar miles de amperios en un corto, así que el fusible debe estar clasificado para eso.' },
      { term: 'Caída de voltaje', body: 'El voltaje que pierde un cable cuando pasa corriente por él. Si cae demasiado, se desperdicia energía y el inversor puede apagarse cuando arranca un motor.' },
      { term: 'Día duro y día ligero', body: 'El rango bajo la autonomía. En un día ligero, los aparatos que se encienden y apagan funcionan el {lightDuty}% de su tiempo típico y el inversor tiene {lightEff}% de eficiencia. En un día duro funcionan el {hardDuty}% de ese tiempo, sin pasar de la hora completa, los televisores, las luces y las computadoras no se apagan, cada aire acondicionado funciona el {hardAc}% de cada hora y el inversor tiene {hardEff}% de eficiencia.' },
    ],
  },
  quotes: quotesEs,
  requester: requesterEs,
  house: houseEs,
  quoteItems: quoteItemsEs,
  quoteItemsInline: quoteItemsInlineEs,
  quoteItemsShort: quoteItemsShortEs,
  quoteItemsList: quoteItemsListEs,
}
