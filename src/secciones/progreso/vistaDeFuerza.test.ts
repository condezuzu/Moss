// Lo que muestra Progreso › Fuerza con cada combinación de datos: qué se dice, qué se calla y qué falta.

import { describe, expect, it, jest } from '@jest/globals';

import type { Estado } from '@/almacen/almacen';
import type { DeAscent } from '@/almacen/ascent';
import type { Linea } from '@/dominio/alrededorDelEntreno';
import { diaDeLaSemana, sumarDias, type ClaveDia } from '@/dominio/fechas';
import type { Noche } from '@/dominio/sueno';
import { calcularHoy } from '../ascent/vista';
import { calcularPersona, type Sueno } from '../persona';
import { calcularFuerza, ejerciciosConFuerza, hoyDeFuerza } from './vistaDeFuerza';

jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'es-UY', regionCode: 'UY' }] }));

const HOY = '2026-11-25';
const DIAS = 84;
const en = (dia: ClaveDia, hora: number) => {
  const [a, m, d] = dia.split('-').map(Number);
  return new Date(a, m - 1, d, hora).toISOString();
};

type Opciones = {
  objetivo?: 'bajar' | 'subir' | 'mantener';
  /** Lo que cambian en las 12 semanas, en kilos y en %; null, sin pesadas o sin entrenamientos. */
  peso?: number | null;
  fuerza?: number | null;
  /** Los minutos que cambió el sueño en las últimas 4 semanas. */
  sueno?: number;
  reps?: number | null;
  /** Desde cuándo va este objetivo, en semanas. */
  desde?: number;
  cuidados?: string[];
  sexo?: 'f' | 'm';
  sinDeficit?: boolean;
  lineas?: Linea[];
};

const EJERCICIOS = [['sentadilla', 100], ['press_banca', 70], ['peso_muerto', 120]] as const;

function vista(o: Opciones = {}) {
  // Siempre los mismos números, con un poco de ruido.
  let s = 7;
  const ruido = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646 - 0.5;
  };
  const { peso = -3.5, fuerza = 0, reps = 6, objetivo = 'bajar', desde = 12 } = o;
  const pesos = peso === null ? [] : Array.from({ length: DIAS / 2 + 1 }, (_, i) => ({
    fecha: sumarDias(HOY, 2 * i - DIAS), kg: 80 + (peso * 2 * i) / DIAS + ruido() * 0.5, origen: 'manual' as const, momento: en(HOY, 8),
  }));
  const sesiones = fuerza === null ? [] : Array.from({ length: DIAS - 1 }, (_, i) => i + 1)
    .reverse()
    .map((hace) => ({ fecha: sumarDias(HOY, -hace), avance: 1 - hace / DIAS }))
    .filter((x) => [1, 3, 5].includes(diaDeLaSemana(x.fecha)))
    .map(({ fecha, avance }) => ({
      fecha, series: 9, kilos: 5000, minutos: 60, inicio: en(fecha, 18),
      ejercicios: EJERCICIOS.map(([id, kg]) => ({
        id, nombre: id, musculos: ['piernas'], carga: 'total',
        series: [0, 1, 2].map(() => ({ kilos: kg * (1 + (fuerza / 100) * avance + ruido() * 0.03), reps, rir: null })),
      })),
    }));
  const noches = Object.fromEntries(Array.from({ length: DIAS }, (_, i) => [sumarDias(HOY, -i), 450 + (i < 28 ? (o.sueno ?? 0) : 0) + ruido() * 20]));
  const d = { sesiones, marcas: [], rutina: null, siente: null, noches } as unknown as DeAscent;
  const inicio = sumarDias(HOY, -7 * desde);
  const e = {
    hoy: HOY,
    perfil: { sexo: o.sexo ?? 'm', alturaCm: 178, actividad: 'algo', objetivo, ritmo: 'recomendado', pesoMeta: objetivo === 'subir' ? 90 : 72, nacimiento: 1992, sinDeficit: o.sinDeficit, actualizado: en(HOY, 8) },
    pesos, medidas: [], registros: new Map(), noches: new Map(),
    metas: [{ desde: inicio, kcal: 2150, proteina: 165, carbohidratos: 215, grasas: 70, gasto: 2650, motivo: 'inicial', momento: en(HOY, 8) }],
    inicioDelObjetivo: inicio, plazo: null, respuestas: null, verEntreno: true,
    entreno: { dias: [1, 3, 5], hora: 18 * 60, minutos: 60 },
    cuidados: o.cuidados ? { marcados: o.cuidados, datos: {} } : null,
  } as unknown as Estado;
  const sueno = { deEjemplo: false, noches: [] as Noche[], necesidad: 480 } as unknown as Sueno;
  const persona = calcularPersona(e);
  const h = calcularHoy({ e, d, sueno, persona, ahora: new Date(2026, 10, 25, 10) });
  return calcularFuerza(h, { e, d, sueno, persona, lineas: o.lineas ?? [] });
}

