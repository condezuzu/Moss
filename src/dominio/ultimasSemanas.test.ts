import { describe, expect, it } from '@jest/globals';

import { tendencia, type Pesada } from './control';
import type { Medidas } from './cuerpo';
import { sumarDias } from './fechas';
import { tendenciaDeFuerza, type PuntoDeFuerza } from './progresoCompartido';
import {
  cambioDePeso, cierreDe, cinturaReciente, coincidencias, estadoDelEjercicio, fuerzaEnConjunto, fuerzaPorSemana, kilosPorSemana, pesoPorSemana, resumenDeKilos, suenoPorSemana, ventana,
  type EntradaDelCierre,
} from './ultimasSemanas';

const HOY = '2026-11-30';
const hace = (dias: number) => sumarDias(HOY, -dias);

/** Un ejercicio, una vez por semana: cuánto cambia en total (en %) y cuánto se aparta cada sesión. */
const ejercicio = (kg: number, pct: number, semanas = 10, ruido = [1, -1, 0.5, -0.5]): PuntoDeFuerza[] =>
  Array.from({ length: semanas }, (_, i) => ({ t: i - semanas + 1, e1rm: kg * (1 + (pct * i) / (semanas - 1) / 100 + ruido[i % ruido.length] / 100) }));
/** Pesadas cada dos días, de `desde` a `hasta` kilos. */
const pesadas = (dias: number, desde: number, hasta: number, ultima = 0): Pesada[] =>
  Array.from({ length: Math.floor((dias - ultima) / 2) + 1 }, (_, i) => ({ fecha: hace(dias - 2 * i), kg: desde + ((hasta - desde) * 2 * i) / dias }));

describe('cuántas semanas se miran', () => {
  it('12 semanas o, si fue hace 7 o más, desde que se fijó el objetivo', () => {
    expect(ventana(HOY, null)).toEqual({ semanas: 12, conObjetivo: true });
    expect(ventana(HOY, hace(200))).toEqual({ semanas: 12, conObjetivo: true });
    expect(ventana(HOY, hace(60))).toEqual({ semanas: 8, conObjetivo: true });
    expect(ventana(HOY, hace(49))).toEqual({ semanas: 7, conObjetivo: true });
  });
  it('con un objetivo más nuevo se miran las 12, sin decir si va bien para él', () => {
    expect(ventana(HOY, hace(48))).toEqual({ semanas: 12, conObjetivo: false });
    expect(ventana(HOY, HOY)).toEqual({ semanas: 12, conObjetivo: false });
  });
});

