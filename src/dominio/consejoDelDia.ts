// El consejo del día (la parte 5 del vínculo, aprobada el 14/12/2026; spec/estudio/lista-del-vinculo.md, «Los consejos
// (34)»): uno por día, al final de «Para hoy», marcado «Consejo general». Sale solo si tu resumen de los últimos días lo
// hace útil; si no aplica ninguno, no hay nada. Es un consejo y no un dato tuyo: el texto no lleva números.
// Cada app lo suyo: los del entreno quedan para Ascent.

import { diasEntre, sumarDias, type ClaveDia } from './fechas';
import type { Objetivo, Sexo } from './metas';
import { calidadDeNoche, horario, ultimasNoches, type Noche } from './sueno';

export type ConsejoDelDia =
  | 'guardarLaMasRepetida'
  | 'volverSinCompletar'
  | 'anotarAlTerminar'
  | 'consultar'
  | 'acostarteConSueno'
  | 'noMirarLaHora'
  | 'mismaHora'
  | 'pesarteAlDespertar';

export type EntradaDelConsejo = {
  hoy: ClaveDia;
  /** Los días con algo comido anotado (sin lo planificado), hasta hoy. */
  diasAnotados: ReadonlySet<ClaveDia>;
  /**
   * Las comidas de los 7 días antes de hoy (cada día con cada comida, sin lo que armó el plan): cuántos minutos después de
   * su hora se guardó lo primero de cada una.
   */
  demoras: readonly number[];
  /** Las noches de verdad (de Salud o de Moss); sin noches o con las de ejemplo, vacío. */
  noches: readonly Noche[];
  necesidad: number;
  /** Los días en que te pesaste. */
  pesadas: readonly ClaveDia[];
  objetivo: Objetivo | null;
  sexo: Sexo | null;
  edad: number | null;
  /** Un trastorno de la alimentación marcado en Perfil › Cuidados: nada de anotar ni de pesarse. */
  tca: boolean;
  /**
   * No hablar del peso: el embarazo o la lactancia, «sin déficit» (en otro teléfono, un trastorno llega solo así), las metas
   * de un profesional o lo que apaga un cuidado (sinJuzgarElPeso, en vistaDeFuerza.ts).
   */
  callarElPeso: boolean;
};

/** Recién empiezas: menos de estos días con algo anotado, en las dos primeras semanas. */
const DIAS_PARA_EMPEZAR = 3;
const SEMANAS_DE_EMPEZAR = 14;
/** Dejaste de anotar: ayer y anteayer sin nada (y hoy tampoco), y hasta dos semanas: después ya no es «volver». */
const DIAS_SIN_ANOTAR = 2;
const HASTA_PARA_VOLVER = 14;
/**
 * Anotas tarde: el 60 % de las comidas de la semana, guardadas 3 horas o más después de su hora, con 6 o más. La comida
 * de la hora en que anotas queda a tiempo (momentoDe le pone la de ahora): quien anota todo de noche llega a 3 de 4.
 */
const TARDE_MIN = 3 * 60;
const PARTE_TARDE = 0.6;
const MINIMO_PARA_LA_DEMORA = 6;
/** Un rato largo despierto (criterio de insomnio: más de 30 minutos), en 3 noches o más de la última semana. */
const RATO_LARGO = 30;
const DESPERTARES_DE_MAS = 3;
const NOCHES_DE_LA_SEMANA = 3;
/** La hora de despertarte varía más de una hora (el desvío estándar, como `horario`). */
const DESPERTAR_VARIABLE = 60;
/** Mal dormir sostenido: 3 noches o más de calidad baja en cada una de las últimas 3 semanas. */
const SEMANAS_MALAS = 3;
/** Levantarse de la cama de noche, no con riesgo de caídas: desde esta edad, no se dice. */
const EDAD_DE_CUIDADO = 65;
/** Sin pesarte en estos días. */
const DIAS_SIN_PESARTE = 7;

/** Una noche de un reloj o un anillo, que ve lo despierto (las de Moss y las anotadas a mano, no). */
const delAparato = (n: Noche) => !n.moss && !n.aMano && n.confianza.duracion !== 'baja';

