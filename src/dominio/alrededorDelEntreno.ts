// Qué comer antes y después de entrenar (lo pediste el 26/10), con lo que comes y cómo dormís: una
// línea en la comida que toca, nunca un aviso. Las reglas, los números y sus fuentes están en
// spec/entreno.md (ACSM/AND/DC 2016; Kerksick 2017; Jäger 2017; Morton 2018; Schoenfeld y Aragon
// 2013 y 2018; Gardiner 2023). Sin culpa: nada de compensar, quemar ni ganarse la comida, y con
// «sin déficit» no aparece nada.

import type { Comida } from './comidas';
import { deportesDe, sesionesDeUnDia, tipoDeSesion, type Deporte, type PartidoDicho, type SesionDicha } from './cuestionario';
import { diaDeLaSemana, diasEntre, minutosEnElDia, type ClaveDia, type DiaSemana } from './fechas';
import type { Macros } from './metas';
import { DIAS_PARA_ACOMODARSE } from './recordatorios';
import { sueles, type Registro } from './registros';
import type { Carrera } from './segunElDeporte';

/** Lo suave (yoga, estirar, caminar un rato) no cambia lo que se come. */
export type TipoDeSesion = 'fuerza' | 'resistencia' | 'mixta' | 'suave';

/** Una sesión del día, en minutos desde la medianoche. */
/** `hecha`: se sabe que entrenaste (Salud, Ascent o el hábito de entrenar marcado); si no, es la prevista. */
export type Sesion = { inicio: number; minutos: number; tipo: TipoDeSesion; seriesPorMusculo?: number; hecha?: boolean };

export type Principal = Exclude<Comida, 'snack'>;

/**
 * Cuándo entrenás, puesto a mano en Perfil: qué días, a qué hora, cuánto dura y de qué tipo. `viaje` es
 * cuánto tardás en llegar al gimnasio, en minutos: los avisos de antes cuentan desde que salís (loQueConviene.ts).
 */
export type Entreno = {
  dias: DiaSemana[]; hora: number; minutos: number; tipo: Exclude<TipoDeSesion, 'suave'>; viaje?: number;
  /**
   * Lo del cuestionario nuevo (cuestionario.ts, deportesDe): los deportes, la sesión de cada uno, el partido y la
   * categoría de peso. Los de arriba son el horario de los avisos que sale de ahí (horarioDeLosAvisos).
   */
  tipos?: Deporte[];
  sesiones?: SesionDicha[];
  partidos?: PartidoDicho | null;
  categoriaDePeso?: boolean | null;
  /** La próxima carrera, de Perfil › Entrenamiento: dos días antes de una larga, su aviso (loQueConviene.ts). */
  carrera?: Carrera | null;
};

/**
 * Las sesiones de un día, por la hora. Con los deportes del cuestionario, la de cada uno que toca ese día: puede
 * haber dos (las pesas a la mañana y el partido a la noche), mientras el horario siga siendo el que salió de ellas
 * (deportesDe); si se cambió a mano en Perfil, o es el horario de antes, la del horario.
 */
export function sesionesDelDia(entreno: Entreno | null, dia: ClaveDia): Sesion[] {
  if (!entreno || !entreno.dias.includes(diaDeLaSemana(dia))) return [];
  // «Mixta» puesta a mano no dice qué deportes son (deportesDe calla), pero el horario vale igual.
  const deCadaDeporte = sesionesDeUnDia(deportesDe(entreno), diaDeLaSemana(dia));
  if (!deCadaDeporte.length) return [{ inicio: entreno.hora, minutos: entreno.minutos, tipo: entreno.tipo }];
  return deCadaDeporte.map((s) => ({ inicio: s.hora, minutos: s.minutos, tipo: tipoDeSesion([s.tipo]) ?? entreno.tipo }));
}