const carriles = (o: Opciones = {}) => vista(o).semanas?.carriles.map((c) => c.clave) ?? [];

describe('tus últimas semanas', () => {
  it('bajando con la fuerza que se mantiene: buen camino, y las tres líneas del mismo largo', () => {
    const { semanas, falta } = vista();
    expect(semanas).toMatchObject({ fuerza: 'seMantiene', peso: { estado: 'baja' }, cierre: 'buenCamino', coincide: null });
    expect(semanas!.carriles.map((c) => c.clave)).toEqual(['peso', 'fuerza', 'sueno']);
    expect(new Set(semanas!.carriles.map((c) => c.serie.length)).size).toBe(1);
    expect(falta).toBeNull();
  });

  it('con la fuerza bajando no juzga, y dice con qué coincide: el peso, el sueño, los dos o nada', () => {
    const con = (peso: number, sueno: number) => {
      const { semanas } = vista({ fuerza: -16, peso, sueno });
      expect(semanas).toMatchObject({ fuerza: 'baja', cierre: null });
      return semanas!.coincide!;
    };
    expect(con(0, 0)).toEqual({ kg: null, minutos: null });
    expect(con(-5, 0)).toEqual({ kg: expect.any(Number), minutos: null });
    expect(con(0, -60)).toEqual({ kg: null, minutos: expect.any(Number) });
    expect(con(-5, -60)).toEqual({ kg: expect.any(Number), minutos: expect.any(Number) });
  });

  it('con un objetivo de hace poco muestra las líneas, sin juzgar', () => {
    expect(vista({ desde: 3 }).semanas).toMatchObject({ fuerza: 'seMantiene', cierre: null });
  });

  it('con una meta «sin déficit» no juzga el peso', () => {
    expect(vista({ sinDeficit: true }).semanas).toMatchObject({ fuerza: 'seMantiene', cierre: null });
  });
});

describe('lo que falta', () => {
  it('sin repeticiones anotadas no hay fuerza ni ejercicios, y se aconseja anotarlas', () => {
    expect(carriles({ reps: null })).toEqual(['peso', 'sueno']);
    expect(vista({ reps: null })).toMatchObject({ semanas: { fuerza: 'noSeSabe' }, falta: 'fuerza', ejercicios: null });
  });

  it('sin pesadas, el peso del ejemplo nunca se muestra: se aconseja pesarse', () => {
    expect(carriles({ peso: null })).toEqual(['fuerza', 'sueno']);
    expect(vista({ peso: null })).toMatchObject({ semanas: { peso: { estado: 'noSeSabe', kg: null }, cierre: null }, falta: 'peso' });
  });

  it('sin entrenamientos en Ascent, el consejo de hoy va solo si no hay una recomendación', () => {
    expect(vista({ fuerza: null })).toMatchObject({ consejoDeHoy: true, ejercicios: null, falta: 'fuerza' });
    expect(vista().consejoDeHoy).toBe(false);
    expect(vista({ fuerza: null, lineas: [{ comida: 'merienda', clase: 'previa', hora: 18 * 60 }] }).consejoDeHoy).toBe(false);
  });
});

