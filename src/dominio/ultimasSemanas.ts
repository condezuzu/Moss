// «Tus últimas semanas», en Progreso › Fuerza, y la cintura, en Cuerpo (spec/estudio/lista-del-vinculo.md, «Parte 1»):
// cómo vienen juntos el peso, la fuerza y el sueño. Dice lo que pasó y, si hace falta, recomienda; nunca por qué pasó ni
// nada del músculo. Lo que no se puede saber queda en «todavía no se sabe».

import { cambioDeLaTendencia, DIAS_QUE_SIGUE, type Pesada } from './control';
import type { Medidas } from './cuerpo';
import { diasEntre, sumarDias, type ClaveDia } from './fechas';
import type { Objetivo } from './metas';
import { AL_RITMO, AL_RITMO_KG, ritmoConRango, viabilidad, type EstadoDelObjetivo } from './progreso';
import { SEMANAS_DE_LA_TENDENCIA, SIGMA, SUENO_MENOS, tendenciaDeFuerza, type PuntoDeFuerza } from './progresoCompartido';

// ------------------------------------------------------------ cuántas semanas se miran

/**
 * Con menos semanas que estas con el mismo objetivo, no se dice si va bien para él. Con 6, la fuerza no se sabría nunca:
 * pide 6 semanas de la primera sesión a la última (SEMANAS_MINIMAS), y en 42 días no entran.
 */
const SEMANAS_DEL_OBJETIVO = 7;

/**
 * Las últimas 12 semanas, como la tendencia de Ascent, o desde que se fijó el objetivo si fue hace 7 o más: mezclar el
 * peso de antes de cambiarlo diría algo distinto de lo que dice el plan. Con un objetivo más nuevo, `conObjetivo` es
 * false y no se juzga.
 */
export function ventana(hoy: ClaveDia, inicioDelObjetivo: ClaveDia | null | undefined): { semanas: number; conObjetivo: boolean } {
  const con = inicioDelObjetivo ? Math.floor(diasEntre(inicioDelObjetivo, hoy) / 7) : SEMANAS_DE_LA_TENDENCIA;
  return con >= SEMANAS_DEL_OBJETIVO
    ? { semanas: Math.min(SEMANAS_DE_LA_TENDENCIA, con), conObjetivo: true }
    : { semanas: SEMANAS_DE_LA_TENDENCIA, conObjetivo: false };
}

// ------------------------------------------------------------ la fuerza, en conjunto

export type EstadoEnConjunto = 'sube' | 'seMantiene' | 'baja' | 'noSeSabe';

/** Para decir algo: 8 días con sesión, en 6 semanas distintas, 6 semanas de la primera a la última y la última reciente. */
const DIAS_MINIMOS = 8;
const SEMANAS_MINIMAS = 6;
const SEMANAS_SIN_ENTRENAR = 3;
/** Los ejercicios con menos sesiones que estas no dicen cómo cambió la fuerza. */
const SESIONES_POR_EJERCICIO = 3;
/** «Se mantiene» es que todo el rango del cambio entra en ±5 %; «baja», además, pide que haya bajado un 5 % o más. */
const ZONA = 0.05;
/** El peso del ruido de los estudios, en sesiones, como sigmaTuyo (progresoCompartido.ts). */
const PESO_DEL_RUIDO = 10;

/** La t de Student de una cola, por grados de libertad (las semanas menos una; con más de 12, la de 12). */
const T = {
  p90: [3.078, 1.886, 1.638, 1.533, 1.476, 1.44, 1.415, 1.397, 1.383, 1.372, 1.363, 1.356],
  p95: [6.314, 2.92, 2.353, 2.132, 2.015, 1.943, 1.895, 1.86, 1.833, 1.812, 1.796, 1.782],
  p99: [31.821, 6.965, 4.541, 3.747, 3.365, 3.143, 2.998, 2.896, 2.821, 2.764, 2.718, 2.681],
} as const;
const t = (q: keyof typeof T, libres: number) => T[q][Math.max(1, Math.min(12, libres)) - 1];