/** Una de las sesiones de un día de Ascent: cuándo empezó (ISO) y lo que duró (0 si no se terminó o duró menos de 5 minutos). */
export type CadaSesion = { inicio: string; minutos: number };
/**
 * Un día de Ascent como llega: lo que duró y, con cronómetro, cuándo empezó (ISO), las sesiones juntas; con dos o más ese
 * día, cada una (`porSesion`, desde 0024_cada_sesion_del_dia.sql).
 */
export type SesionDeAscentConHora = { fecha: ClaveDia; minutos: number; inicio?: string; porSesion?: readonly CadaSesion[] };
/** Lo que se mira de Ascent para saber cuándo sueles ir: las últimas 4 semanas, con al menos 3 sesiones. */
const DIAS_DE_ASCENT = 28;
const SESIONES_PARA_SABER = 3;
/** Más que esto es un cronómetro olvidado: no dice a qué hora sueles empezar ni cuánto tardas. */
const SESION_LARGA = 240;
const conHora = (s: SesionDeAscentConHora): s is SesionDeAscentConHora & { inicio: string } => !!s.inicio && s.minutos > 0 && s.minutos <= SESION_LARGA;

const mediana = (xs: readonly number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};
/** Las sesiones de ese día en Ascent, cada una con su hora (lo pediste el 9/12/2026): ya fuiste. Sin cronómetro, no se sabe la hora. */
function hechasEnAscent(sesiones: readonly SesionDeAscentConHora[], dia: ClaveDia): Sesion[] {
  const d = sesiones.find((x) => x.fecha === dia);
  const cada: SesionDeAscentConHora[] = d?.porSesion?.length ? d.porSesion.map((x) => ({ ...x, fecha: dia })) : d ? [d] : [];
  return cada.filter(conHora).map((s) => ({ inicio: minutosEnElDia(new Date(s.inicio), dia), minutos: s.minutos, tipo: 'fuerza', hecha: true }));
}

/**
 * Con Ascent vinculada (lo pediste el 8/12/2026), las pesas de un día salen de lo que haces de verdad y no del horario del
 * cuestionario: el día que ya fuiste, esas sesiones, cada una a su hora y con lo que duró; si no, los días de la semana en que fuiste
 * al menos 2 de las últimas 4 semanas (y el día que fuiste sin cronómetro), a la hora en que sueles empezar esos días y
 * con lo que sueles tardar (las medianas; sin cronómetro esos días, las de todos). Los otros deportes del horario siguen,
 * menos la «mixta» puesta a mano, que no dice qué es y suele ser el gimnasio. Con menos de 3 sesiones en esas semanas, o
 * ninguna con cronómetro, el horario de Perfil.
 */
export function sesionesConAscent(entreno: Entreno | null, dia: ClaveDia, gimnasio: { sesiones: readonly SesionDeAscentConHora[] } | null | undefined, hoy: ClaveDia): Sesion[] {
  const delHorario = sesionesDelDia(entreno, dia);
  if (!gimnasio) return delHorario;
  const aMano = !deportesDe(entreno);
  const otras = delHorario.filter((s) => s.tipo !== 'fuerza' && !(aMano && s.tipo === 'mixta'));
  const conPesas = (...pesas: Sesion[]) => [...otras, ...pesas].sort((a, b) => a.inicio - b.inicio);
  const hechas = hechasEnAscent(gimnasio.sesiones, dia);
  if (hechas.length) return conPesas(...hechas);
  const recientes = gimnasio.sesiones.filter((s) => s.minutos > 0 && s.fecha < hoy && diasEntre(s.fecha, hoy) <= DIAS_DE_ASCENT);
  const cronometradas = recientes.filter(conHora);
  // Fuiste ese día sin cronómetro (o lo olvidaste): la de siempre, pero hecha.
  const fuiste = gimnasio.sesiones.some((s) => s.fecha === dia && s.minutos > 0);
  const deAscent = (s: Sesion): Sesion => (fuiste && (s.tipo === 'fuerza' || (aMano && s.tipo === 'mixta')) ? { ...s, hecha: true } : s);
  if (recientes.length < SESIONES_PARA_SABER || !cronometradas.length) return delHorario.map(deAscent);
  const eseDia = recientes.filter((s) => diaDeLaSemana(s.fecha) === diaDeLaSemana(dia));
  if (!fuiste && new Set(eseDia.map((s) => s.fecha)).size < 2) return otras;
  const deLaHora = eseDia.some(conHora) ? eseDia.filter(conHora) : cronometradas;
  return conPesas({ inicio: aCinco(mediana(deLaHora.map((s) => minutosEnElDia(new Date(s.inicio), s.fecha)))), minutos: aCinco(mediana(deLaHora.map((s) => s.minutos))), tipo: 'fuerza', ...(fuiste ? { hecha: true } : {}) });
}

