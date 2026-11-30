// Noches inventadas, con un sueño verdadero conocido, por la estimación del teléfono (sinReloj.ts): dónde falla y si
// avisa. No dice cuántas veces pasa cada cosa en la vida real ni qué tan exacta es Moss: para eso hay que comparar con un
// reloj (spec/sueno.md). El azar tiene semilla, así que da siempre lo mismo: si un cambio de la regla mueve un número, se
// ve acá (el del 28/11/2026 empeoró «madruga» sin que se notara), y la tabla se cambia solo si el cambio es el buscado.

import { expect, it } from '@jest/globals';

import { estimarNoche, nocheDeMoss, type Actividad, type Habitual } from './sinReloj';
import type { NochePropia } from './sueno';

const CLAVE = '2026-10-22', UY = -180, MIN = 60_000;
/** Las 18:00 del 21 en Uruguay: todo va en minutos desde ahí. */
const CERO = Date.parse('2026-10-21T21:00:00.000Z');
const NOCHES = 200;

type Azar = (a: number, b: number) => number;
function azar(semilla: number): Azar {
  let s = semilla >>> 0;
  return (a, b) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return a + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (b - a);
  };
}

const act = (desde: number, hasta: number, tipo: Actividad['tipo'] = 'movimiento'): Actividad => ({ desde: CERO + desde * MIN, hasta: CERO + hasta * MIN, tipo });
/** Usos sueltos del teléfono entre dos momentos, con el último justo en `hasta`. */
function usos(r: Azar, desde: number, hasta: number): Actividad[] {
  const l: Actividad[] = [];
  for (let t = desde; t < hasta - 8; t += r(15, 45)) l.push(act(t, Math.min(hasta, t + r(2, 8)), r(0, 1) < 0.5 ? 'pasos' : 'movimiento'));
  return [...l, act(hasta - 4, hasta)];
}
const tarde = (r: Azar, dormido: number) => usos(r, -300, dormido - r(10, 25));
/** El día siguiente: la primera vez que agarra el teléfono es `desde`. */
const dia = (r: Azar, desde: number) => [act(desde, desde + 5, 'pasos'), ...usos(r, desde + 14, Math.max(desde + 60, 1190))];