const promedio = (xs: readonly number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** Los ejercicios que cuentan, con sus sesiones de la ventana. */
const queCuentan = (ejercicios: readonly (readonly PuntoDeFuerza[])[], semanas: number): PuntoDeFuerza[][] =>
  ejercicios.map((todos) => todos.filter((p) => p.t <= 0 && p.t > -semanas && p.e1rm > 0)).filter((puntos) => puntos.length >= SESIONES_POR_EJERCICIO);

/** La semana de una sesión: 0 es la que termina hoy, de 7 días enteros. */
const semanaDe = (t: number) => Math.ceil(t);

/** Cada sesión contra el promedio de su ejercicio (en logaritmos). */
function apartados(ejercicios: readonly (readonly PuntoDeFuerza[])[]): { t: number; x: number; y: number }[] {
  return ejercicios.flatMap((puntos) => {
    const tMedio = promedio(puntos.map((p) => p.t));
    const yMedio = promedio(puntos.map((p) => Math.log(p.e1rm)));
    return puntos.map((p) => ({ t: p.t, x: p.t - tMedio, y: Math.log(p.e1rm) - yMedio }));
  });
}

/**
 * Cómo viene la fuerza juntando los ejercicios (`t` en semanas, con hoy en 0): una sola recta para todos, cada uno
 * contra su propio promedio, así entrenar más uno que otro no la mueve.
 *
 * Un mal día o una mala semana bajan todos los ejercicios a la vez. Si cada serie contara como un dato aparte, la app
 * diría «baja» o «sube» por error hasta 1 de cada 4 veces; por eso el error se mide juntando cada semana y nunca es menor
 * que el de los estudios. «Baja» pide mucha más seguridad que «sube»: dicho mal, desanima. Cuántas veces se equivoca, en
 * ultimasSemanas.simulacion.test.ts.
 */
function laRecta(ejercicios: readonly (readonly PuntoDeFuerza[])[], o: { semanas: number; entrenado: boolean }): EstadoEnConjunto {
  const cuentan = queCuentan(ejercicios, o.semanas);
  const filas = apartados(cuentan);
  if (!filas.length) return 'noSeSabe';
  const tiempos = filas.map((f) => f.t);
  const ultimo = Math.max(...tiempos);
  const largo = ultimo - Math.min(...tiempos);
  const semanas = new Set(tiempos.map(semanaDe));
  if (new Set(tiempos).size < DIAS_MINIMOS || semanas.size < SEMANAS_MINIMAS || largo < SEMANAS_MINIMAS || ultimo < -SEMANAS_SIN_ENTRENAR) return 'noSeSabe';

  const sxx = filas.reduce((s, f) => s + f.x * f.x, 0);
  if (!(sxx > 0)) return 'noSeSabe';
  const b = filas.reduce((s, f) => s + f.x * f.y, 0) / sxx;
  const porSemana = new Map<number, number>();
  let residuos = 0;
  for (const f of filas) {
    const r = f.y - b * f.x;
    residuos += r * r;
    const semana = semanaDe(f.t);
    porSemana.set(semana, (porSemana.get(semana) ?? 0) + f.x * r);
  }
  const base = (o.entrenado ? SIGMA.entrenado : SIGMA.novato) / 100;
  const libres = Math.max(1, filas.length - cuentan.length - 1);
  const suelto = (residuos + PESO_DEL_RUIDO * base * base) / (libres + PESO_DEL_RUIDO) / sxx;
  const juntando = (semanas.size / (semanas.size - 1)) * ([...porSemana.values()].reduce((s, v) => s + v * v, 0) / (sxx * sxx));
  const ee = Math.sqrt(Math.max(suelto, juntando));

  const gl = semanas.size - 1;
  if (b - t('p95', gl) * ee > 0) return 'sube';
  if (b + t('p99', gl) * ee < 0 && b * largo <= -ZONA) return 'baja';
  const margen = t('p90', gl) * ee;
  return (b - margen) * largo > -ZONA && (b + margen) * largo < ZONA ? 'seMantiene' : 'noSeSabe';
}

/**
 * La fuerza juntando los ejercicios. Si todos suben o todos bajan, acá no se dice otra cosa: con un objetivo de hace
 * menos de 12 semanas, el conjunto mira menos semanas que cada ejercicio y pueden no coincidir.
 */
export function fuerzaEnConjunto(ejercicios: readonly (readonly PuntoDeFuerza[])[], o: { semanas: number; entrenado: boolean }): EstadoEnConjunto {
  const estado = laRecta(ejercicios, o);
  if (estado === 'noSeSabe') return estado;
  const suyos = ejercicios.filter((e) => queCuentan([e], o.semanas).length).map((e) => estadoDelEjercicio(e, o.entrenado));
  return (['sube', 'baja'] as const).some((x) => x !== estado && suyos.every((y) => y === x)) ? 'noSeSabe' : estado;
}

export type EstadoDelEjercicio = EstadoEnConjunto | 'sinSubida';

/**
 * Cómo viene un ejercicio en 12 semanas. «Sube» y «todavía no se sabe» los decide la misma tendencia que usa Ascent, para
 * que las dos apps no se contradigan; si ella dice «sin subida clara», acá se afina cuando se puede (`afinar`: si los kilos
 * son todo lo que se levanta).
 */
export function estadoDelEjercicio(puntos: readonly PuntoDeFuerza[], entrenado: boolean, afinar = true): EstadoDelEjercicio {
  const { estado } = tendenciaDeFuerza(puntos, { hoy: 0, entrenado });
  if (estado !== 'sinSubidaClara') return estado;
  if (!afinar) return 'sinSubida';
  const solo = laRecta([puntos], { semanas: SEMANAS_DE_LA_TENDENCIA, entrenado });
  return solo === 'baja' || solo === 'seMantiene' ? solo : 'sinSubida';
}

/** Para el dibujo, la fuerza de cada semana (100 es el promedio), de la más vieja a esta; null sin sesiones. */
export function fuerzaPorSemana(ejercicios: readonly (readonly PuntoDeFuerza[])[], semanas: number): (number | null)[] {
  const filas = apartados(queCuentan(ejercicios, semanas));
  return Array.from({ length: semanas }, (_, i) => {
    const ys = filas.filter((f) => semanaDe(f.t) === i - (semanas - 1)).map((f) => f.y);
    return ys.length ? 100 * Math.exp(promedio(ys)) : null;
  });
}

// ------------------------------------------------------------ el peso y el sueño de cada semana

export type EstadoDelPeso = 'baja' | 'igual' | 'sube' | 'noSeSabe';
export type CambioDePeso = {
  estado: EstadoDelPeso;
  /** Cuánto cambió la tendencia, en kilos con su signo; null si no se sabe. */
  kg: number | null;
  /** El ritmo, en kilos por semana con su signo. */
  porSemana: number | null;
};

const SIN_PESO: CambioDePeso = { estado: 'noSeSabe', kg: null, porSemana: null };
const DIAS_DE_PESO = 28;
/** Con la última pesada más vieja que esto, la tendencia ya no dice cómo viene. */
const DIAS_SIN_PESARSE = 14;
/** Menos de un kilo es «igual»: la tendencia se mueve eso sola en unas semanas. */
const KG_QUE_CAMBIAN = 1;
/** «Igual» pide, además, que todo el margen del ritmo quede dentro de esto, en kilos por semana. */
const KG_QUIETOS = 0.25;

/** La última pesada hasta un día; sin ninguna, null. */
const ultimaPesada = (pesadas: readonly Pesada[], hasta: ClaveDia) =>
  pesadas.reduce<ClaveDia | null>((m, p) => (p.fecha <= hasta && (m === null || p.fecha > m) ? p.fecha : m), null);

/** Cómo cambió el peso en la ventana. */
export const cambioDePeso = (tendencia: Map<ClaveDia, number>, pesadas: readonly Pesada[], hoy: ClaveDia, semanas: number): CambioDePeso =>
  cambioDePesoEntre(tendencia, pesadas, sumarDias(hoy, -7 * (semanas - 1)), hoy);

/** Cómo cambió el peso entre dos días: la tendencia dice cuánto, y el ritmo con su margen, si el cambio es de verdad. */
export function cambioDePesoEntre(tendencia: Map<ClaveDia, number>, pesadas: readonly Pesada[], atras: ClaveDia, hoy: ClaveDia): CambioDePeso {
  const ultima = ultimaPesada(pesadas, hoy);
  const primero = tendencia.keys().next().value;
  if (ultima === null || primero === undefined || diasEntre(ultima, hoy) > DIAS_SIN_PESARSE) return SIN_PESO;
  const desde = atras > primero ? atras : primero;
  const dias = diasEntre(desde, hoy);
  const kg = cambioDeLaTendencia(tendencia, pesadas, desde, hoy);
  const ritmo = ritmoConRango(pesadas, hoy, Math.ceil(dias / 7) + 1);
  if (dias < DIAS_DE_PESO || kg === null || !ritmo) return SIN_PESO;
  const estado: EstadoDelPeso = kg <= -KG_QUE_CAMBIAN && ritmo.hasta < 0 ? 'baja'
    : kg >= KG_QUE_CAMBIAN && ritmo.desde > 0 ? 'sube'
    : Math.abs(kg) < KG_QUE_CAMBIAN && ritmo.desde > -KG_QUIETOS && ritmo.hasta < KG_QUIETOS ? 'igual'
    : 'noSeSabe';
  return { estado, kg, porSemana: ritmo.kgPorSemana };
}

/**
 * Para el dibujo, la tendencia del peso al final de cada semana, de la más vieja a hoy; null antes de empezar a pesarse y
 * una semana después de la última pesada: desde ahí, la tendencia queda quieta y no es un dato.
 */
export function pesoPorSemana(tendencia: Map<ClaveDia, number>, pesadas: readonly Pesada[], hoy: ClaveDia, semanas: number): (number | null)[] {
  const ultima = ultimaPesada(pesadas, hoy);
  const hasta = ultima && sumarDias(ultima, DIAS_QUE_SIGUE);
  return Array.from({ length: semanas }, (_, i) => {
    const dia = sumarDias(hoy, -7 * (semanas - 1 - i));
    return hasta !== null && dia <= hasta ? (tendencia.get(dia) ?? null) : null;
  });
}

/** Las noches que hacen falta para que el promedio de una semana diga algo. */
const NOCHES_POR_SEMANA = 3;

/** Lo dormido en promedio cada semana, en minutos, de la más vieja a esta; null con menos de tres noches. */
export function suenoPorSemana(noches: ReadonlyMap<ClaveDia, number>, hoy: ClaveDia, semanas: number): (number | null)[] {
  return Array.from({ length: semanas }, (_, i) => {
    const fin = sumarDias(hoy, -7 * (semanas - 1 - i));
    const minutos = Array.from({ length: 7 }, (_, k) => noches.get(sumarDias(fin, -k))).filter((x): x is number => x !== undefined);
    return minutos.length >= NOCHES_POR_SEMANA ? promedio(minutos) : null;
  });
}

// ------------------------------------------------------------ los kilos que mueves cada semana

/**
 * Los kilos movidos de cada semana (lo pediste el 2/12/2026: «cuánto peso mueves por semana»): la suma de las sesiones
 * de Ascent, como las cuenta Ascent (series × repeticiones × kilos). Antes de la primera sesión, null; después, una
 * semana sin entrenar es 0. Las semanas terminan hoy, como las del sueño.
 */
export function kilosPorSemana(sesiones: readonly { fecha: ClaveDia; kilos: number }[], hoy: ClaveDia, semanas: number): (number | null)[] {
  const primera = sesiones.reduce<ClaveDia | null>((a, s) => (s.kilos > 0 && (!a || s.fecha < a) ? s.fecha : a), null);
  return Array.from({ length: semanas }, (_, i) => {
    const fin = sumarDias(hoy, -7 * (semanas - 1 - i));
    const desde = sumarDias(fin, -7);
    if (!primera || fin < primera) return null;
    return sesiones.reduce((suma, s) => (s.fecha > desde && s.fecha <= fin ? suma + Math.max(0, s.kilos) : suma), 0);
  });
}

/** Lo que se compara de los kilos: las últimas 4 semanas contra las 4 de antes, como lo que coincidió. */
export type ResumenDeKilos = {
  /** Los kilos por semana de las últimas 4 (con menos, las que hay); null sin ninguna. */
  ahora: number | null;
  /**
   * Cuánto cambió contra las 4 de antes, en tanto por uno; null sin las 8 semanas o si antes entrenaste menos de 3 de
   * las 4: volviendo de una pausa, una sesión suelta daba «un 23900 % más».
   */
  cambio: number | null;
};

const SEMANAS_CON_KILOS_ANTES = 3;

export function resumenDeKilos(serie: readonly (number | null)[]): ResumenDeKilos {
  const n = SEMANAS_DE_LA_COMPARACION;
  const conDatos = (xs: readonly (number | null)[]) => xs.filter((x): x is number => x !== null);
  const ahora = conDatos(serie.slice(-n));
  const antes = conDatos(serie.slice(-2 * n, -n));
  const media = ahora.length ? promedio(ahora) : null;
  const antesMedia = antes.length === n && antes.filter((x) => x > 0).length >= SEMANAS_CON_KILOS_ANTES ? promedio(antes) : null;
  return { ahora: media, cambio: media !== null && antesMedia ? media / antesMedia - 1 : null };
}

// ------------------------------------------------------------ lo que coincidió, si la fuerza baja

/** Lo que se compara: las últimas 4 semanas contra las 4 de antes, con 14 noches o más en cada tramo. */
export const SEMANAS_DE_LA_COMPARACION = 4;
const NOCHES_PARA_COMPARAR = 14;

/** Lo que pasó mientras la fuerza bajaba y «puede influir». Nunca es la causa. */
export type Coincidencias = { kg: number | null; minutos: number | null };

export function coincidencias(e: { hoy: ClaveDia; tendencia: Map<ClaveDia, number>; pesadas: readonly Pesada[]; noches: ReadonlyMap<ClaveDia, number> }): Coincidencias {
  const dias = 7 * SEMANAS_DE_LA_COMPARACION;
  // Con los mismos mínimos que el resto: con pocas pesadas o viejas, la tendencia cambia sola.
  const peso = cambioDePesoEntre(e.tendencia, e.pesadas, sumarDias(e.hoy, -dias), e.hoy);
  const tramo = (hasta: ClaveDia) => Array.from({ length: dias }, (_, k) => e.noches.get(sumarDias(hasta, -k))).filter((x): x is number => x !== undefined);
  const ahora = tramo(e.hoy);
  const antes = tramo(sumarDias(e.hoy, -dias));
  const menos = ahora.length >= NOCHES_PARA_COMPARAR && antes.length >= NOCHES_PARA_COMPARAR ? promedio(antes) - promedio(ahora) : 0;
  return {
    kg: peso.estado === 'baja' && peso.kg !== null ? -peso.kg : null,
    // El mismo corte que «Por qué puedes estar estancado», que también muestra Ascent.
    minutos: menos >= SUENO_MENOS ? menos : null,
  };
}

// ------------------------------------------------------------ la frase

/** Lo que se suma a la frase: si va bien para el objetivo, o probar un ritmo más lento. */
export type Cierre = 'buenCamino' | 'parejo' | 'bajarMasLento' | 'subirMasLento';

export type EntradaDelCierre = {
  fuerza: EstadoEnConjunto;
  peso: CambioDePeso;
  objetivo: Objetivo;
  pesoKg: number | null;
  /** Cómo va el plan de Progreso, su ritmo y el de las últimas semanas con su margen, en kilos por semana. */
  estado: EstadoDelObjetivo;
  ritmoDelPlan: number;
  ritmo: number | null;
  rango: { desde: number; hasta: number } | null;
  /** El objetivo lleva lo suficiente (ventana). */
  conObjetivo: boolean;
  /** Con «sin déficit» o un cuidado de salud que no deja hablar del peso, nada. */
  callar: boolean;
};

/** La frase cuenta toda la ventana y Progreso, las últimas semanas: solo se juzga lo que dicen las dos. */
export function cierreDe(e: EntradaDelCierre): Cierre | null {
  const { fuerza, peso, objetivo, pesoKg } = e;
  if (e.callar || !e.conObjetivo || fuerza === 'baja' || fuerza === 'noSeSabe') return null;
  if (objetivo === 'mantener') return peso.estado !== 'igual' || e.estado === 'seMueve' ? null : fuerza === 'sube' ? 'buenCamino' : 'parejo';
  if (peso.estado !== (objetivo === 'bajar' ? 'baja' : 'sube') || peso.porSemana === null || e.ritmo === null || !pesoKg) return null;
  const signo = objetivo === 'bajar' ? -1 : 1;
  const enLaVentana = peso.porSemana * signo;
  const ahora = e.ritmo * signo;
  const demasiado = (kg: number) => {
    const queTan = kg > 0 ? viabilidad(objetivo, (kg / pesoKg) * 100, pesoKg) : 'viable';
    return queTan === 'muyAgresivo' || (objetivo === 'subir' && fuerza === 'seMantiene' && queTan === 'exigente');
  };
  if (demasiado(enLaVentana) && demasiado(ahora)) return objetivo === 'bajar' ? 'bajarMasLento' : 'subirMasLento';
  // Subiendo de peso, «buen camino» es que la fuerza también suba.
  if (demasiado(enLaVentana) || demasiado(ahora) || (objetivo === 'subir' && fuerza !== 'sube')) return null;
  // Adelantado, como en el plan de Progreso (planPorEtapas): todo el margen más rápido que el plan con su cuarto.
  const plan = Math.abs(e.ritmoDelPlan);
  const tope = plan + Math.max(AL_RITMO * plan, AL_RITMO_KG);
  const medio = e.rango ? (e.rango.hasta - e.rango.desde) / 2 : 0;
  const adelantado = enLaVentana > tope || ahora - medio > tope;
  return !adelantado && (e.estado === 'enCamino' || e.estado === 'llegaste') ? 'buenCamino' : null;
}

// ------------------------------------------------------------ la cintura

export type EstadoDeLaCintura = 'menos' | 'igual' | 'mas' | 'noSeSabe';
export type CinturaReciente = { estado: EstadoDeLaCintura; cambio: number; puntos: { fecha: ClaveDia; cm: number }[] };

const DIAS_DE_CINTURA = 56;
const DIAS_ENTRE_MEDIDAS = 28;
/** Con la última más vieja que esto, no se dice cómo está ahora. */
const DIAS_SIN_MEDIRSE = 21;
const MEDIDAS_MINIMAS = 3;
/**
 * Los centímetros que hacen falta para decir que cambió. Al medirse en casa, el error ronda los 2 cm (Barrios 2016) y,
 * entre dos medidas de la misma persona, va de 0,7 a 9,2 (Verweij 2013). Sin ningún cambio, con 2 cm se diría que cambió
 * hasta 1 de cada 4 veces; con 3 y las medidas en orden, hasta 1 de cada 10.
 */
const CM_QUE_CAMBIAN = 3;
/** Entre la más chica y la más grande, para decir que casi no cambió. */
const CM_QUIETOS = 1.5;

/**
 * La cintura de las últimas 8 semanas; null con menos de dos medidas. Para decir algo, tres o más en cuatro semanas y la
 * última de hace tres o menos. Para
 * el orden se comparan el principio, el medio y el final (con tres medidas, cada una): así un día raro no decide solo.
 */
export function cinturaReciente(medidas: Iterable<Medidas>, hoy: ClaveDia): CinturaReciente | null {
  const puntos = [...medidas]
    .filter((m) => !m.borrado && m.cintura !== undefined && m.fecha <= hoy && diasEntre(m.fecha, hoy) <= DIAS_DE_CINTURA)
    .map((m) => ({ fecha: m.fecha, cm: m.cintura! }))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  if (puntos.length < 2) return null;
  const n = puntos.length;
  const tercio = Math.max(1, Math.floor(n / 3));
  const cms = puntos.map((p) => p.cm);
  const [principio, medio, final] = [cms.slice(0, tercio), cms.slice(tercio, n - tercio), cms.slice(n - tercio)].map((xs) => (xs.length ? promedio(xs) : null));
  const cambio = final! - principio!;
  let estado: EstadoDeLaCintura = 'noSeSabe';
  const ultima = puntos[n - 1].fecha;
  if (n >= MEDIDAS_MINIMAS && medio !== null && diasEntre(puntos[0].fecha, ultima) >= DIAS_ENTRE_MEDIDAS && diasEntre(ultima, hoy) <= DIAS_SIN_MEDIRSE) {
    if (cambio <= -CM_QUE_CAMBIAN && medio <= principio! && final! <= medio) estado = 'menos';
    else if (cambio >= CM_QUE_CAMBIAN && medio >= principio! && final! >= medio) estado = 'mas';
    else if (Math.max(...cms) - Math.min(...cms) <= CM_QUIETOS) estado = 'igual';
  }
  return { estado, cambio, puntos };
}