/** Cuándo terminaste de entrenar ese día según Ascent (con dos sesiones, la última), en minutos desde la medianoche; sin sesión con hora, null. */
export function terminasteEnAscent(gimnasio: { sesiones: readonly SesionDeAscentConHora[] } | null | undefined, dia: ClaveDia): number | null {
  const hechas = gimnasio ? hechasEnAscent(gimnasio.sesiones, dia) : [];
  return hechas.length ? Math.max(...hechas.map((s) => s.inicio + s.minutos)) : null;
}

/**
 * Las comidas que se suelen anotar, para esto y para lo que falta (loQueFalta.ts): con merienda en al menos 4
 * de cada 10 días anotados de las dos últimas semanas, cuatro. Sin lo planificado, lo borrado ni lo de hoy. Con
 * `tuDia` (las horas de tu día del cuestionario), mientras lo anotado no alcanza para saberlo (menos de
 * DIAS_PARA_ACOMODARSE días, como las horas de comer), lo de tu día: la merienda con hora cuenta, «No suelo» no.
 */
export function comidasHabituales(registros: Iterable<{ dia: ClaveDia; comida: Comida; planificado: boolean; borrado?: true }>, hoy: ClaveDia, tuDia?: { merienda?: number | null } | null): 3 | 4 {
  const recientes = [...registros].filter((r) => !r.borrado && !r.planificado && diasEntre(r.dia, hoy) > 0 && diasEntre(r.dia, hoy) <= 14);
  const dias = new Set(recientes.map((r) => r.dia)).size;
  if (tuDia && dias < DIAS_PARA_ACOMODARSE) return tuDia.merienda != null ? 4 : 3;
  const conMerienda = new Set(recientes.filter((r) => r.comida === 'merienda').map((r) => r.dia)).size;
  return dias > 0 && conMerienda / dias >= 0.4 ? 4 : 3;
}

export type Contexto = {
  /** Ahora, en minutos desde la medianoche. */
  ahora: number;
  sesiones: readonly Sesion[];
  /** La hora de cada comida: la del horario, la de siempre o la típica. */
  horaDeComida: Record<Principal, number>;
  /** Lo anotado hoy de cada comida: cuándo (la primera vez; del snack, la última) y lo que suma. */
  anotado: Partial<Record<Comida, { hora: number; proteina: number; kcal: number }>>;
  /** Las comidas que hoy no cuentan como comidas salvo anotadas: las que no sueles hacer y, con «Voy directo al almuerzo», el desayuno. */
  noCome?: readonly Principal[];
  /** La meta del día y lo comido hasta ahora. */
  meta: Macros;
  comido: Macros;
  /** Las comidas que se suelen anotar: con merienda, cuatro. */
  comidasHabituales: 3 | 4;
  pesoKg: number | null;
  edad: number;
  /** A qué hora se despierta y se duerme (lo de siempre), en minutos desde la medianoche; la noche puede pasar de 1440. */
  despertar: number | null;
  dormir: number | null;
  /**
   * A qué hora ir a la cama (horasDeSueno, en avisos.ts): el corte del café cuenta desde acá, como en los
   * estudios. Sin saberla, desde la hora de dormirse.
   */
  acostarse?: number | null;
  /** Cuánta cafeína se toma de una vez, en mg, si se anotó seguido; si no, null. */
  cafeinaPorToma: number | null;
  /** Con «sin déficit» (un cuidado de salud), nada de esto aparece. */
  sinDeficit: boolean;
};

