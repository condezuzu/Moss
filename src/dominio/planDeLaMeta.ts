// El plan para llegar a una meta de fuerza (lo pediste el 2/12/2026): semana por semana, desde lo que hiciste la última
// vez, con la doble progresión de Ascent (proximaSesion en puntajeMuscular.ts): se suma una repetición por semana hasta
// el tope y, al llegar, se sube el peso (pesoSiguiente) y se vuelve a las de abajo. El plan cierra cuando lo de la semana
// ya equivale a la meta (el mismo 1RM estimado) con la meta misma: probarla. Y las marcas de cada día, de cualquier
// ejercicio, para «Tu año».

import type { ClaveDia } from './fechas';
import { pesoSiguiente } from './puntajeMuscular';

export type PasoDelPlan = { kilos: number; reps: number };
/** `llega`: el último paso es la meta; si no, el plan se cortó en SEMANAS_DEL_PLAN o el peso no puede subir. */
export type PlanDeLaMeta = { semanas: PasoDelPlan[]; llega: boolean };

/** Lo más largo que se arma un plan: un año. */
export const SEMANAS_DEL_PLAN = 52;
/** Cuánto bajar el peso si dos semanas seguidas no llegas: una regla de Moss, no un dato medido. */
export const BAJADA_SI_NO_LLEGAS = 0.1;
/** Sin el tope de la rutina, el rango va de las repeticiones de la meta a dos más (8 a 10, por ejemplo). */
const REPS_DE_MAS = 2;
/** Lo que se tolera al comparar pesos: los que llegan de libras traen centésimas. */
const CASI = 0.01;

/** El 1RM estimado de Epley, sin el tope de 10 repeticiones: acá solo se compara un ejercicio consigo mismo. */
const fuerzaDe = (x: { peso: number; reps: number | null }) => (x.peso > 0 && x.reps ? (x.reps === 1 ? x.peso : x.peso * (1 + x.reps / 30)) : 0);

/**
 * Las repeticiones con que se trabaja: al llegar a `alto` en todas las series se sube el peso y se vuelve a `bajo`. El
 * tope es el de tu rutina de Ascent, el mismo que usa su «Próxima vez»; nunca menos que las de la meta.
 */
export function rangoDeLaMeta(reps: number, tope: number | null): { alto: number; bajo: number } {
  const alto = Math.max(reps, tope ?? reps + REPS_DE_MAS);
  return { alto, bajo: Math.max(1, alto - REPS_DE_MAS) };
}

/**
 * Las semanas desde lo de la última vez (`kilos` × `reps`, en todas las series) hasta la meta. `siguiente` da el peso de
 * después (de fábrica, pesoSiguiente). En cuanto una semana equivale a la meta (o lo de la última vez ya equivale), el
 * paso que sigue es la meta: 80 kg × 8 ya alcanza para probar 100 kg × 1. Sin pasos si ya la cumpliste.
 */
export function planDeLaMeta(p: {
  kilos: number; reps: number; meta: PasoDelPlan; tope: number | null; siguiente?: (kg: number) => number | null;
}): PlanDeLaMeta {
  const siguiente = p.siguiente ?? pesoSiguiente;
  const { alto, bajo } = rangoDeLaMeta(p.meta.reps, p.tope);
  const cumple = (x: PasoDelPlan) => x.kilos >= p.meta.kilos - CASI && x.reps >= p.meta.reps;
  const alcanza = (x: PasoDelPlan) => fuerzaDe({ peso: x.kilos, reps: x.reps }) >= fuerzaDe({ peso: p.meta.kilos, reps: p.meta.reps }) - CASI;
  let x: PasoDelPlan = { kilos: p.kilos, reps: Math.max(0, p.reps) };
  if (cumple(x)) return { semanas: [], llega: true };
  if (alcanza(x)) return { semanas: [p.meta], llega: true };
  const semanas: PasoDelPlan[] = [];
  while (semanas.length < SEMANAS_DEL_PLAN) {
    if (x.reps >= alto) {
      const kilos = siguiente(x.kilos);
      if (kilos === null || kilos <= x.kilos) break;
      x = { kilos, reps: bajo };
    } else {
      x = { kilos: x.kilos, reps: x.reps + 1 };
    }
    if (cumple(x) || alcanza(x)) {
      semanas.push(p.meta);
      return { semanas, llega: true };
    }
    semanas.push(x);
  }
  return { semanas, llega: false };
}

/** Una serie como llega de Ascent: sin peso (con el cuerpo) o sin repeticiones, no compara. */
type SerieAnotada = { peso: number; reps: number | null };
type SesionAnotada = { fecha: ClaveDia; bloques: readonly { clave: string; copiada?: boolean; series: readonly SerieAnotada[] }[] };
/** Una marca de un día: el ejercicio y la serie que la hizo. */
export type MarcaDelDia = { clave: string; kilos: number; reps: number };

/**
 * Las marcas de cada día, de cualquier ejercicio (lo pediste el 2/12: así se ve si vas subiendo): un ejercicio tiene
 * marca el día que su mejor serie supera la mejor de todas las veces anteriores. La primera vez no es marca (no hay con
 * qué comparar), ni lo copiado con «Registrar el día». Las sesiones del mismo día van juntas. `previas`: las marcas de
 * Ascent, que cuentan como lo mejor de antes desde su día (las sesiones viejas llegan sin series). `clave` reconoce el
 * ejercicio (claveDelEjercicio).
 */
export function marcasPorDia(sesiones: readonly SesionAnotada[], previas: readonly { clave: string; fecha: ClaveDia; kilos: number; reps: number }[] = []): Map<ClaveDia, MarcaDelDia[]> {
  const mejor = new Map<string, number>();
  const porDia = new Map<ClaveDia, MarcaDelDia[]>();
  const delDia = new Map<ClaveDia, Map<string, SerieAnotada>>();
  for (const s of sesiones) {
    const dia = delDia.get(s.fecha) ?? new Map<string, SerieAnotada>();
    for (const b of s.bloques) {
      if (b.copiada) continue;
      // El mismo ejercicio en dos bloques o dos sesiones del día cuenta una vez, con su mejor serie.
      for (const x of b.series) if (fuerzaDe(x) > fuerzaDe(dia.get(b.clave) ?? { peso: 0, reps: null })) dia.set(b.clave, x);
    }
    delDia.set(s.fecha, dia);
  }
  const antes = [...previas].sort((a, b) => (a.fecha < b.fecha ? -1 : 1));
  let i = 0;
  for (const fecha of [...delDia.keys()].sort()) {
    for (; i < antes.length && antes[i].fecha < fecha; i++) {
      const m = antes[i];
      mejor.set(m.clave, Math.max(mejor.get(m.clave) ?? 0, fuerzaDe({ peso: m.kilos, reps: m.reps })));
    }
    for (const [clave, x] of delDia.get(fecha)!) {
      const f = fuerzaDe(x);
      if (f <= 0) continue;
      const hasta = mejor.get(clave);
      if (hasta !== undefined && f > hasta + 1e-9) porDia.set(fecha, [...(porDia.get(fecha) ?? []), { clave, kilos: x.peso, reps: x.reps! }]);
      if (hasta === undefined || f > hasta) mejor.set(clave, f);
    }
  }
  return porDia;
}