describe('la fuerza en conjunto', () => {
  const o = { semanas: 12, entrenado: true };
  const tres = (pct: number, semanas = 10) => [ejercicio(100, pct, semanas), ejercicio(60, pct, semanas), ejercicio(140, pct, semanas)];
  it('sube, se mantiene y baja', () => {
    expect(fuerzaEnConjunto(tres(12), o)).toBe('sube');
    expect(fuerzaEnConjunto(tres(0), o)).toBe('seMantiene');
    expect(fuerzaEnConjunto(tres(-12), o)).toBe('baja');
  });
  it('los kilos de cada ejercicio no cambian la cuenta: cada uno va contra su promedio', () => {
    // Al principio, solo el pesado; al final, solo el liviano. Ninguno cambió.
    const pesado = ejercicio(180, 0, 10).slice(0, 6);
    const liviano = ejercicio(40, 0, 10).slice(4);
    expect(fuerzaEnConjunto([pesado, liviano], o)).not.toBe('baja');
  });
  it('baja menos del 5 %: no se dice que baja', () => {
    const exacto = [ejercicio(100, -4, 12, [0]), ejercicio(60, -4, 12, [0]), ejercicio(140, -4, 12, [0]), ejercicio(80, -4, 12, [0])];
    expect(fuerzaEnConjunto(exacto, o)).not.toBe('baja');
  });
  it('sin datos, con pocos días, con pocas semanas o con pocas sesiones por ejercicio: todavía no se sabe', () => {
    expect(fuerzaEnConjunto([], o)).toBe('noSeSabe');
    expect(fuerzaEnConjunto(tres(12, 7), o)).toBe('noSeSabe');
    expect(fuerzaEnConjunto([ejercicio(100, 12, 10).slice(0, 2)], o)).toBe('noSeSabe');
    // Ocho sesiones, pero todas en las mismas cuatro semanas.
    const juntas = Array.from({ length: 8 }, (_, i) => ({ t: -i / 2, e1rm: 100 - i }));
    expect(fuerzaEnConjunto([juntas, juntas], o)).toBe('noSeSabe');
  });
  it('si hace más de 3 semanas que no se entrena, no se dice cómo viene', () => {
    const vieja = tres(12).map((e) => e.map((p) => ({ ...p, t: p.t - 4 })));
    expect(fuerzaEnConjunto(vieja, { ...o, semanas: 16 })).toBe('noSeSabe');
  });
  it('la sesión de hoy va con las de los 6 días anteriores: una semana floja no cuenta dos veces', () => {
    // Dos sesiones por semana, sin cambios, y la última semana más floja: hoy no puede decir otra cosa que mañana.
    const e1rm = [101, 99, 103, 99, 103, 103, 97, 101, 97, 101, 99, 100, 98, 100, 104, 101, 99, 98, 99, 99, 100, 98, 91, 91];
    const dias = e1rm.map((_, i) => 7 * Math.floor((e1rm.length - 1 - i) / 2) + ((e1rm.length - 1 - i) % 2 ? 3 : 0));
    const hoy = e1rm.map((kg, i) => ({ t: -dias[i] / 7, e1rm: kg }));
    const manana = hoy.map((p) => ({ ...p, t: p.t - 1 / 7 }));
    expect(fuerzaEnConjunto([hoy], o)).not.toBe('baja');
    expect(fuerzaEnConjunto([hoy], o)).toBe(fuerzaEnConjunto([manana], o));
    expect(estadoDelEjercicio(hoy, true)).toBe('sinSubida');
  });
  it('con la ventana más corta que tiene objetivo, se puede saber', () => {
    const { semanas, conObjetivo } = ventana(HOY, hace(49));
    expect(conObjetivo).toBe(true);
    const todosLosDias = (pct: number) => Array.from({ length: 49 }, (_, i) => ({ t: (i - 48) / 7, e1rm: 100 * (1 + (pct * i) / 4800) }));
    expect(fuerzaEnConjunto([todosLosDias(20)], { semanas, entrenado: true })).toBe('sube');
    expect(fuerzaEnConjunto([todosLosDias(-20)], { semanas, entrenado: true })).toBe('baja');
  });
  it('con un objetivo de hace poco, no dice lo contrario que todos los ejercicios, que miran 12 semanas', () => {
    // Tres ejercicios, dos veces por semana: lo que cambian en las primeras 5 semanas y en las últimas 7, en %.
    const doce = (antes: number, despues: number) => [100, 60, 140].map((kg) => Array.from({ length: 24 }, (_, i) => {
      const t = (i - 23) / 2;
      const pct = t <= -7 ? (antes * (t + 11.5)) / 4.5 : antes + (despues * (t + 7)) / 7;
      return { t, e1rm: kg * (1 + pct / 100 + [0.3, -0.3, 0.15, -0.15][i % 4] / 100) };
    }));
    for (const [antes, despues, dicen] of [[15, -8, 'sube'], [-40, 3, 'baja']] as const) {
      const ejercicios = doce(antes, despues);
      expect(ejercicios.map((x) => estadoDelEjercicio(x, true))).toEqual([dicen, dicen, dicen]);
      expect(fuerzaEnConjunto(ejercicios, { semanas: 7, entrenado: true })).toBe('noSeSabe');
    }
  });
  it('si todos los ejercicios suben con la regla de Ascent, no dice que la fuerza se mantiene', () => {
    const suave = Array.from({ length: 24 }, (_, i) => ({ t: (i - 23) / 2, e1rm: 100 * (1 + (2.5 * i) / 2300 + [1, -1, 0.5, -0.5][i % 4] / 100) }));
    expect(tendenciaDeFuerza(suave, { hoy: 0, entrenado: true }).estado).toBe('sube');
    expect(fuerzaEnConjunto([suave], o)).not.toBe('seMantiene');
    // Con otro que no sube, sí puede.
    expect(fuerzaEnConjunto([suave, ...tres(0, 12)], o)).toBe('seMantiene');
  });
  it('lo de antes de la ventana y lo que todavía no pasó no cuentan', () => {
    const conVieja = tres(0).map((e) => [{ t: -30, e1rm: 400 }, ...e, { t: 2, e1rm: 400 }]);
    expect(fuerzaEnConjunto(conVieja, o)).toBe('seMantiene');
  });
  it('para el dibujo, un valor por semana de la más vieja a esta, y null en las que no se entrenó', () => {
    const p: PuntoDeFuerza[] = [{ t: -3, e1rm: 100 }, { t: -2, e1rm: 100 }, { t: 0, e1rm: 100 }];
    expect(fuerzaPorSemana([p], 5)).toEqual([null, 100, 100, null, 100]);
    expect(fuerzaPorSemana([], 2)).toEqual([null, null]);
    // Una sesión de hace 6 días todavía es de esta semana.
    expect(fuerzaPorSemana([[{ t: -6 / 7, e1rm: 50 }, { t: -1, e1rm: 50 }, { t: -2, e1rm: 50 }]], 3)).toEqual([50, 50, 50].map(() => 100));
  });
});