export type Clase = 'comerAntes' | 'durante' | 'despues' | 'despuesPronto' | 'reponer' | 'antesDeDormir' | 'nocheCorta';

/** Lo que se dice en una comida, en gramos de a 5; sin peso, a veces sin número. */
export type Linea = {
  comida: Comida;
  clase: Clase;
  /** La hora de la sesión de la que habla, en minutos. */
  hora: number;
  proteina?: number;
  carbohidratos?: number;
  /** Para lo de más de 90 minutos: cuánto llevar por hora. */
  durantePorHora?: [number, number];
  /** El café, antes de esta hora: después le quita al sueño. */
  cafeinaHasta?: number;
  /** En la noche corta: cuánto se durmió, en minutos. */
  dormido?: number;
  /** Para comer antes: algo que sueles comer (ideaParaAntes), si lo hay. */
  idea?: string;
};

/** La primera comida hasta 4 h después del final es la de después. */
export const POSTERIOR_HASTA = 240;
/** Más que esto entre la comida de antes y la de después, la proteína conviene pronto (6 h si la de antes fue grande). */
export const ENTRE_PREVIA_Y_POSTERIOR = 240;
const PREVIA_GRANDE = { proteina: 30, kcal: 600 };
/** Dos sesiones largas a menos de 8 h: hay que reponer carbohidratos. */
export const DOBLE_SESION = 480;
/** Lo que tiene que faltar de proteína para decirlo antes de dormir. */
export const FALTA_PARA_DORMIR = 25;
/** Lo que se lleva por hora en lo de más de 90 minutos. */
export const DURANTE: [number, number] = [30, 60];
/**
 * El corte del café crece con la cafeína de una toma, como en el modelo de Gardiner 2023 (24 estudios): para no
 * perder sueño, un café (107 mg) al menos 8,8 h antes de acostarse y un preentreno (217,5 mg), 13,2 h. Entre los
 * dos, la recta que los une; fuera, esos topes. Sin saber la toma, como un café: 9 h (el número base queda para
 * decidir: D1 de spec/estudio/momentos.md, Pendiente 4 de spec/entreno.md). Con 50 mg o menos (un té, una cola),
 * sin corte.
 */
const CORTE = { cafe: { mg: 107, horas: 8.8 }, preentreno: { mg: 217.5, horas: 13.2 }, sinDato: 9, sinCorteHasta: 50 };

/** Cuántas horas antes de ir a la cama, según los mg de una toma (null si no se sabe); sin corte, null. */
export function horasDeCorte(mg: number | null): number | null {
  if (mg === null) return CORTE.sinDato;
  if (mg <= CORTE.sinCorteHasta) return null;
  const { cafe, preentreno } = CORTE;
  return Math.min(preentreno.horas, Math.max(cafe.horas, cafe.horas + ((mg - cafe.mg) * (preentreno.horas - cafe.horas)) / (preentreno.mg - cafe.mg)));
}

/** El último café, en minutos: la hora de ir a la cama menos eso, al cuarto de hora de antes (mejor antes que después). */
export function corteDeCafeina(cama: number, mg: number | null): number | null {
  const horas = horasDeCorte(mg);
  return horas === null ? null : Math.floor((cama - horas * 60) / 15) * 15;
}
/** Como mucho tres líneas por día, y una por comida. */
const MAXIMO_POR_DIA = 3;

