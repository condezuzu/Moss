// Las dos partes de Progreso, «Cuerpo» y «Fuerza» (galería 69), y las diapositivas de Fuerza sin vincular. No tienen un
// gesto propio: deslizar de costado es el mismo gesto que cambia de sección (Secciones.tsx), y acá se decide a quién le
// toca. Así nunca compiten dos gestos por el mismo dedo.

import type { SharedValue } from 'react-native-reanimated';

export const CUERPO = 0;
export const FUERZA = 1;
export type Parte = typeof CUERPO | typeof FUERZA;

export type PartesDeProgreso = {
  /** 0 es Cuerpo y 1, Fuerza; con decimales mientras se desliza. */
  parte: SharedValue<number>;
  /** La diapositiva, con decimales mientras se desliza, y cuántas hay (0 con Ascent vinculada). */
  diapositiva: SharedValue<number>;
  diapositivas: SharedValue<number>;
  /** Si las partes se pueden deslizar: en las metas, no. */
  libres: SharedValue<boolean>;
  /** El scroll de Fuerza, para el fondo. */
  scroll: SharedValue<number>;
  /** Cuánto bajó la sección de Ascent, de 0 a 1: Progreso baja pegado a ella, así nunca se superponen. */
  subida: SharedValue<number>;
  /** La parte en la que está, sin decimales. */
  actual: Parte;
  alIr: (parte: Parte) => void;
  alIrADiapositiva: (i: number) => void;
};

export type AQuien = 'seccion' | 'parte' | 'diapositiva';

/**
 * A quién le toca deslizar, según dónde está y hacia dónde va el dedo (`adelante`: hacia la izquierda, a lo que sigue).
 * En orden: Comida · Cuerpo · Fuerza (o sus diapositivas) · Sueño. Afuera de Progreso, o con sus partes trabadas, siempre
 * a la sección.
 */
export function aQuienLeToca(x: { enPartes: boolean; parte: number; diapositiva: number; diapositivas: number; adelante: boolean }): AQuien {
  'worklet';
  if (!x.enPartes) return 'seccion';
  if (Math.round(x.parte) === CUERPO) return x.adelante ? 'parte' : 'seccion';
  const i = Math.round(x.diapositiva);
  if (x.adelante) return i < x.diapositivas - 1 ? 'diapositiva' : 'seccion';
  return x.diapositivas > 0 && i > 0 ? 'diapositiva' : 'parte';
}