describe('cada ejercicio', () => {
  it('dice «sube» o «todavía no se sabe» justo cuando lo dice la tendencia de Ascent', () => {
    for (const pct of [-15, -6, -2, 0, 2, 6, 15]) {
      for (const semanas of [4, 8, 12]) {
        const p = ejercicio(100, pct, semanas, [3, -3, 2, -1]);
        const deAscent = tendenciaDeFuerza(p, { hoy: 0, entrenado: true }).estado;
        const aca = estadoDelEjercicio(p, true);
        expect([aca === 'sube', aca === 'noSeSabe']).toEqual([deAscent === 'sube', deAscent === 'noSeSabe']);
      }
    }
  });
  it('si Ascent dice «sin subida clara», acá puede decir además que baja o que se mantiene', () => {
    expect(estadoDelEjercicio(ejercicio(100, -15, 12, [0.5, -0.5]), true)).toBe('baja');
    expect(estadoDelEjercicio(ejercicio(100, -2, 12, [1, -1]), true)).toMatch(/seMantiene|sinSubida/);
    // Si los kilos no son todo lo que se levanta, queda lo de Ascent.
    expect(estadoDelEjercicio(ejercicio(100, -15, 12, [0.5, -0.5]), true, false)).toBe('sinSubida');
    expect(estadoDelEjercicio(ejercicio(100, 15, 12, [0.5, -0.5]), true, false)).toBe('sube');
  });
});

describe('el peso', () => {
  const de = (ps: Pesada[], semanas = 12) => cambioDePeso(tendencia(ps, HOY), ps, HOY, semanas);
  it('baja, sube y queda igual', () => {
    expect(de(pesadas(70, 80, 76))).toMatchObject({ estado: 'baja' });
    expect(de(pesadas(70, 70, 73))).toMatchObject({ estado: 'sube' });
    expect(de(pesadas(70, 75, 75))).toMatchObject({ estado: 'igual' });
    const bajo = de(pesadas(70, 80, 76));
    expect(bajo.kg!).toBeLessThan(-3);
    expect(bajo.porSemana!).toBeCloseTo(-0.4, 1);
  });
  it('mira solo la ventana: lo de antes no cuenta', () => {
    const ps = [...pesadas(140, 90, 80, 72), ...pesadas(70, 80, 80)];
    expect(de(ps, 8)).toMatchObject({ estado: 'igual' });
  });
  it('sin pesadas, con menos de 4 semanas o si hace más de dos semanas que no se pesa, no se sabe', () => {
    expect(de([])).toEqual({ estado: 'noSeSabe', kg: null, porSemana: null });
    expect(de(pesadas(20, 80, 77))).toMatchObject({ estado: 'noSeSabe' });
    expect(de(pesadas(70, 80, 76, 16))).toMatchObject({ estado: 'noSeSabe' });
  });
  it('para el dibujo, la tendencia de cada semana', () => {
    const tt = new Map([[hace(14), 80], [hace(7), 79], [HOY, 78]]);
    expect(pesoPorSemana(tt, [{ fecha: hace(3), kg: 78 }], HOY, 4)).toEqual([null, 80, 79, 78]);
  });
  it('una semana después de la última pesada, la línea se corta: desde ahí no hay dato', () => {
    const ps = pesadas(70, 80, 76, 30);
    expect(pesoPorSemana(tendencia(ps, HOY), ps, HOY, 6)).toEqual([expect.any(Number), expect.any(Number), null, null, null, null]);
    expect(pesoPorSemana(tendencia(ps, HOY), [], HOY, 2)).toEqual([null, null]);
  });
});