export const PRINCIPALES: readonly Principal[] = ['desayuno', 'almuerzo', 'merienda', 'cena'];
/** Si dos caen en la misma comida, queda la que más importa. */
const PRIORIDAD: readonly Clase[] = ['reponer', 'despuesPronto', 'despues', 'comerAntes', 'durante', 'antesDeDormir'];

const aCinco = (x: number) => Math.round(x / 5) * 5;
const limitar = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Lo que cuenta como entrenar: lo suave o de menos de 20 minutos, no. */
export const cuenta = (s: Sesion) => s.tipo !== 'suave' && s.minutos >= 20;
/** Larga: fuerza de más de 45 minutos (o 10 series por músculo), o resistencia o mixta de una hora o más. */
export const larga = (s: Sesion) =>
  s.tipo === 'fuerza' ? s.minutos > 45 || (s.seriesPorMusculo ?? 0) >= 10 : s.tipo === 'resistencia' || s.tipo === 'mixta' ? s.minutos >= 60 : false;
export const muyLarga = (s: Sesion) => (s.tipo === 'resistencia' || s.tipo === 'mixta') && s.minutos >= 90;

/**
 * La proteína de la comida de después: 0,3 g/kg (0,4 desde los 65), de 20 a 40 g, o su parte de la meta si es
 * más; sin peso, 30 g (35 desde los 65); en ayunas, al menos 25. Nunca más de lo que queda del día.
 */
export function proteinaDeComida(c: Contexto, momento: 'despues' | 'ayunas'): number {
  const mayor = c.edad >= 65;
  const regla = c.pesoKg !== null ? limitar(c.pesoKg * (mayor ? 0.4 : 0.3), 20, 40) : mayor ? 35 : 30;
  const parte = c.meta.proteina / c.comidasHabituales;
  const minimo = momento === 'ayunas' ? 25 : 0;
  const queda = Math.max(0, c.meta.proteina - c.comido.proteina);
  return aCinco(Math.min(queda, Math.max(regla, parte, minimo)));
}

/**
 * Comer antes de entrenar, una sola regla para la línea de Comida, el aviso y la energía (la 13 de
 * spec/estudio/lista-del-vinculo.md, 11/12/2026): solo con una sesión larga y tres horas o más sin comer al empezar.
 * Ahí, comer algo antes puede ayudarte a aguantar (King 2022, en lo de más de una hora); en lo más corto, o habiendo
 * comido, no se ve diferencia (Stratton 2024 en pesas; King 2025). `comidas`: la hora de cada comida de hoy, la
 * anotada o la de siempre; sin ninguna antes de empezar, vienes de la noche.
 */
export const SIN_COMER = 180;
/**
 * Marcado hasta esto antes de su hora, el hábito de entrenar se marcó al llegar: es esa sesión. Convención. Si tardas más
 * en llegar al gimnasio, hasta que sales.
 */
const AL_LLEGAR = 30;
export const alLlegar = (viaje: number | undefined) => Math.max(AL_LLEGAR, viaje ?? 0);

/** Un entrenamiento (de Salud, o la marca del hábito después de uno) a menos de esto de una sesión es esa sesión. */
export const MISMA_SESION = 90;

/**
 * De qué sesión es el hábito de entrenar marcado a esta hora: la última prevista que empezó antes o hasta que llegas; si no
 * hay, fuiste antes de tu hora: la primera prevista o, sin ninguna, la que Ascent da por hecha a su hora de siempre (sin
 * cronómetro). Salvo que la marca sea de algo que Salud o Ascent ya anotaron hace poco. -1, de ninguna. La misma regla
 * para Comida, la energía y los avisos.
 */