/** Una noche de quien se duerme en `T`: lo que vio el teléfono y cuánto durmió de verdad. */
type Arma = (r: Azar, T: number) => { actividad: Actividad[]; verdad: number };
type Entre = [number, number];
const seguida = (largo: Entre, agarra: Entre = [0, 8]): Arma => (r, T) => {
  const fin = T + r(...largo);
  return { actividad: [...tarde(r, T), ...dia(r, fin + r(...agarra))], verdad: fin - T };
};
/** Se despierta `cuando`, usa el teléfono y vuelve a dormirse. */
const cortada = (cuando: Entre, usa: Entre, vuelve: Entre, tipo?: Actividad['tipo']): Arma => (r, T) => {
  const fin = T + r(430, 500), en = T + r(...cuando), u = r(...usa), v = r(...vuelve);
  return { actividad: [...tarde(r, T), act(en, en + u, tipo), ...dia(r, fin + r(0, 8))], verdad: fin - T - u - v };
};
/** Se despierta del todo `cuando`, usa el teléfono y lo deja quieto 2 o 3 horas. */
const madruga = (cuando: Entre, usa: Entre, tipo?: Actividad['tipo']): Arma => (r, T) => {
  const en = T + r(...cuando), u = r(...usa);
  return { actividad: [...tarde(r, T), act(en, en + u, tipo), ...dia(r, en + u + r(120, 180))], verdad: en - T };
};
/** Deja el teléfono 2 o 3 horas antes de acostarse y lo usa en la cama. */
const enLaCama = (usa: Entre): Arma => (r, T) => {
  const fin = T + r(430, 500), u = r(...usa), cama = T - r(10, 25) - u;
  return { actividad: [...usos(r, -300, cama - r(120, 180)), act(cama, cama + u), ...dia(r, fin + r(0, 8))], verdad: fin - T };
};
const CASOS: Record<string, Arma> = {
  'noche normal': seguida([430, 500]),
  'noche de 4 a 5 h': seguida([240, 295]),
  'mira la hora, 1 a 3 min': cortada([130, 260], [1, 3], [3, 10]),
  'baño con pasos, 4 a 8 min': cortada([130, 260], [4, 8], [5, 15], 'pasos'),
  'baño con pasos a las 4 a 6 h': cortada([240, 360], [4, 8], [5, 15], 'pasos'),
  'despierta y usa 20 a 50 min': cortada([130, 260], [20, 50], [10, 30]),
  'insomnio, usa 70 a 110 min': cortada([130, 260], [70, 110], [10, 30]),
  'lo deja 2 h y usa 5 a 15 min en la cama': enLaCama([5, 15]),
  'lo deja 2 h y usa 25 a 55 min en la cama': enLaCama([25, 55]),
  'madruga, usa 5 a 15 min': madruga([250, 330], [5, 15]),
  'madruga, usa 25 a 50 min': madruga([250, 330], [25, 50]),
  'madruga con pasos': madruga([250, 330], [4, 8], 'pasos'),
  'madruga a las 3 a 4 h, usa 25 a 50 min': madruga([180, 240], [25, 50]),
  'alarma y 1 h más': (r, T) => {
    const fin = T + r(430, 500), alarma = fin - r(60, 80);
    return { actividad: [...tarde(r, T), act(alarma, alarma + 1), ...dia(r, fin + r(0, 8))], verdad: fin - T - r(3, 10) };
  },
  'tarda 45 a 120 min en agarrarlo': seguida([430, 500], [45, 120]),
};
/** A qué hora se duerme: 21:30, 0:00 y 2:30. */
const HORARIOS = [210, 360, 510];

/** Lo que cuenta la app como dormido, con los despertares guardados como en nocheSinReloj.ts. */
function dormido(actividad: Actividad[], habitual: Habitual | null) {
  const e = estimarNoche({ clave: CLAVE, zona: UY, actividad, habitual });
  if (!e) return null;
  const iso = (m: number) => new Date(CERO + Math.round(m) * MIN).toISOString();
  const horas = { dormirse: iso(e.dormirse), despertar: iso(e.despertar) };
  const despertares = e.despertares.map((x) => ({ desde: iso(x.desde), hasta: iso(x.hasta) })).filter((x) => x.desde < x.hasta);
  const np: NochePropia = { fecha: CLAVE, actualizado: horas.despertar, hora: { ...horas, origen: 'estimada', confianza: e.confianza, estimada: { ...horas, despertares } } };
  return { minutos: nocheDeMoss(np, UY)!.dormido, segura: e.confianza === 'alta' };
}

/**
 * De cada 100 noches: cuántas quedan mal (más de 1 h de error), cuántas mal y con confianza alta, que son las que Moss
 * no pregunta, cuántas con confianza alta en total y en cuántas no hay noche.
 */
function medir(arma: Arma, T0: number, habitual: Habitual | null) {
  let mal = 0, malYSegura = 0, segura = 0, sinNoche = 0;
  for (let i = 0; i < NOCHES; i++) {
    const r = azar(1000 * T0 + i);
    const { actividad, verdad } = arma(r, T0 + r(-25, 25));
    const x = dormido(actividad, habitual);
    if (!x) { sinNoche++; continue; }
    const falla = Math.abs(x.minutos - verdad) > 60;
    if (falla) mal++;
    if (x.segura) segura++;
    if (falla && x.segura) malYSegura++;
  }
  return [mal, malYSegura, segura, sinNoche].map((n) => Math.round((100 * n) / NOCHES)).join(' ');
}

const tabla = (habitual: (T0: number) => Habitual | null) =>
  Object.fromEntries(Object.entries(CASOS).map(([nombre, arma]) => [nombre, HORARIOS.map((T0) => medir(arma, T0, habitual(T0)))]));

