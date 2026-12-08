// Los enlaces de los widgets y de las acciones rápidas del ícono: moss://habitos, moss://sueno, moss://comida, moss://inicio,
// moss://anotar?comida=cena&via=decir, moss://peso y moss://agua (el «+», donde siempre está), y moss://vincular, que abre Ascent arriba de Progreso con la hoja de vincular
// (lo usa el botón de Ascent para vincular desde Moss), y moss://meta?ejercicio=<id>, que abre Progreso › Fuerza con el plan
// de esa meta (lo usa Ascent desde su meta, 8/12/2026). Solo arma y lee texto: lo usa también src/app/+native-intent.ts,
// que corre antes que la app. moss://compartido no es de estos: sigue siendo una pantalla.

import { COMIDAS, type Comida } from '@/dominio/comidas';

export type Via = 'buscar' | 'decir' | 'codigo' | 'etiqueta';
export type SeccionDeEnlace = 'inicio' | 'comida' | 'habitos' | 'sueno';
export type HojaDeEnlace = 'peso' | 'agua';
export type Enlace = { seccion: SeccionDeEnlace } | { anotar: { comida?: Comida; via?: Via } } | { hoja: HojaDeEnlace } | { vincular: true } | { meta: { ejercicio?: string } };

const SECCIONES: readonly string[] = ['inicio', 'comida', 'habitos', 'sueno'];
const VIAS: readonly string[] = ['buscar', 'decir', 'codigo', 'etiqueta'];

export const enlaceASeccion = (seccion: SeccionDeEnlace) => `moss://${seccion}`;
export const enlaceAHoja = (hoja: HojaDeEnlace) => `moss://${hoja}`;

export function enlaceDeAnotar(op: { comida?: Comida | '{comida}'; via?: Via } = {}): string {
  const partes = [op.comida ? `comida=${op.comida}` : '', op.via ? `via=${op.via}` : ''].filter(Boolean);
  return `moss://anotar${partes.length ? `?${partes.join('&')}` : ''}`;
}

/** Un valor de un enlace, sin el % de la URL (y el «+» de URLSearchParams como espacio); mal escrito, null. */
function deEnlace(x: string | undefined): string | null {
  try {
    return x ? decodeURIComponent(x.replace(/\+/g, ' ')).trim() || null : null;
  } catch {
    return null;
  }
}

/** Lo que dice un enlace de los widgets, o null si no es de estos. Sirve con la URL o con el camino. */
export function leerEnlace(url: string): Enlace | null {
  const m = url.trim().match(/^(?:moss:\/*|\/)?([a-z]+)\/?(?:\?(.*))?$/i);
  if (!m) return null;
  const donde = m[1].toLowerCase();
  if (SECCIONES.includes(donde)) return { seccion: donde as SeccionDeEnlace };
  if (donde === 'vincular') return { vincular: true };
  if (donde === 'peso' || donde === 'agua') return { hoja: donde };
  if (donde !== 'anotar' && donde !== 'meta') return null;
  const parametros = new Map((m[2] ?? '').split('&').filter(Boolean).map((p) => p.split('=') as [string, string]));
  if (donde === 'meta') {
    const ejercicio = deEnlace(parametros.get('ejercicio'));
    // Sin el ejercicio (o mal escrito), Fuerza igual: no es una pantalla que no existe.
    return { meta: ejercicio && ejercicio.length <= 120 ? { ejercicio } : {} };
  }
  const comida = parametros.get('comida');
  const via = parametros.get('via');
  return {
    anotar: {
      ...(comida && (COMIDAS as readonly string[]).includes(comida) ? { comida: comida as Comida } : {}),
      ...(via && VIAS.includes(via) ? { via: via as Via } : {}),
    },
  };
}