export function deLaMarca(sesiones: readonly Sesion[], cuando: number, viaje?: number): number {
  const llegando = cuando + alLlegar(viaje);
  const previstas = sesiones.flatMap((s, i) => (s.hecha ? [] : [i]));
  const esa = previstas.filter((i) => sesiones[i].inicio <= llegando).at(-1);
  if (esa !== undefined) return esa;
  const explicada = sesiones.some((s) => s.hecha && s.inicio <= cuando && cuando - (s.inicio + s.minutos) <= MISMA_SESION);
  return explicada ? -1 : previstas[0] ?? sesiones.findIndex((s) => s.inicio > llegando);
}
export const comerAntes = (s: Pick<Sesion, 'inicio' | 'minutos' | 'tipo' | 'seriesPorMusculo'>, comidas: readonly number[]) =>
  larga(s) && !comidas.some((m) => m < s.inicio && s.inicio - m < SIN_COMER);

type ParaLasComidas = { anotado: Partial<Record<Comida, { hora: number }>>; horaDeComida: Record<Principal, number>; comidasHabituales: 3 | 4; despertar: number | null; noCome?: readonly Principal[] };

/**
 * Las comidas de hoy, para lo de antes y lo de después: lo anotado (también el snack) a su hora y, de lo que falta, la
 * hora de siempre. La merienda, si la sueles hacer (comidasHabituales), y nada de antes de despertarte.
 */
function comidasDeHoy(c: ParaLasComidas): { comida: Comida; hora: number }[] {
  const deSiempre = PRINCIPALES.filter((x) => !c.anotado[x] && (x !== 'merienda' || c.comidasHabituales === 4) && !c.noCome?.includes(x)).map((comida) => ({ comida, hora: c.horaDeComida[comida] }));
  const anotadas = (Object.keys(c.anotado) as Comida[]).flatMap((comida) => {
    const a = c.anotado[comida];
    return a ? [{ comida, hora: a.hora }] : [];
  });
  return [...deSiempre.filter((x) => c.despertar === null || x.hora >= c.despertar), ...anotadas];
}

/** Las horas de comer de hoy para la regla (comidasDeHoy). */
export const horasParaComerAntes = (c: ParaLasComidas): number[] => comidasDeHoy(c).map((x) => x.hora);

/**
 * La comida de después de una sesión, la misma para Comida y el aviso: la primera hasta 4 horas después del final. La de
 * siempre que cae mientras entrenas cuenta al terminar; lo anotado, desde un cuarto de hora antes del final (lo de durante
 * no es la de después), y gana a la de siempre corrida al final. Sin ninguna, null.
 */
export function comidaDeDespues(c: ParaLasComidas, s: Pick<Sesion, 'inicio' | 'minutos'>): { comida: Comida; hora: number } | null {
  const fin = s.inicio + s.minutos;
  const cerca = comidasDeHoy(c).filter((x) => x.hora <= fin + POSTERIOR_HASTA).sort((a, b) => a.hora - b.hora);
  const anotada = cerca.find((x) => c.anotado[x.comida] && x.hora >= fin - 15);
  const deSiempre = cerca.find((x) => !c.anotado[x.comida] && x.hora > s.inicio);
  if (anotada && (!deSiempre || deSiempre.hora < fin || anotada.hora <= deSiempre.hora)) return anotada;
  return deSiempre ? { ...deSiempre, hora: Math.max(deSiempre.hora, fin) } : null;
}

const sinAnotar = (c: Contexto, comida: Comida) => !c.anotado[comida];

/**
 * Lo de antes: algo en el snack, solo con la regla. Con 90 minutos o más de resistencia, también lo de durante, que va
 * aunque no haga falta comer antes. El café, con cualquiera de las dos.
 */
function antes(c: Contexto, s: Sesion): Linea[] {
  const algoAntes = comerAntes(s, horasParaComerAntes(c));
  if (!algoAntes && !muyLarga(s)) return [];
  const linea: Linea = { comida: 'snack', clase: algoAntes ? 'comerAntes' : 'durante', hora: s.inicio };
  if (muyLarga(s)) linea.durantePorHora = DURANTE;
  // El café de antes de entrenar, si se toma seguido y cae tarde para el sueño.
  const cama = c.acostarse ?? c.dormir;
  if (c.cafeinaPorToma !== null && cama !== null) {
    const corte = corteDeCafeina(cama, c.cafeinaPorToma);
    if (corte !== null && s.inicio - 60 > corte) linea.cafeinaHasta = corte;
  }
  return [linea];
}

