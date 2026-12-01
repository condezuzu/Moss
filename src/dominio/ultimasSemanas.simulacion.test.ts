// Cuántas veces se equivocan la fuerza en conjunto y la cintura (ultimasSemanas.ts) con cambios verdaderos conocidos. El
// ruido de la fuerza no es solo de cada serie: un mal día y una mala semana bajan todos los ejercicios a la vez. No dice
// cuánto se equivoca con personas de verdad: cuánto se comparte ese ruido es un supuesto. El azar tiene semilla, así que
// da siempre lo mismo: si un cambio de la regla mueve un número, se ve acá.

import { expect, it } from '@jest/globals';

import type { Medidas } from './cuerpo';
import { sumarDias } from './fechas';
import { SIGMA } from './progresoCompartido';
import { cinturaReciente, fuerzaEnConjunto } from './ultimasSemanas';

const VECES = 1500;

function azar(semilla: number): () => number {
  let s = semilla >>> 0;
  const uno = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return () => Math.sqrt(-2 * Math.log(uno() + 1e-12)) * Math.cos(2 * Math.PI * uno());
}

/** Cuánto del ruido se comparte entre los ejercicios: lo del día y lo de la semana. */
const RUIDOS = { propio: [0, 0], mitad: [0.3, 0.2], casiTodo: [0.4, 0.4] } as const;

/**
 * En %, cuántas veces dice cada cosa si la fuerza cambió `real` % en la ventana: sube / se mantiene / baja / no se sabe.
 * La última sesión es hoy; `ultimaSemana`, en %, es cuánto menos se levantó en los últimos 7 días (una descarga, un viaje).
 */
function fuerza(ejercicios: number, veces: number, semanas: number, real: number, ruido: keyof typeof RUIDOS, ultimaSemana = 0): string {
  const normal = azar(ejercicios * 1000 + veces * 100 + semanas + real * 7 + ruido.length);
  const [dia, semana] = RUIDOS[ruido];
  const sigma = SIGMA.entrenado / 100;
  const dice = { sube: 0, seMantiene: 0, baja: 0, noSeSabe: 0 };
  for (let k = 0; k < VECES; k++) {
    const dias = Array.from({ length: semanas * veces }, normal);
    const semanasMalas = Array.from({ length: semanas + 1 }, normal);
    const largo = semanas - 1 / veces;
    const puntos = Array.from({ length: ejercicios }, () => dias.map((d, i) => {
      const desde = i / veces;
      const y = (real / 100) * (desde / largo) + (largo - desde < 1 ? ultimaSemana / 100 : 0)
        + sigma * (Math.sqrt(dia) * d + Math.sqrt(semana) * semanasMalas[Math.floor(desde)] + Math.sqrt(1 - dia - semana) * normal());
      return { t: desde - largo, e1rm: 100 * Math.exp(y) };
    }));
    dice[fuerzaEnConjunto(puntos, { semanas, entrenado: true })]++;
  }
  return [dice.sube, dice.seMantiene, dice.baja, dice.noSeSabe].map((n) => ((100 * n) / VECES).toFixed(0)).join(' / ');
}

it('la fuerza: sin ningún cambio, casi nunca dice que baja, aunque el ruido se comparta', () => {
  expect(Object.fromEntries([[1, 1], [3, 1], [3, 2], [5, 1]].flatMap(([ej, veces]) =>
(Object.keys(RUIDOS) as (keyof typeof RUIDOS)[]).map((r) => [`${ej} ejercicios, ${veces} por semana, 12 semanas, ruido ${r}`, fuerza(ej, veces, 12, 0, r)])))).toMatchInlineSnapshot(`
{
  "1 ejercicios, 1 por semana, 12 semanas, ruido casiTodo": "4 / 19 / 0 / 76",
  "1 ejercicios, 1 por semana, 12 semanas, ruido mitad": "3 / 21 / 0 / 76",
  "1 ejercicios, 1 por semana, 12 semanas, ruido propio": "4 / 21 / 0 / 75",
  "3 ejercicios, 1 por semana, 12 semanas, ruido casiTodo": "6 / 41 / 1 / 51",
  "3 ejercicios, 1 por semana, 12 semanas, ruido mitad": "6 / 56 / 1 / 38",
  "3 ejercicios, 1 por semana, 12 semanas, ruido propio": "3 / 83 / 0 / 14",
  "3 ejercicios, 2 por semana, 12 semanas, ruido casiTodo": "8 / 53 / 1 / 37",
  "3 ejercicios, 2 por semana, 12 semanas, ruido mitad": "7 / 73 / 0 / 19",
  "3 ejercicios, 2 por semana, 12 semanas, ruido propio": "3 / 96 / 0 / 1",
  "5 ejercicios, 1 por semana, 12 semanas, ruido casiTodo": "8 / 40 / 2 / 50",
  "5 ejercicios, 1 por semana, 12 semanas, ruido mitad": "7 / 62 / 1 / 30",
  "5 ejercicios, 1 por semana, 12 semanas, ruido propio": "3 / 95 / 0 / 2",
}
`);
});