// Cada celda: mal, mal y segura, segura, sin noche (de cada 100), para quien se duerme a las 21:30, 0:00 y 2:30.
it('con historia', () => {
  expect(tabla((T0) => ({ dormirse: T0, despertar: T0 + 465, noches: 10 }))).toEqual({
    'noche normal': ['0 0 100 0', '0 0 100 0', '0 0 100 0'],
    'noche de 4 a 5 h': ['0 0 25 38', '0 0 32 0', '0 0 24 0'],
    'mira la hora, 1 a 3 min': ['0 0 100 0', '0 0 100 0', '0 0 100 0'],
    'baño con pasos, 4 a 8 min': ['0 0 82 0', '0 0 81 0', '0 0 82 0'],
    'baño con pasos a las 4 a 6 h': ['0 0 1 0', '2 2 2 0', '1 1 1 0'],
    'despierta y usa 20 a 50 min': ['0 0 82 0', '0 0 81 0', '0 0 82 0'],
    'insomnio, usa 70 a 110 min': ['36 0 0 2', '0 0 0 0', '0 0 0 0'],
    'lo deja 2 h y usa 5 a 15 min en la cama': ['0 0 100 0', '0 0 100 0', '0 0 100 0'],
    'lo deja 2 h y usa 25 a 55 min en la cama': ['0 0 100 0', '0 0 100 0', '0 0 100 0'],
    'madruga, usa 5 a 15 min': ['100 8 8 0', '100 9 9 0', '100 10 10 0'],
    'madruga, usa 25 a 50 min': ['100 0 0 0', '100 0 0 0', '100 0 0 0'],
    'madruga con pasos': ['100 0 0 0', '100 0 0 0', '100 0 0 0'],
    'madruga a las 3 a 4 h, usa 25 a 50 min': ['100 95 95 0', '100 92 92 0', '100 95 95 0'],
    'alarma y 1 h más': ['0 0 100 0', '0 0 100 0', '0 0 100 0'],
    'tarda 45 a 120 min en agarrarlo': ['83 68 86 0', '82 68 86 0', '84 71 87 0'],
  });
});

it('las primeras noches, sin historia', () => {
  expect(tabla(() => null)).toEqual({
    'noche normal': ['0 0 0 0', '0 0 0 0', '0 0 0 0'],
    'noche de 4 a 5 h': ['0 0 0 38', '0 0 0 0', '0 0 0 0'],
    'mira la hora, 1 a 3 min': ['84 0 0 1', '0 0 0 0', '0 0 0 0'],
    'baño con pasos, 4 a 8 min': ['84 0 0 1', '0 0 0 0', '0 0 0 0'],
    'baño con pasos a las 4 a 6 h': ['2 0 0 0', '3 0 0 0', '2 0 0 0'],
    'despierta y usa 20 a 50 min': ['76 0 0 3', '0 0 0 0', '34 0 0 0'],
    'insomnio, usa 70 a 110 min': ['36 0 0 2', '0 0 0 0', '34 0 0 0'],
    'lo deja 2 h y usa 5 a 15 min en la cama': ['0 0 0 0', '0 0 0 0', '100 0 0 0'],
    'lo deja 2 h y usa 25 a 55 min en la cama': ['0 0 0 0', '0 0 0 0', '25 0 0 0'],
    'madruga, usa 5 a 15 min': ['97 0 0 4', '100 0 0 0', '100 0 0 0'],
    'madruga, usa 25 a 50 min': ['47 0 0 1', '100 0 0 0', '0 0 0 0'],
    'madruga con pasos': ['97 0 0 4', '100 0 0 0', '100 0 0 0'],
    'madruga a las 3 a 4 h, usa 25 a 50 min': ['16 0 0 84', '100 0 0 0', '53 0 0 0'],
    'alarma y 1 h más': ['0 0 0 0', '0 0 0 0', '0 0 0 0'],
    'tarda 45 a 120 min en agarrarlo': ['83 0 0 0', '82 0 0 0', '84 0 0 0'],
  });
});