/**
 * Lo que se toma como idea para antes: con carbohidratos y poca grasa, y no una comida entera. Con un nombre de hasta 30
 * letras, como en loQueFalta.ts: el aviso no pasa de 100 (el texto fijo tiene unas 60).
 */
const IDEA = { carbohidratos: 15, grasas: 10, kcal: 400, largo: 30 };
/**
 * Una idea para comer antes, de lo que sueles comer (sueles, en registros.ts): en el snack, la merienda o el desayuno,
 * lo primero que tenga carbohidratos y poca grasa. Sin nada así, null: el texto dice una fruta o pan.
 */
export function ideaParaAntes(registros: Iterable<Registro>, hoy: ClaveDia): string | null {
  const todos = [...registros];
  for (const comida of ['snack', 'merienda', 'desayuno'] as const) {
    const i = sueles(todos, comida, hoy).find((x) => x.fuente !== 'rapida' && x.valores.carbohidratos >= IDEA.carbohidratos && x.valores.grasas <= IDEA.grasas && x.valores.kcal <= IDEA.kcal && x.nombre.length <= IDEA.largo);
    if (i) return i.nombre;
  }
  return null;
}

/**
 * La línea de después, en la comida de después (comidaDeDespues); ya anotada, ninguna. Sin comida en esas 4 horas, en el
 * snack y en cuanto puedas, como el aviso sin comida.
 */
function despues(c: Contexto, s: Sesion, todas: readonly Sesion[]): Linea[] {
  const fin = s.inicio + s.minutos;
  const comidas = comidasDeHoy(c);
  // Otra sesión larga a menos de 8 horas: reponer carbohidratos en las dos primeras comidas sin anotar hasta esa sesión.
  const otra = todas.find((x) => x !== s && x.inicio > fin && x.inicio - fin < DOBLE_SESION && larga(x) && larga(s));
  if (otra) {
    const carbohidratos = c.pesoKg !== null ? aCinco(c.pesoKg) : undefined;
    const reponer = (comida: Comida): Linea => ({ hora: otra.inicio, comida, clase: 'reponer', proteina: proteinaDeComida(c, 'despues'), ...(carbohidratos ? { carbohidratos } : {}) });
    return comidas.filter((x) => sinAnotar(c, x.comida) && x.hora > s.inicio && x.hora < otra.inicio).sort((a, b) => a.hora - b.hora).slice(0, 2).map((x) => reponer(x.comida));
  }
  const posterior = comidaDeDespues(c, s);
  if (!posterior) return [{ hora: s.inicio, comida: 'snack', clase: 'despuesPronto', proteina: proteinaDeComida(c, 'ayunas') }];
  if (!sinAnotar(c, posterior.comida)) return [];
  const base = { hora: s.inicio, comida: posterior.comida };
  // La comida de antes: la última anotada (o por anotar) antes de empezar, de las mismas que mira comer antes.
  const anterior = comidas.filter((x) => x.hora <= s.inicio).sort((a, b) => b.hora - a.hora)[0];
  const deAntes = anterior ? c.anotado[anterior.comida] : undefined;
  const grande = !!deAntes && (deAntes.proteina >= PREVIA_GRANDE.proteina || deAntes.kcal >= PREVIA_GRANDE.kcal);
  const enAyunas = c.despertar !== null && s.inicio < c.despertar + 120 && (!anterior || anterior.hora < c.despertar);
  const hueco = anterior ? posterior.hora - anterior.hora : Infinity;
  if (enAyunas || hueco > (grande ? 360 : ENTRE_PREVIA_Y_POSTERIOR)) return [{ ...base, clase: 'despuesPronto', proteina: proteinaDeComida(c, 'ayunas') }];
  return [{ ...base, clase: 'despues', proteina: proteinaDeComida(c, 'despues') }];
}