describe('el sueño', () => {
  it('el promedio de cada semana, con tres noches o más', () => {
    const noches = new Map([[HOY, 420], [hace(1), 480], [hace(2), 450], [hace(7), 400], [hace(8), 400]]);
    expect(suenoPorSemana(noches, HOY, 2)).toEqual([null, 450]);
  });
});

describe('los kilos que mueves cada semana', () => {
  it('la suma de cada semana; antes de la primera sesión, nada, y una semana sin entrenar, 0', () => {
    const sesiones = [{ fecha: hace(15), kilos: 4000 }, { fecha: hace(6), kilos: 5000 }, { fecha: hace(2), kilos: 3000 }];
    expect(kilosPorSemana(sesiones, HOY, 4)).toEqual([null, 4000, 0, 8000]);
    expect(kilosPorSemana([], HOY, 2)).toEqual([null, null]);
  });

  it('las últimas 4 semanas contra las 4 de antes; sin las 8, solo cuánto', () => {
    const r = resumenDeKilos([5000, 5000, 5000, 5000, 6000, 5000, 6000, 7000]);
    expect(r.ahora).toBe(6000);
    expect(r.cambio).toBeCloseTo(0.2);
    expect(resumenDeKilos([null, null, 5000, 5000, 6000, 5000, 6000, 7000])).toEqual({ ahora: 6000, cambio: null });
    expect(resumenDeKilos([null, null])).toEqual({ ahora: null, cambio: null });
  });

  it('al volver de una pausa no compara: el mes anterior necesita kilos en 3 de sus 4 semanas', () => {
    expect(resumenDeKilos([300, 0, 0, 0, 18000, 18000, 18000, 18000])).toEqual({ ahora: 18000, cambio: null });
    expect(resumenDeKilos([0, 5000, 5000, 5000, 6000, 5000, 6000, 7000]).cambio).toBeCloseTo(6000 / 3750 - 1);
  });
});

describe('lo que coincidió mientras la fuerza bajaba', () => {
  const noches = (antes: number, ahora: number, cuantas = 28) =>
    new Map([...Array.from({ length: cuantas }, (_, k) => [hace(k), ahora] as const), ...Array.from({ length: cuantas }, (_, k) => [hace(28 + k), antes] as const)]);
  const con = (ps: Pesada[], n: Map<string, number>) => coincidencias({ hoy: HOY, tendencia: tendencia(ps, HOY), pesadas: ps, noches: n });
  it('el peso que bajó y lo que se durmió de menos', () => {
    const x = con(pesadas(70, 80, 75), noches(450, 400));
    expect(x.kg!).toBeGreaterThan(1);
    expect(x.minutos).toBe(50);
  });
  it('con la última pesada vieja o por una sola pesada rara, no dice cuánto bajó', () => {
    const nada = new Map<string, number>();
    expect(con(pesadas(70, 80, 72, 20), nada).kg).toBeNull();
    expect(con([{ fecha: hace(60), kg: 80 }, { fecha: hace(30), kg: 80 }, { fecha: hace(1), kg: 77 }], nada).kg).toBeNull();
  });
  it('dormir menos de 45 min de menos, subir de peso o tener pocas noches no coinciden con nada', () => {
    expect(con(pesadas(70, 75, 78), noches(450, 410))).toEqual({ kg: null, minutos: null });
    expect(con([], noches(480, 380, 10))).toEqual({ kg: null, minutos: null });
  });
});

