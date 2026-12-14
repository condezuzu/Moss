import { describe, expect, it } from '@jest/globals';

import { marcasPorDia, planDeLaMeta, rangoDeLaMeta, SEMANAS_DEL_PLAN } from './planDeLaMeta';
import { pesoAlVolver } from './puntajeMuscular';

const pasos = (p: ReturnType<typeof planDeLaMeta>) => p.semanas.map((x) => `${x.kilos}×${x.reps}`);

describe('el plan de una meta de fuerza, semana por semana', () => {
  it('press militar con mancuerna, de 30 kg × 8 a 35 × 8, con el tope de 10 de la rutina', () => {
    const p = planDeLaMeta({ kilos: 30, reps: 8, meta: { kilos: 35, reps: 8 }, tope: 10 });
    expect(p.llega).toBe(true);
    // En el tope, una semana más para confirmarlo (como «Próxima vez») y después sube.
    expect(pasos(p)).toEqual(['30×9', '30×10', '30×10', '32.5×8', '32.5×9', '32.5×10', '32.5×10', '35×8']);
  });

  it('sin tope en la rutina, el rango va de las de la meta a dos más', () => {
    expect(rangoDeLaMeta(8, null)).toEqual({ alto: 10, bajo: 8 });
    // Un tope por debajo de la meta no la achica.
    expect(rangoDeLaMeta(8, 6)).toEqual({ alto: 8, bajo: 6 });
  });

  it('pasado el peso de la meta con menos repeticiones, sigue sumando hasta las de la meta', () => {
    const p = planDeLaMeta({ kilos: 95, reps: 8, meta: { kilos: 100, reps: 8 }, tope: 8 });
    expect(pasos(p)).toEqual(['95×8', '97.5×6', '97.5×7', '97.5×8', '97.5×8', '100×6', '100×7', '100×8']);
  });

  it('ya cumplida, sin pasos; con más repeticiones que el tope, se confirma una vez y, si ya estaba confirmado, sube', () => {
    expect(planDeLaMeta({ kilos: 40, reps: 8, meta: { kilos: 40, reps: 8 }, tope: 10 })).toEqual({ semanas: [], llega: true, liviano: false });
    expect(pasos(planDeLaMeta({ kilos: 30, reps: 12, meta: { kilos: 35, reps: 8 }, tope: 10 })).slice(0, 2)).toEqual(['30×12', '32.5×8']);
    expect(planDeLaMeta({ kilos: 30, reps: 12, meta: { kilos: 35, reps: 8 }, tope: 10, confirmada: true }).semanas[0]).toEqual({ kilos: 32.5, reps: 8 });
  });

  it('una meta de pocas repeticiones: si lo de la última vez ya equivale, lo que sigue es probarla', () => {
    // 80 × 8 es un 1RM estimado de 101 kg: alcanza para 100 × 1, sin 24 semanas hasta 100 × 8.
    expect(pasos(planDeLaMeta({ kilos: 80, reps: 8, meta: { kilos: 100, reps: 1 }, tope: 10 }))).toEqual(['100×1']);
    // Y en el camino, la semana que ya equivale pasa a ser la meta.
    expect(pasos(planDeLaMeta({ kilos: 70, reps: 8, meta: { kilos: 85, reps: 3 }, tope: 10 })).at(-1)).toBe('85×3');
  });

  it('una meta muy lejos se corta en 12 semanas, y en libras sube de a 5', () => {
    const lejos = planDeLaMeta({ kilos: 20, reps: 8, meta: { kilos: 200, reps: 8 }, tope: 10 });
    expect([lejos.semanas.length, lejos.llega]).toEqual([SEMANAS_DEL_PLAN, false]);
    const enLibras = planDeLaMeta({ kilos: 100, reps: 10, meta: { kilos: 110, reps: 8 }, tope: 10, siguiente: (kg) => kg + 5 });
    expect(enLibras.semanas.map((x) => x.kilos)).toEqual([100, 105, 105, 110]);
  });
});

