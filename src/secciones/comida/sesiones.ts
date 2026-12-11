// Las sesiones de hoy, las mismas para Comida, la energía de Sueño y Fuerza: las del horario o de Ascent, con lo de
// Salud y el hábito de entrenar marcado. Aparte de entreno.ts, que carga la tienda (premium.ts), para que la energía
// no la necesite.

import { noSueleDe, type Estado } from '@/almacen/almacen';
import { alLlegar, deLaMarca, MISMA_SESION, PRINCIPALES, sesionesConAscent, type Principal, type Sesion } from '@/dominio/alrededorDelEntreno';
import { esDeEntrenar } from '@/dominio/avisos';
import { claveDeMarca } from '@/dominio/dias';
import { minutosEnElDia, type ClaveDia } from '@/dominio/fechas';
import { entrenosDelDia, type EntrenoDeSalud } from '@/salud/convertir';

// Los tipos de HealthKit que son fuerza: pesas, fuerza funcional, crossfit y HIIT.
const DE_FUERZA: ReadonlySet<number> = new Set([50, 20, 11, 63]);

/** Las sesiones de hoy más lo que el reloj o el anillo anotaron en Salud fuera de ellas: también es entrenar. */
function conLasDeSalud(previstas: Sesion[], deSalud: EntrenoDeSalud[], hoy: ClaveDia): Sesion[] {
  const hechas = deSalud.map((s): Sesion => ({ inicio: minutosEnElDia(new Date(s.desde), hoy), minutos: s.minutos, tipo: DE_FUERZA.has(s.tipo) ? 'fuerza' : 'resistencia', hecha: true }));
  const sueltas = hechas.filter((h) => !previstas.some((p) => Math.abs(p.inicio - h.inicio) <= MISMA_SESION));
  // La prevista que ya se hizo va con su hora de verdad.
  const ajustadas = previstas.map((p) => {
    const hecha = hechas.find((h) => Math.abs(p.inicio - h.inicio) <= MISMA_SESION);
    return hecha ? { ...p, inicio: hecha.inicio, minutos: hecha.minutos, hecha: true } : p;
  });
  return [...ajustadas, ...sueltas].sort((a, b) => a.inicio - b.inicio);
}

/**
 * Las sesiones de hoy, para Comida, la energía y Fuerza. Con Ascent vinculada, la de hoy (o la de siempre) sale de Ascent
 * y no del horario de Perfil; lo de Salud la ajusta a su hora de verdad. El hábito de entrenar marcado hoy (la última
 * marca a mano) también dice que entrenaste, en la sesión de deLaMarca; si fuiste antes de tu hora, terminó al marcarlo.
 * La marca que pusieron Salud o Ascent ya está en sus sesiones.
 */
export function sesionesDeHoy(e: Estado): Sesion[] {
  const sesiones = sesionesConSalud(e);
  const cuando = marcaDeEntrenar(e);
  if (cuando === null) return sesiones;
  const i = deLaMarca(sesiones, cuando, e.entreno?.viaje);
  if (i < 0) return sesiones;
  const antes = cuando < sesiones[i].inicio - alLlegar(e.entreno?.viaje);
  return sesiones.map((s, j) => (j !== i ? s : antes ? { ...s, inicio: cuando - s.minutos, hecha: true } : { ...s, hecha: true })).sort((a, b) => a.inicio - b.inicio);
}

/** Las sesiones de hoy (las del horario o de Ascent) con lo que anotó Salud, sin el hábito: también para los avisos. */
export const sesionesConSalud = (e: Pick<Estado, 'entreno' | 'hoy' | 'gimnasio' | 'salud'>): Sesion[] =>
  conLasDeSalud(sesionesConAscent(e.entreno, e.hoy, e.gimnasio, e.hoy), entrenosDelDia(e.salud?.entrenamientos, e.hoy), e.hoy);

/** Cuándo marcaste hoy a mano el hábito de entrenar (la última vez), en minutos; las marcas de Salud y Ascent no cuentan. */
export function marcaDeEntrenar(e: Pick<Estado, 'habitos' | 'marcas' | 'hoy'>): number | null {
  const marcas = e.habitos.filter(esDeEntrenar).map((h) => e.marcas.get(claveDeMarca(h.id, e.hoy))).filter((m) => m?.hecho && m.origen !== 'salud' && m.origen !== 'ascent').map((m) => minutosEnElDia(new Date(m!.momento), e.hoy));
  return marcas.length ? Math.max(...marcas) : null;
}

/** Las comidas que hoy no cuentan salvo anotadas: las que dijiste que no sueles hacer y el desayuno de «Voy directo al almuerzo». */
export const noComeHoy = (e: Pick<Estado, 'respuestas' | 'desayunos' | 'hoy'>): Principal[] =>
  PRINCIPALES.filter((c) => noSueleDe(e)(c) || (c === 'desayuno' && e.desayunos[e.hoy] === 'directo'));