describe('el cierre de la frase', () => {
  const baja = { estado: 'baja', kg: -2.1, porSemana: -0.35 } as const;
  const sube = { estado: 'sube', kg: 2, porSemana: 0.15 } as const;
  const igual = { estado: 'igual', kg: 0.2, porSemana: 0.02 } as const;
  const base: EntradaDelCierre = {
    fuerza: 'seMantiene', peso: baja, objetivo: 'bajar', pesoKg: 75, estado: 'enCamino', ritmoDelPlan: -0.37,
    ritmo: -0.35, rango: { desde: -0.45, hasta: -0.25 }, conObjetivo: true, callar: false,
  };
  const conRitmo = (ritmo: number) => ({ ritmo, rango: { desde: ritmo - 0.08, hasta: ritmo + 0.08 } });
  it('bajando, la fuerza se mantiene o sube: buen camino', () => {
    expect(cierreDe(base)).toBe('buenCamino');
    expect(cierreDe({ ...base, fuerza: 'sube' })).toBe('buenCamino');
  });
  it('nunca con la fuerza bajando o sin saberla', () => {
    expect(cierreDe({ ...base, fuerza: 'baja' })).toBeNull();
    expect(cierreDe({ ...base, fuerza: 'noSeSabe' })).toBeNull();
  });
  it('nunca si el plan de Progreso dice otra cosa, si va más rápido que el plan o con el objetivo recién puesto', () => {
    expect(cierreDe({ ...base, estado: 'despacio' })).toBeNull();
    expect(cierreDe({ ...base, estado: 'todaviaNo' })).toBeNull();
    expect(cierreDe({ ...base, peso: { ...baja, porSemana: -0.6 } })).toBeNull();
    expect(cierreDe({ ...base, conObjetivo: false })).toBeNull();
  });
  it('con «sin déficit» o un cuidado que no deja hablar del peso, nada', () => {
    expect(cierreDe({ ...base, callar: true })).toBeNull();
    expect(cierreDe({ ...base, callar: true, peso: { ...baja, porSemana: -1.2 } })).toBeNull();
  });
  it('bajando demasiado rápido, probar más lento', () => {
    expect(cierreDe({ ...base, ...conRitmo(-0.9), peso: { ...baja, porSemana: -0.9 } })).toBe('bajarMasLento');
  });
  it('nunca dice otra cosa que el plan de Progreso, que mira solo las últimas semanas', () => {
    // Despacio al principio y ahora mucho más rápido: para Progreso, adelantado.
    expect(cierreDe({ ...base, ...conRitmo(-0.74), peso: { ...baja, porSemana: -0.42 } })).toBeNull();
    // Rápido al principio y ahora quieto, al revés o sin saberse: no se recomienda ir más lento.
    expect(cierreDe({ ...base, ...conRitmo(-0.29), peso: { ...baja, porSemana: -0.95 } })).toBeNull();
    expect(cierreDe({ ...base, ...conRitmo(0.3), estado: 'alReves', peso: { ...baja, porSemana: -1.2 } })).toBeNull();
    expect(cierreDe({ ...base, ritmo: null, rango: null, peso: { ...baja, porSemana: -1.2 } })).toBeNull();
    const subir = { ...base, objetivo: 'subir', peso: { ...sube, porSemana: 0.5 }, ritmoDelPlan: 0.18 } as const;
    expect(cierreDe({ ...subir, ...conRitmo(-0.2), estado: 'alReves' })).toBeNull();
    expect(cierreDe({ ...base, objetivo: 'mantener', peso: igual, estado: 'seMueve', ritmoDelPlan: 0, ...conRitmo(0.26) })).toBeNull();
  });
  it('subiendo: buen camino solo si la fuerza también sube; si no y va rápido, probar más lento', () => {
    const subir = { ...base, ...conRitmo(0.15), objetivo: 'subir', peso: sube, ritmoDelPlan: 0.18 } as const;
    expect(cierreDe({ ...subir, fuerza: 'sube' })).toBe('buenCamino');
    expect(cierreDe(subir)).toBeNull();
    expect(cierreDe({ ...subir, ...conRitmo(0.3), peso: { ...sube, porSemana: 0.3 } })).toBe('subirMasLento');
    expect(cierreDe({ ...subir, ...conRitmo(0.5), fuerza: 'sube', peso: { ...sube, porSemana: 0.5 } })).toBe('subirMasLento');
  });
  it('yendo para el otro lado del objetivo, nada', () => {
    expect(cierreDe({ ...base, peso: sube })).toBeNull();
    expect(cierreDe({ ...base, objetivo: 'subir' })).toBeNull();
  });
  it('manteniendo: parejo, o buen camino si la fuerza sube', () => {
    const mantener = { ...base, objetivo: 'mantener', peso: igual, estado: 'estable', ritmoDelPlan: 0 } as const;
    expect(cierreDe(mantener)).toBe('parejo');
    expect(cierreDe({ ...mantener, fuerza: 'sube' })).toBe('buenCamino');
    expect(cierreDe({ ...mantener, peso: baja })).toBeNull();
  });
});