describe('los cuidados', () => {
  it('con un trastorno de la alimentación no se ve el peso, no se juzga y no se recomienda pesarse', () => {
    expect(carriles({ cuidados: ['tca'] })).toEqual(['fuerza', 'sueno']);
    const v = vista({ cuidados: ['tca'], fuerza: -16, peso: -5 });
    expect(v.semanas).toMatchObject({ fuerza: 'baja', peso: { estado: 'noSeSabe', kg: null }, cierre: null, coincide: { kg: null } });
    expect(v.falta).toBeNull();
    expect(vista({ cuidados: ['tca'], fuerza: null }).consejoDeHoy).toBe(false);
    // Sin pesadas no hay reglas: tampoco.
    expect(vista({ cuidados: ['tca'], peso: null }).falta).toBeNull();
    expect(vista({ cuidados: ['tca'], peso: null, fuerza: null }).consejoDeHoy).toBe(false);
  });

  it('en el embarazo y la lactancia tampoco se ve el peso', () => {
    for (const cual of ['embarazo', 'lactancia']) {
      expect(carriles({ sexo: 'f', cuidados: [cual] })).toEqual(['fuerza', 'sueno']);
      expect(vista({ sexo: 'f', cuidados: [cual], peso: null }).falta).toBeNull();
    }
  });

  it('con otro cuidado, el peso se ve como siempre', () => {
    expect(carriles({ cuidados: ['hipertension'] })).toEqual(['peso', 'fuerza', 'sueno']);
  });
});

describe('tus ejercicios', () => {
  it('tres como mucho, con su estado y una línea de 12 semanas', () => {
    const { ejercicios } = vista();
    expect(ejercicios).toHaveLength(3);
    for (const x of ejercicios!) {
      expect(x.estado).not.toBe('noSeSabe');
      expect(x.serie).toHaveLength(12);
    }
  });

  it('cuentan los multiarticulares con bastantes sesiones; sin ninguno, todos', () => {
    const dias = [1, 4, 8, 11].map((n) => sumarDias(HOY, -n));
    const sesion = (fecha: ClaveDia, id: string) => ({ fecha, inicio: Date.parse(en(fecha, 18)), bloques: [{ id, ejercicio: id, series: [{ peso: 20, reps: 10, rir: null }] }] });
    const de = (...xs: object[]) => ejerciciosConFuerza({ hoy: HOY, sesiones: xs } as unknown as Parameters<typeof ejerciciosConFuerza>[0]).map((x) => x.e.id);
    const curl = dias.map((f) => sesion(f, 'curl_barra'));
    expect(de(...curl, sesion(dias[0], 'sentadilla'))).toEqual(['curl_barra', 'sentadilla']);
    expect(de(...curl, ...dias.map((f) => sesion(f, 'sentadilla')))).toEqual(['sentadilla']);
  });
});

describe('lo de hoy', () => {
  const previa: Linea = { comida: 'merienda', clase: 'previa', hora: 18 * 60 };
  const snack: Linea = { comida: 'merienda', clase: 'snackPrevio', hora: 18 * 60 };
  const despues: Linea = { comida: 'cena', clase: 'despues', hora: 18 * 60 };
  const con = (como: 'prevista' | 'hecha', inicio: number) => ({ sesion: { como, nombre: 'Piernas', inicio, minutos: 60, bloques: null } });

  it('antes de entrenar, lo de antes; con la sesión en Ascent, lo de después', () => {
    expect(hoyDeFuerza(con('prevista', 18 * 60), [despues, previa], 600)).toMatchObject({ momento: 'antes', sesion: 'Piernas', linea: previa });
    expect(hoyDeFuerza(con('hecha', 8 * 60), [previa, despues], 600)).toMatchObject({ momento: 'despues', sesion: 'Piernas', linea: despues });
  });

  it('sin la sesión en Ascent nunca dice que ya entrenaste, aunque haya pasado la hora', () => {
    expect(hoyDeFuerza({ sesion: null }, [despues], 22 * 60)).toBeNull();
  });

  it('el snack, solo mientras queda tiempo para comerlo', () => {
    expect(hoyDeFuerza(con('prevista', 18 * 60), [snack], 16 * 60)).toMatchObject({ linea: snack });
    expect(hoyDeFuerza(con('prevista', 18 * 60), [snack], 17 * 60 + 45)).toBeNull();
  });

  it('nombra la sesión solo si es a esa hora', () => {
    expect(hoyDeFuerza(con('prevista', 8 * 60), [previa], 600)).toMatchObject({ hora: 18 * 60, sesion: null });
  });
});