it('la fuerza: una semana floja, el mismo día que se entrena, casi nunca alcanza para decir que baja', () => {
  expect(Object.fromEntries([[-10, 2], [-10, 3], [-15, 2]].map(([floja, veces]) => [
`3 ejercicios, ${veces} por semana, la última semana ${floja} %`, fuerza(3, veces, 12, 0, 'propio', floja)]
))).toMatchInlineSnapshot(`
{
  "3 ejercicios, 2 por semana, la última semana -10 %": "0 / 0 / 0 / 99",
  "3 ejercicios, 2 por semana, la última semana -15 %": "0 / 0 / 0 / 100",
  "3 ejercicios, 3 por semana, la última semana -10 %": "0 / 0 / 0 / 100",
}
`);
});

it('la fuerza: cuánto ve un cambio de verdad, con la mitad del ruido compartido', () => {
  expect(Object.fromEntries([8, 12].flatMap((semanas) => [10, 5, -5, -10].map((real) =>
    [`3 ejercicios, 1 por semana, ${semanas} semanas, cambió ${real} %`, fuerza(3, 1, semanas, real, 'mitad')])))).toMatchInlineSnapshot(`
{
  "3 ejercicios, 1 por semana, 12 semanas, cambió -10 %": "0 / 0 / 92 / 8",
  "3 ejercicios, 1 por semana, 12 semanas, cambió -5 %": "0 / 11 / 35 / 54",
  "3 ejercicios, 1 por semana, 12 semanas, cambió 10 %": "99 / 0 / 0 / 1",
  "3 ejercicios, 1 por semana, 12 semanas, cambió 5 %": "65 / 12 / 0 / 24",
  "3 ejercicios, 1 por semana, 8 semanas, cambió -10 %": "0 / 0 / 75 / 25",
  "3 ejercicios, 1 por semana, 8 semanas, cambió -5 %": "0 / 12 / 25 / 63",
  "3 ejercicios, 1 por semana, 8 semanas, cambió 10 %": "94 / 0 / 0 / 6",
  "3 ejercicios, 1 por semana, 8 semanas, cambió 5 %": "55 / 9 / 0 / 35",
}
`);
});

/** En %, cuántas veces dice «menos» con tres medidas en 7 semanas, si cambió `real` cm y cada una tiene ese error. */
function cintura(error: number, real: number): string {
  const normal = azar(Math.round(error * 100) + real * 13);
  const hoy = '2026-11-30';
  let menos = 0;
  for (let k = 0; k < VECES * 4; k++) {
    const medidas = [0, 0.5, 1].map((f): Medidas => ({ fecha: sumarDias(hoy, Math.round(-49 * (1 - f))), cintura: Math.round((88 + real * f + error * normal()) * 2) / 2, actualizado: '' }));
    if (cinturaReciente(medidas, hoy)!.estado === 'menos') menos++;
  }
  return ((100 * menos) / (VECES * 4)).toFixed(0);
}

it('la cintura: cuántas veces dice que bajó', () => {
  expect(Object.fromEntries([1, 1.9].flatMap((error) => [0, -2, -3, -5].map((real) => [`error de ${error} cm, cambió ${real} cm`, cintura(error, real)])))).toMatchInlineSnapshot(`
{
  "error de 1 cm, cambió -2 cm": "27",
  "error de 1 cm, cambió -3 cm": "52",
  "error de 1 cm, cambió -5 cm": "90",
  "error de 1 cm, cambió 0 cm": "2",
  "error de 1.9 cm, cambió -2 cm": "29",
  "error de 1.9 cm, cambió -3 cm": "39",
  "error de 1.9 cm, cambió -5 cm": "64",
  "error de 1.9 cm, cambió 0 cm": "10",
}
`);
});