/** Los que tu resumen hace útiles, en su orden: primero lo que conviene más. */
export function consejosUtiles(e: EntradaDelConsejo): ConsejoDelDia[] {
  const lista: ConsejoDelDia[] = [];

  // La comida: nada que invite a anotar con un trastorno de la alimentación (como el error H).
  if (!e.tca) {
    const anotados = [...e.diasAnotados].filter((d) => d <= e.hoy).sort();
    const sinNada = Array.from({ length: DIAS_SIN_ANOTAR + 1 }, (_, i) => sumarDias(e.hoy, -i)).every((d) => !e.diasAnotados.has(d));
    const primero = anotados[0];
    const ultimo = anotados[anotados.length - 1];
    if (anotados.length < DIAS_PARA_EMPEZAR) {
      if (!primero || diasEntre(primero, e.hoy) < SEMANAS_DE_EMPEZAR) lista.push('guardarLaMasRepetida');
    } else if (sinNada && diasEntre(ultimo, e.hoy) <= HASTA_PARA_VOLVER) lista.push('volverSinCompletar');
    if (e.demoras.length >= MINIMO_PARA_LA_DEMORA && e.demoras.filter((m) => m >= TARDE_MIN).length >= PARTE_TARDE * e.demoras.length) lista.push('anotarAlTerminar');
  }

  // El sueño: con las noches de las últimas semanas.
  const noches = [...e.noches];
  const semana = ultimasNoches(noches, e.hoy, 7).filter((n): n is Noche => !!n && delAparato(n));
  // La calidad, como en Sueño: cada noche contra las 14 de antes.
  const malas = Array.from({ length: SEMANAS_MALAS }, (_, s) => ultimasNoches(noches, sumarDias(e.hoy, -7 * s), 7)
    .filter((n): n is Noche => !!n && delAparato(n))
    .filter((n) => calidadDeNoche(n, e.necesidad, ultimasNoches(noches, sumarDias(n.clave, -1), 14))?.palabra === 'baja').length);
  if (malas.every((n) => n >= NOCHES_DE_LA_SEMANA)) lista.push('consultar');
  // El «En cama» del iPhone (la hora en que lo dejaste) tiene confianza baja: no dice cuándo te acostaste.
  const tardaEnDormirse = semana.filter((n) => n.enCama && n.confianza.enCama !== 'baja' && n.dormirse - n.enCama.desde > RATO_LARGO).length >= NOCHES_DE_LA_SEMANA;
  if (tardaEnDormirse && (e.edad === null || e.edad < EDAD_DE_CUIDADO)) lista.push('acostarteConSueno');
  // Lo despierto, solo de los aparatos que lo miden bien (Apple Watch, Oura, Google).
  if (semana.filter((n) => n.confianza.despertares !== 'baja' && (n.despierto > RATO_LARGO || n.despertares >= DESPERTARES_DE_MAS)).length >= NOCHES_DE_LA_SEMANA) lista.push('noMirarLaHora');
  const h = horario(ultimasNoches([...e.noches], e.hoy, 14));
  if (h && !h.aprox && h.desvioDespertar > DESPERTAR_VARIABLE) lista.push('mismaHora');

  // El peso: con un objetivo de bajar o subir. Nunca con un trastorno de la alimentación, cuando se calla el peso, con
  // menos de 18, ni empujando a pesarse a mujeres de 18 a 22 (Pacanowski 2023).
  const cuidarElPeso = e.tca || e.callarElPeso || e.edad === null || e.edad < 18 || (e.sexo === 'f' && e.edad <= 22);
  const ultimaPesada = [...e.pesadas].filter((d) => d <= e.hoy).sort().pop();
  if (!cuidarElPeso && (e.objetivo === 'bajar' || e.objetivo === 'subir') && (!ultimaPesada || diasEntre(ultimaPesada, e.hoy) >= DIAS_SIN_PESARTE)) lista.push('pesarteAlDespertar');

  return lista;
}

/**
 * El de hoy: si hay varios, rota de un día al otro; si hay uno solo, va dos días y descansa el tercero (así no se vuelve
 * ruido). `yaElegido`, el que ya salió hoy: no cambia en el día (al llegar las noches de Salud, por ejemplo) y, si dejó de
 * aplicar (te pesaste), se va sin que entre otro.
 */
export function consejoDelDia(e: EntradaDelConsejo, yaElegido?: ConsejoDelDia | null): ConsejoDelDia | null {
  const utiles = consejosUtiles(e);
  if (yaElegido) return utiles.includes(yaElegido) ? yaElegido : null;
  if (!utiles.length) return null;
  const dia = diasEntre('2026-01-01', e.hoy);
  if (utiles.length === 1) return dia % 3 === 2 ? null : utiles[0];
  return utiles[((dia % utiles.length) + utiles.length) % utiles.length];
}
