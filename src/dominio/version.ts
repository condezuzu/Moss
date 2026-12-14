// Si una versión de Moss («1.1.1») es más vieja que otra («1.2.0»): para pedir la nueva (PEDIR_VERSION, banderas.ts).

/** Número por número; lo que falta cuenta como 0 («1.2» es «1.2.0»). */
export function esMasVieja(esta: string, otra: string): boolean {
  const a = esta.split('.').map((x) => parseInt(x, 10) || 0);
  const b = otra.split('.').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0);
  }
  return false;
}
