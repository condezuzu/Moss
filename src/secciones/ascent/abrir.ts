// Ir a Progreso › Fuerza desde otra sección (la recuperación en Sueño, la fila de Perfil) y abrir la sección de Ascent
// desde Fuerza: lo hace Secciones.tsx, que pasa por Progreso. Y, en ella, la hoja de una meta con lo
// escrito («Reintentar», si no se pudo guardar): el pedido queda acá hasta que las metas de la sección se arman, así
// anda también con la sección cerrada.

import type { Borrador } from './HojaDeMeta';

let oyente: (() => void) | null = null;

export function alAbrirAscent(abrir: () => void): () => void {
  oyente = abrir;
  return () => {
    if (oyente === abrir) oyente = null;
  };
}

export function abrirAscent(): void {
  oyente?.();
}

let oyenteDeFuerza: (() => void) | null = null;

export function alIrAFuerza(ir: () => void): () => void {
  oyenteDeFuerza = ir;
  return () => {
    if (oyenteDeFuerza === ir) oyenteDeFuerza = null;
  };
}

export function irAFuerza(): void {
  oyenteDeFuerza?.();
}

let metaPedida: Borrador | null = null;
let alPedirLaMeta: ((b: Borrador) => void) | null = null;

/** Las metas de la sección, armadas: abren la hoja con lo que se pida y, si ya había algo pedido, enseguida. */
export function alReabrirLaMeta(abrir: (b: Borrador) => void): () => void {
  alPedirLaMeta = abrir;
  if (metaPedida) {
    const b = metaPedida;
    metaPedida = null;
    abrir(b);
  }
  return () => {
    if (alPedirLaMeta === abrir) alPedirLaMeta = null;
  };
}

/** Va a Fuerza, donde están las metas desde el 2/12/2026, y abre la hoja de la meta con lo escrito. */
export function reabrirLaMeta(b: Borrador): void {
  irAFuerza();
  if (alPedirLaMeta) alPedirLaMeta(b);
  else metaPedida = b;
}

/** Desvinculada, lo pedido ya no va. */
export function olvidarLaMetaPedida(): void {
  metaPedida = null;
}