describe('volver después de una pausa (el 28)', () => {
  it('desde 14 días sin el ejercicio, un 5 % menos con las mismas repeticiones; desde 28, un 10 %; redondeado a la barra', () => {
    expect(pesoAlVolver(60, 13, 2.5)).toBe(60);
    expect(pesoAlVolver(60, 14, 2.5)).toBe(57.5);
    expect(pesoAlVolver(60, 30, 2.5)).toBe(55);
    expect(pesoAlVolver(100, 21, 2.5)).toBe(95);
    expect(pesoAlVolver(12, 40, 1)).toBe(11);
    // Con un peso chico, nunca menos que un paso ni más que lo de antes.
    expect(pesoAlVolver(2, 40, 2.5)).toBe(2);
  });

  it('si lo de la última vez ya alcanza la meta, igual vuelve más liviano primero', () => {
    const p = planDeLaMeta({ kilos: 90, reps: 6, meta: { kilos: 100, reps: 2 }, tope: 8, pausa: 60 });
    expect(pasos(p)[0]).toBe('80×6');
    expect(p.liviano).toBe(true);
  });

  it('si el redondeo deja el mismo peso, no es «más liviano»', () => {
    const p = planDeLaMeta({ kilos: 25, reps: 8, meta: { kilos: 30, reps: 8 }, tope: 10, pausa: 20 });
    expect(pasos(p)[0]).toBe('25×9');
    expect(p.liviano).toBe(false);
  });

  it('el plan empieza más liviano y sigue desde ahí', () => {
    const p = planDeLaMeta({ kilos: 30, reps: 8, meta: { kilos: 35, reps: 8 }, tope: 10, pausa: 21 });
    expect(pasos(p).slice(0, 5)).toEqual(['27.5×8', '27.5×9', '27.5×10', '27.5×10', '30×8']);
    expect(p.liviano).toBe(true);
    // Sin pausa, como siempre.
    expect(pasos(planDeLaMeta({ kilos: 30, reps: 8, meta: { kilos: 35, reps: 8 }, tope: 10, pausa: 7 }))[0]).toBe('30×9');
  });
});

describe('las marcas de cada día, de cualquier ejercicio', () => {
  const sesion = (fecha: string, ...bloques: [string, number, number][]) => ({ fecha, bloques: bloques.map(([clave, peso, reps]) => ({ clave, series: [{ peso, reps }] })) });

  it('marca el día que un ejercicio supera todo lo anterior, con la serie que la hizo; la primera vez y lo igual, no', () => {
    const m = marcasPorDia([
      sesion('2026-11-27', ['press', 30, 8], ['remo', 50, 10]),
      sesion('2026-11-30', ['press', 30, 9], ['remo', 50, 10]),
      sesion('2026-12-02', ['press', 30, 9], ['remo', 55, 8], ['curl', 12, 10]),
    ]);
    expect([...m]).toEqual([['2026-11-30', [{ clave: 'press', kilos: 30, reps: 9 }]], ['2026-12-02', [{ clave: 'remo', kilos: 55, reps: 8 }]]]);
  });

  it('dos sesiones del mismo día van juntas: el primer día de un ejercicio no es marca', () => {
    expect(marcasPorDia([sesion('2026-11-27', ['press', 30, 8]), sesion('2026-11-27', ['press', 32.5, 8])]).size).toBe(0);
  });

  it('las marcas de Ascent cuentan como lo mejor de antes', () => {
    const previas = [{ clave: 'press', fecha: '2026-08-01', kilos: 32.5, reps: 8 }];
    expect(marcasPorDia([sesion('2026-11-27', ['press', 30, 8]), sesion('2026-11-30', ['press', 30, 9])], previas).size).toBe(0);
  });

  it('sin peso, sin repeticiones o copiado no cuenta', () => {
    const m = marcasPorDia([
      sesion('2026-11-27', ['dominadas', 0, 8], ['press', 30, 8]),
      { fecha: '2026-11-28', bloques: [{ clave: 'press', copiada: true, series: [{ peso: 40, reps: 8 }] }, { clave: 'dominadas', series: [{ peso: 0, reps: 12 }] }] },
      { fecha: '2026-11-30', bloques: [{ clave: 'press', series: [{ peso: 32.5, reps: null }] }] },
    ]);
    expect(m.size).toBe(0);
  });
});