/** Con sesión, si después de la cena falta proteína: algo antes de dormir también cuenta. */
function antesDeDormir(c: Contexto): Linea[] {
  if (!c.anotado.cena || c.anotado.snack && c.anotado.snack.hora > c.anotado.cena.hora) return [];
  const falta = c.meta.proteina - c.comido.proteina;
  if (falta < FALTA_PARA_DORMIR) return [];
  // Lo que falta, de a 5 y nunca más: «Te faltan 25 g» con 27.
  return [{ comida: 'snack', clase: 'antesDeDormir', hora: c.anotado.cena.hora, proteina: Math.floor(falta / 5) * 5 }];
}

/** Menos que esto anoche es una noche corta (spec/entreno.md, C2). */
export const NOCHE_CORTA = 6 * 60;

/**
 * La noche corta (spec/entreno.md, C2): dormir poco da más hambre, y saberlo ayuda. Va en la primera comida sin
 * anotar de la mañana o del mediodía, sin pedir nada: nadie probó que comer distinto lo compense, y no cambia
 * ninguna meta. Con «sin déficit», nada; sin saber bien cuánto se durmió (`dormido` null), tampoco.
 */
export function lineaDeNocheCorta(d: { dormido: number | null; anotadas: ReadonlySet<Comida>; sinDeficit: boolean }): Linea | null {
  if (d.sinDeficit || d.dormido === null || d.dormido >= NOCHE_CORTA) return null;
  const comida = (['desayuno', 'almuerzo'] as const).find((c) => !d.anotadas.has(c));
  return comida ? { comida, clase: 'nocheCorta', hora: 0, dormido: d.dormido } : null;
}

/**
 * Las líneas de hoy, una por comida y tres como mucho, en las comidas que todavía no se anotaron:
 * las de antes, hasta que empieza la sesión; las de después, desde que termina (un cuarto de hora
 * antes) hasta 4 horas después. Sin sesiones que cuenten, o con «sin déficit», ninguna.
 */
export function lineasDelDia(c: Contexto): Linea[] {
  if (c.sinDeficit) return [];
  // Lo de después, solo si entrenaste de verdad (spec/entreno.md, 5.3): la prevista cuenta hasta que empieza, para lo de antes.
  const sesiones = c.sesiones.filter((s) => cuenta(s) && (s.hecha || c.ahora < s.inicio)).sort((a, b) => a.inicio - b.inicio);
  if (!sesiones.length) return [];
  const todas: Linea[] = [];
  for (const s of sesiones) {
    // La que ya se hizo (Ascent sin cronómetro, o marcada al llegar) no tiene lo de antes.
    if (c.ahora < s.inicio && !s.hecha) todas.push(...antes(c, s));
    const fin = s.inicio + s.minutos;
    if (c.ahora >= fin - 15 && c.ahora <= fin + POSTERIOR_HASTA) todas.push(...despues(c, s, sesiones));
  }
  todas.push(...antesDeDormir(c));
  const porComida = new Map<Comida, Linea>();
  // Lo de antes de dos sesiones cae en el snack: va el de la que viene primero; el otro sale cuando esa empieza.
  const rango = (l: Linea) => PRIORIDAD.indexOf(l.clase === 'durante' ? 'comerAntes' : l.clase);
  for (const l of todas.sort((a, b) => rango(a) - rango(b) || a.hora - b.hora)) {
    if (!porComida.has(l.comida)) porComida.set(l.comida, l);
  }
  const orden = (l: Linea) => (l.comida === 'snack' ? l.hora : c.horaDeComida[l.comida]);
  return [...porComida.values()].sort((a, b) => PRIORIDAD.indexOf(a.clase) - PRIORIDAD.indexOf(b.clase)).slice(0, MAXIMO_POR_DIA).sort((a, b) => orden(a) - orden(b));
}