describe('la cintura', () => {
  const m = (...xs: [number, number][]): Medidas[] => xs.map(([dias, cintura]) => ({ fecha: hace(dias), cintura, actualizado: '' }));
  it('tres medidas en orden y 3 cm o más: cambió', () => {
    expect(cinturaReciente(m([50, 88.5], [28, 87], [2, 85.5]), HOY)).toMatchObject({ estado: 'menos', cambio: -3 });
    expect(cinturaReciente(m([50, 85], [28, 86.5], [2, 88]), HOY)).toMatchObject({ estado: 'mas', cambio: 3 });
  });
  it('con 2 cm, sin orden, con dos medidas o muy juntas, no se dice nada, pero la línea queda', () => {
    expect(cinturaReciente(m([50, 88], [28, 87], [2, 86]), HOY)).toMatchObject({ estado: 'noSeSabe' });
    expect(cinturaReciente(m([50, 88], [28, 89], [2, 85]), HOY)).toMatchObject({ estado: 'noSeSabe' });
    expect(cinturaReciente(m([50, 90], [2, 85]), HOY)).toMatchObject({ estado: 'noSeSabe' });
    expect(cinturaReciente(m([20, 90], [10, 87], [2, 85]), HOY)).toMatchObject({ estado: 'noSeSabe' });
  });
  it('si hace más de tres semanas que no se mide, la línea queda sin conclusión', () => {
    expect(cinturaReciente(m([55, 88.5], [40, 87], [22, 85.5]), HOY)).toMatchObject({ estado: 'noSeSabe' });
    expect(cinturaReciente(m([55, 88.5], [40, 87], [21, 85.5]), HOY)).toMatchObject({ estado: 'menos' });
  });
  it('si casi no se movió, lo dice', () => {
    expect(cinturaReciente(m([50, 85.5], [28, 85.8], [2, 86]), HOY)).toMatchObject({ estado: 'igual' });
    expect(cinturaReciente(m([50, 85], [28, 87], [2, 85]), HOY)).toMatchObject({ estado: 'noSeSabe' });
  });
  it('con más medidas, un día raro no decide solo', () => {
    expect(cinturaReciente(m([54, 90], [47, 90.5], [40, 88], [33, 89], [26, 88], [12, 86], [2, 86.5]), HOY)).toMatchObject({ estado: 'menos' });
  });
  it('lo borrado, lo de hace más de 8 semanas y las medidas sin cintura no cuentan; con una sola, nada', () => {
    const borrada: Medidas = { fecha: hace(28), cintura: 70, actualizado: '', borrado: true };
    const sinCintura: Medidas = { fecha: hace(10), cuello: 38, actualizado: '' };
    expect(cinturaReciente([...m([57, 99], [2, 85])], HOY)).toBeNull();
    expect(cinturaReciente([...m([50, 88.5], [20, 87], [2, 85.5]), borrada, sinCintura], HOY)!.puntos.map((p) => p.cm)).toEqual([88.5, 87, 85.5]);
  });
});
