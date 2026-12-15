import { describe, expect, it } from '@jest/globals';

import { comerAntes, comidasHabituales, deLaMarca, corteDeCafeina, horasParaComerAntes, ideaParaAntes, horasDeCorte, larga, lineaDeNocheCorta, lineasDelDia, NOCHE_CORTA, proteinaDeComida, sesionesConAscent, sesionesDelDia, terminasteEnAscent, type Contexto, type Entreno, type Sesion } from './alrededorDelEntreno';
import type { Comida } from './comidas';
import { entrenoParaGuardar } from './cuestionario';
import { sumarDias } from './fechas';

/** «19:00» en minutos desde la medianoche. */
const h = (texto: string) => {
  const [hora, minuto] = texto.split(':').map(Number);
  return hora * 60 + minuto;
};

const NADA = { kcal: 0, proteina: 0, carbohidratos: 0, grasas: 0 };

/**
 * Fuerza a la tarde, bajando: 70 kg, 30 años, 140 g de proteína y 180 de carbohidratos; pesas de 60 minutos a las 19.
 * Se acuesta a las 23:30 y tarda un cuarto de hora en dormirse.
 */
const PESAS: Sesion = { inicio: h('19:00'), minutos: 60, tipo: 'fuerza' };
const tarde = (extra: Partial<Contexto> = {}): Contexto => ({
  ahora: h('15:00'),
  sesiones: [PESAS],
  horaDeComida: { desayuno: h('8:00'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('21:30') },
  anotado: { desayuno: { hora: h('8:00'), proteina: 30, kcal: 450 }, almuerzo: { hora: h('13:00'), proteina: 40, kcal: 650 } },
  meta: { kcal: 2100, proteina: 140, carbohidratos: 180, grasas: 70 },
  comido: { kcal: 1100, proteina: 70, carbohidratos: 60, grasas: 30 },
  comidasHabituales: 4,
  pesoKg: 70,
  edad: 30,
  despertar: h('7:30'),
  dormir: h('23:45'),
  acostarse: h('23:30'),
  cafeinaPorToma: 95,
  sinDeficit: false,
  ...extra,
});

describe('la noche corta', () => {
  const nada = new Set<'desayuno' | 'almuerzo'>();

  it('con menos de 6 horas, lo dice en la primera comida sin anotar', () => {
    expect(lineaDeNocheCorta({ dormido: 340, anotadas: nada, sinDeficit: false })).toEqual({ comida: 'desayuno', clase: 'nocheCorta', hora: 0, dormido: 340 });
    expect(lineaDeNocheCorta({ dormido: 340, anotadas: new Set(['desayuno']), sinDeficit: false })?.comida).toBe('almuerzo');
  });

  it('a la tarde ya no: desayuno y almuerzo anotados', () => {
    expect(lineaDeNocheCorta({ dormido: 340, anotadas: new Set(['desayuno', 'almuerzo']), sinDeficit: false })).toBeNull();
  });

  it('con 6 horas o más, sin saber cuánto se durmió o con «sin déficit», nada', () => {
    expect(lineaDeNocheCorta({ dormido: NOCHE_CORTA, anotadas: nada, sinDeficit: false })).toBeNull();
    expect(lineaDeNocheCorta({ dormido: null, anotadas: nada, sinDeficit: false })).toBeNull();
    expect(lineaDeNocheCorta({ dormido: 340, anotadas: nada, sinDeficit: true })).toBeNull();
  });
});

describe('el corte del café', () => {
  it('crece con la cafeína de una toma, como en el modelo de Gardiner 2023, y va al cuarto de hora de antes', () => {
    const cama = h('23:00');
    // Sin saber la toma, como un café: 9 h antes de ir a la cama.
    expect(corteDeCafeina(cama, null)).toBe(h('14:00'));
    // Un café (107 mg), 8,8 h: las 14:12, que van a las 14:00.
    expect(corteDeCafeina(cama, 107)).toBe(h('14:00'));
    expect(corteDeCafeina(cama, 150)).toBe(h('12:15'));
    // Desde el preentreno (217,5 mg), el tope: 13,2 h.
    expect([corteDeCafeina(cama, 220), corteDeCafeina(cama, 400)]).toEqual([h('9:45'), h('9:45')]);
    // Un té o una cola: sin corte.
    expect(corteDeCafeina(cama, 47)).toBeNull();
    expect([horasDeCorte(80), horasDeCorte(107), horasDeCorte(217.5), horasDeCorte(50)]).toEqual([8.8, 8.8, 13.2, null]);
  });

  it('en la línea de la comida cuenta desde la hora de ir a la cama, no desde la de dormirse', () => {
    // A la cama a las 23:00 y 20 minutos para dormirse: el corte no se corre esos 20 minutos.
    // Sin merienda: desde el almuerzo pasan 6 horas, y lo de antes lleva el café.
    const sinMerienda = (extra: Partial<Contexto>) => tarde({ comidasHabituales: 3, ...extra });
    expect(lineasDelDia(sinMerienda({ acostarse: h('23:00'), dormir: h('23:20') }))[0].cafeinaHasta).toBe(h('14:00'));
    // Sin la hora de ir a la cama, desde la de dormirse.
    expect(lineasDelDia(sinMerienda({ acostarse: undefined, dormir: h('23:20') }))[0].cafeinaHasta).toBe(h('14:30'));
    // Un preentreno, 13,2 h antes; un té, sin corte.
    expect(lineasDelDia(sinMerienda({ cafeinaPorToma: 250 }))[0].cafeinaHasta).toBe(h('10:15'));
    expect(lineasDelDia(sinMerienda({ cafeinaPorToma: 40 }))[0].cafeinaHasta).toBeUndefined();
  });
});

describe('antes y después de entrenar', () => {
  it('comer antes, solo con sesión larga y 3 horas o más sin comer: con la merienda de siempre a las 17:30, nada', () => {
    expect(lineasDelDia(tarde())).toEqual([]);
    // Sin merienda, desde el almuerzo de las 13 pasan 6 horas: algo en el snack, con el café antes de las 14:30.
    expect(lineasDelDia(tarde({ comidasHabituales: 3 }))).toEqual([{ comida: 'snack', clase: 'comerAntes', hora: h('19:00'), cafeinaHasta: h('14:30') }]);
    // Una sesión corta no lleva nada, aunque haga horas que no comes.
    expect(lineasDelDia(tarde({ comidasHabituales: 3, sesiones: [{ ...PESAS, minutos: 45 }] }))).toEqual([]);
    // La merienda anotada antes de las 16 ya no alcanza: 3 horas o más.
    expect(lineasDelDia(tarde({ anotado: { ...tarde().anotado, merienda: { hora: h('15:45'), proteina: 10, kcal: 250 } } })).map((l) => l.clase)).toEqual(['comerAntes']);
    // Ya hecha (Ascent sin cronómetro, o marcada al llegar): nada de antes.
    expect(lineasDelDia(tarde({ comidasHabituales: 3, sesiones: [{ ...PESAS, hecha: true }] }))).toEqual([]);
  });

  it('lo que no sueles comer no cuenta: sin desayuno, entrenar 75 minutos a las 10 es venir de la noche', () => {
    const manana = tarde({ ahora: h('8:00'), sesiones: [{ inicio: h('10:00'), minutos: 75, tipo: 'fuerza' }], anotado: {}, cafeinaPorToma: null });
    expect(lineasDelDia(manana)).toEqual([]);
    expect(lineasDelDia({ ...manana, noCome: ['desayuno'] })).toEqual([{ comida: 'snack', clase: 'comerAntes', hora: h('10:00') }]);
  });

  it('lo de después va en una comida que sueles hacer: sin merienda, la cena', () => {
    const hecha = tarde({ ahora: h('17:05'), sesiones: [{ inicio: h('16:00'), minutos: 60, tipo: 'fuerza', hecha: true }], horaDeComida: { ...tarde().horaDeComida, cena: h('20:30') } });
    expect(lineasDelDia(hecha).map((l) => l.comida)).toEqual(['merienda']);
    expect(lineasDelDia({ ...hecha, noCome: ['merienda'] }).map((l) => l.comida)).toEqual(['cena']);
  });

  it('al terminar, la cena es la de después: 35 g de proteína, la parte de la meta', () => {
    const despues = tarde({ ahora: h('20:00'), sesiones: [{ ...PESAS, hecha: true }], anotado: { ...tarde().anotado, merienda: { hora: h('17:30'), proteina: 20, kcal: 400 } } });
    expect(lineasDelDia(despues)).toEqual([{ comida: 'cena', clase: 'despues', hora: h('19:00'), proteina: 35 }]);
  });

  it('lo de después, solo si entrenaste de verdad: la prevista sin nada que lo diga da lo de antes hasta que empieza (5.3)', () => {
    const conMerienda = (ahora: string, hecha?: true) => lineasDelDia(tarde({ ahora: h(ahora), sesiones: [{ ...PESAS, hecha }], anotado: { ...tarde().anotado, merienda: { hora: h('17:30'), proteina: 20, kcal: 400 } } }));
    expect([conMerienda('19:50'), conMerienda('19:50', true).map((l) => l.clase)]).toEqual([[], ['despues']]);
    // Sin sesión de verdad tampoco va lo de antes de dormir, que es de los días de entrenar.
    const noche = tarde({ ahora: h('22:15'), anotado: { ...tarde().anotado, cena: { hora: h('21:30'), proteina: 20, kcal: 600 } }, comido: { kcal: 2000, proteina: 80, carbohidratos: 170, grasas: 60 } });
    expect([lineasDelDia(noche), lineasDelDia({ ...noche, sesiones: [{ ...PESAS, hecha: true }] }).map((l) => l.clase)]).toEqual([[], ['antesDeDormir']]);
  });

  it('si después de la cena faltan 25 g o más de proteína, algo antes de dormir también cuenta', () => {
    const noche = tarde({
      ahora: h('22:15'), sesiones: [{ ...PESAS, hecha: true }],
      anotado: { ...tarde().anotado, merienda: { hora: h('17:30'), proteina: 20, kcal: 400 }, cena: { hora: h('21:30'), proteina: 20, kcal: 600 } },
      comido: { kcal: 2000, proteina: 110, carbohidratos: 170, grasas: 60 },
    });
    expect(lineasDelDia(noche)).toEqual([{ comida: 'snack', clase: 'antesDeDormir', hora: h('21:30'), proteina: 30 }]);
  });

  it('lo de antes de dormir dice lo que falta, sin pasarse; con un snack después de la cena, nada', () => {
    const noche = (proteina: number, snack?: number): Contexto => tarde({
      ahora: h('22:15'), sesiones: [{ ...PESAS, hecha: true }],
      anotado: {
        ...tarde().anotado, merienda: { hora: h('17:30'), proteina: 20, kcal: 400 }, cena: { hora: h('21:30'), proteina: 20, kcal: 600 },
        ...(snack !== undefined ? { snack: { hora: snack, proteina: 5, kcal: 100 } } : {}),
      },
      comido: { kcal: 2000, proteina, carbohidratos: 170, grasas: 60 },
    });
    expect(lineasDelDia(noche(113))[0].proteina).toBe(25);
    expect(lineasDelDia(noche(70))[0].proteina).toBe(70);
    // El snack de la mañana no cuenta; el de después de la cena, sí.
    expect(lineasDelDia(noche(110, h('10:30')))).toHaveLength(1);
    expect(lineasDelDia(noche(110, h('22:00')))).toEqual([]);
  });

  it('una sesión larga sin comida antes: el snack, salvo que ya se haya anotado uno en las 3 horas de antes', () => {
    const larga: Sesion = { inicio: h('16:00'), minutos: 90, tipo: 'resistencia' };
    const sinMerienda = (snack?: number): Contexto => tarde({
      ahora: h('12:00'), sesiones: [larga],
      horaDeComida: { desayuno: h('8:00'), almuerzo: h('11:00'), merienda: h('20:30'), cena: h('22:00') },
      anotado: { desayuno: { hora: h('8:00'), proteina: 30, kcal: 450 }, almuerzo: { hora: h('11:00'), proteina: 40, kcal: 650 }, ...(snack !== undefined ? { snack: { hora: snack, proteina: 5, kcal: 150 } } : {}) },
    });
    // Resistencia de 90 minutos: también lo de durante.
    expect(lineasDelDia(sinMerienda())).toEqual([{ comida: 'snack', clase: 'comerAntes', hora: h('16:00'), durantePorHora: [30, 60], cafeinaHasta: h('14:30') }]);
    // Con un snack poco antes, comer antes no hace falta, pero lo de durante sigue.
    expect(lineasDelDia(sinMerienda(h('14:30')))).toEqual([{ comida: 'snack', clase: 'durante', hora: h('16:00'), durantePorHora: [30, 60], cafeinaHasta: h('14:30') }]);
    expect(lineasDelDia(sinMerienda(h('9:00'))).map((l) => l.clase)).toEqual(['comerAntes']);
  });

  it('correr en ayunas, sin peso: antes, algo si es larga (vienes de la noche); al terminar, proteína apenas se pueda', () => {
    const correr: Sesion = { inicio: h('7:00'), minutos: 75, tipo: 'resistencia' };
    const manana = (ahora: number): Contexto => ({
      ...tarde(), ahora, sesiones: [correr], pesoKg: null, anotado: {}, comido: NADA, meta: { kcal: 2000, proteina: 100, carbohidratos: 250, grasas: 60 },
      despertar: h('6:30'), horaDeComida: { desayuno: h('9:00'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('21:00') }, cafeinaPorToma: null,
    });
    expect(lineasDelDia(manana(h('6:40')))).toEqual([{ comida: 'snack', clase: 'comerAntes', hora: h('7:00') }]);
    expect(lineasDelDia({ ...manana(h('8:15')), sesiones: [{ ...correr, hecha: true }] })).toEqual([{ comida: 'desayuno', clase: 'despuesPronto', hora: h('7:00'), proteina: 30 }]);
    // Corta, en ayunas, no lleva nada antes.
    expect(lineasDelDia({ ...manana(h('6:40')), sesiones: [{ ...correr, minutos: 40 }] })).toEqual([]);
  });

  it('dos sesiones a menos de 8 horas: reponer en la comida de después y en la siguiente', () => {
    const dos: Contexto = {
      ...tarde(), ahora: h('9:00'), anotado: {}, comido: NADA,
      sesiones: [{ inicio: h('7:00'), minutos: 120, tipo: 'resistencia', hecha: true }, { inicio: h('15:00'), minutos: 90, tipo: 'mixta' }],
      horaDeComida: { desayuno: h('9:30'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('21:00') },
    };
    const lineas = lineasDelDia(dos);
    // Y el partido de 90 minutos, lo de durante: comer antes no hace falta, con el almuerzo dos horas antes.
    expect(lineas.map((l) => [l.comida, l.clase, l.carbohidratos])).toEqual([['desayuno', 'reponer', 70], ['almuerzo', 'reponer', 70], ['snack', 'durante', undefined]]);
  });

  it('dos sesiones con lo de antes en el snack: va el de la que viene primero; el otro, cuando esa empieza', () => {
    const dos: Contexto = {
      ...tarde(), ahora: h('7:00'), anotado: {}, comido: NADA, comidasHabituales: 3, cafeinaPorToma: null,
      sesiones: [{ inicio: h('9:00'), minutos: 100, tipo: 'resistencia' }, { inicio: h('20:00'), minutos: 60, tipo: 'fuerza' }],
      horaDeComida: { desayuno: h('8:00'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('21:30') },
    };
    expect(lineasDelDia(dos).map((l) => [l.clase, l.hora])).toEqual([['durante', h('9:00')]]);
    expect(lineasDelDia({ ...dos, ahora: h('9:30') }).map((l) => [l.clase, l.hora])).toEqual([['comerAntes', h('20:00')]]);
  });

  it('con «sin déficit», lo suave o sin sesiones, nada', () => {
    expect(lineasDelDia(tarde({ sinDeficit: true }))).toEqual([]);
    expect(lineasDelDia(tarde({ sesiones: [{ inicio: h('19:00'), minutos: 60, tipo: 'suave' }] }))).toEqual([]);
    expect(lineasDelDia(tarde({ sesiones: [] }))).toEqual([]);
  });

  it('una comida ya anotada no lleva línea', () => {
    expect(lineasDelDia(tarde({ anotado: { ...tarde().anotado, merienda: { hora: h('17:00'), proteina: 15, kcal: 300 } } }))).toEqual([]);
  });

  it('lo de después mira lo que comiste antes como la regla de comer antes: el snack anotado sí, la merienda que no sueles hacer no', () => {
    // Pesas de 17 a 18, almuerzo a las 12, sin merienda y la cena a las 20: a las 15:30, comer algo antes.
    const gimnasio: Sesion = { inicio: h('17:00'), minutos: 60, tipo: 'fuerza' };
    const almuerzo = { desayuno: { hora: h('8:00'), proteina: 30, kcal: 450 }, almuerzo: { hora: h('12:00'), proteina: 40, kcal: 650 } };
    const dia = (extra: Partial<Contexto>) => tarde({ comidasHabituales: 3, sesiones: [gimnasio], horaDeComida: { desayuno: h('8:00'), almuerzo: h('12:00'), merienda: h('17:30'), cena: h('20:00') }, anotado: almuerzo, ...extra });
    expect(lineasDelDia(dia({ ahora: h('15:30') })).map((l) => l.clase)).toEqual(['comerAntes']);
    // Con el snack de las 16, la cena queda a 4 horas: en esa comida, sin apuro.
    const conSnack = dia({ ahora: h('18:10'), sesiones: [{ ...gimnasio, hecha: true }], anotado: { ...almuerzo, snack: { hora: h('16:00'), proteina: 5, kcal: 200 } } });
    expect(lineasDelDia(conSnack).map((l) => [l.comida, l.clase])).toEqual([['cena', 'despues']]);
    // Pesas de 19 a 20 sin merienda: la de las 17:30 que no comes no cuenta; desde el almuerzo, proteína pronto.
    expect(lineasDelDia(tarde({ ahora: h('20:00'), comidasHabituales: 3, sesiones: [{ ...PESAS, hecha: true }] })).map((l) => [l.comida, l.clase])).toEqual([['cena', 'despuesPronto']]);
  });

  it('lo anotado poco después de terminar es la comida de después: no hay línea en la siguiente', () => {
    const gimnasio: Sesion = { inicio: h('18:00'), minutos: 60, tipo: 'fuerza', hecha: true };
    const despues = (comida: Comida, hora: string) => tarde({ ahora: h('19:10'), sesiones: [gimnasio], anotado: { ...tarde().anotado, [comida]: { hora: h(hora), proteina: 20, kcal: 350 } } });
    expect(lineasDelDia(despues('merienda', '19:05'))).toEqual([]);
    expect(lineasDelDia(despues('snack', '18:50'))).toEqual([]);
    // Lo que tomaste mientras entrenabas no es la de después.
    expect(lineasDelDia(despues('snack', '18:30')).map((l) => l.comida)).toEqual(['cena']);
  });

  it('la comida de siempre que cae mientras entrenas es la de después, al terminar', () => {
    // Cena a las 21 y pesas de 20 a 21:30; la merienda de las 17:30, a 4 horas del final.
    const tarde21 = tarde({
      ahora: h('21:35'), sesiones: [{ inicio: h('20:00'), minutos: 90, tipo: 'fuerza', hecha: true }],
      horaDeComida: { ...tarde().horaDeComida, cena: h('21:00') }, anotado: { ...tarde().anotado, merienda: { hora: h('17:30'), proteina: 20, kcal: 400 } },
    });
    expect(lineasDelDia(tarde21)).toEqual([{ comida: 'cena', clase: 'despues', hora: h('20:00'), proteina: 35 }]);
  });

  it('lo anotado al terminar gana a la comida de siempre que caía mientras entrenabas: no hay línea', () => {
    const base = tarde({
      ahora: h('21:40'), sesiones: [{ inicio: h('20:00'), minutos: 90, tipo: 'fuerza', hecha: true }],
      horaDeComida: { ...tarde().horaDeComida, cena: h('21:00') }, anotado: { ...tarde().anotado, merienda: { hora: h('17:30'), proteina: 20, kcal: 400 } },
    });
    const batido = (hora: string) => lineasDelDia({ ...base, anotado: { ...base.anotado, snack: { hora: h(hora), proteina: 25, kcal: 150 } } });
    expect([batido('21:20'), batido('21:35')]).toEqual([[], []]);
  });

  it('sin ninguna comida en las 4 horas después de terminar, lo de después no desaparece: en el snack, en cuanto puedas', () => {
    // Pesas de 15 a 16:30, el almuerzo a las 13, sin merienda y la cena a las 21: más de 4 horas después.
    const dia = tarde({ ahora: h('16:35'), comidasHabituales: 3, sesiones: [{ inicio: h('15:00'), minutos: 90, tipo: 'fuerza', hecha: true }], horaDeComida: { ...tarde().horaDeComida, cena: h('21:00') } });
    expect(lineasDelDia(dia).map((l) => [l.comida, l.clase])).toEqual([['snack', 'despuesPronto']]);
    // Pesas de 16 a 17 y la cena a las 21:30, lo mismo.
    expect(lineasDelDia({ ...dia, ahora: h('17:05'), sesiones: [{ ...PESAS, inicio: h('16:00'), hecha: true }], horaDeComida: { ...dia.horaDeComida, cena: h('21:30') } }).map((l) => [l.comida, l.clase])).toEqual([['snack', 'despuesPronto']]);
    // Con la merienda en tu día, en la merienda.
    expect(lineasDelDia({ ...dia, comidasHabituales: 4 }).map((l) => [l.comida, l.clase])).toEqual([['merienda', 'despues']]);
  });

  it('lo anotado después de la primera sesión saca la línea de después, nunca la de reponer', () => {
    // Bici de 7 a 9 y partido a las 15; el batido de las 9:10, anotado como snack.
    const dos: Contexto = {
      ...tarde(), ahora: h('9:15'), comido: NADA, anotado: { snack: { hora: h('9:10'), proteina: 25, kcal: 200 } },
      sesiones: [{ inicio: h('7:00'), minutos: 120, tipo: 'resistencia', hecha: true }, { inicio: h('15:00'), minutos: 90, tipo: 'mixta' }],
      horaDeComida: { desayuno: h('9:30'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('21:00') },
    };
    expect(lineasDelDia(dos).map((l) => [l.comida, l.clase])).toEqual([['desayuno', 'reponer'], ['almuerzo', 'reponer'], ['snack', 'durante']]);
  });
});

describe('de qué sesión es la marca del hábito de entrenar', () => {
  const pesas: Sesion = { inicio: h('18:00'), minutos: 60, tipo: 'fuerza' };
  it('la que empezó antes o hasta que llegas; antes de todas, la primera', () => {
    expect(deLaMarca([pesas], h('19:10'))).toBe(0);
    expect(deLaMarca([pesas], h('17:40'))).toBe(0);
    // Dos sesiones: la última que empezó, y antes de todas, la primera.
    const dos = [{ ...pesas, inicio: h('10:00') }, pesas];
    expect([deLaMarca(dos, h('12:00')), deLaMarca(dos, h('8:00')), deLaMarca(dos, h('17:45'))]).toEqual([0, 0, 1]);
  });

  it('la que Ascent da por hecha a su hora de siempre (sin cronómetro) también, si fuiste antes', () => {
    expect(deLaMarca([{ ...pesas, hecha: true }], h('8:00'))).toBe(0);
  });

  it('la que explica algo que ya anotó Salud, ninguna; aunque sea corto', () => {
    const corta: Sesion = { inicio: h('7:00'), minutos: 15, tipo: 'resistencia', hecha: true };
    expect(deLaMarca([corta, pesas], h('7:20'))).toBe(-1);
    expect(deLaMarca([corta, pesas], h('12:00'))).toBe(1);
  });
});

describe('el horario de entrenamiento', () => {
  it('da la sesión de los días que se entrena, y ninguna los demás', () => {
    const entreno = { dias: [1, 3, 5] as const, hora: h('19:00'), minutos: 60, tipo: 'fuerza' as const };
    // El lunes 26 de octubre de 2026 se entrena; el martes, no.
    expect(sesionesDelDia({ ...entreno, dias: [...entreno.dias] }, '2026-10-26')).toEqual([{ inicio: h('19:00'), minutos: 60, tipo: 'fuerza' }]);
    expect(sesionesDelDia({ ...entreno, dias: [...entreno.dias] }, '2026-10-27')).toEqual([]);
    expect(sesionesDelDia(null, '2026-10-26')).toEqual([]);
  });

  it('con los deportes del cuestionario, la sesión de cada uno que toca ese día: el sábado, las pesas y el partido', () => {
    // Pesas lunes, miércoles y sábado a las 7:00; fútbol el sábado a las 16:00.
    const entreno = entrenoParaGuardar({
      tipos: ['fuerza', 'equipo'], viaje: 15, partidos: { dia: 6, hora: h('16:00') },
      sesiones: [{ tipo: 'fuerza', dias: [1, 3, 6], hora: h('7:00'), minutos: 60 }, { tipo: 'equipo', dias: [6], hora: h('16:00'), minutos: 90 }],
    })!;
    // El horario único llevaba una sola, la de las pesas, también el sábado.
    expect(entreno).toMatchObject({ tipo: 'mixta', dias: [1, 3, 6], hora: h('7:00'), minutos: 60 });
    expect(sesionesDelDia(entreno, '2026-10-26')).toEqual([{ inicio: h('7:00'), minutos: 60, tipo: 'fuerza' }]);
    expect(sesionesDelDia(entreno, '2026-10-31')).toEqual([{ inicio: h('7:00'), minutos: 60, tipo: 'fuerza' }, { inicio: h('16:00'), minutos: 90, tipo: 'mixta' }]);
    expect(sesionesDelDia(entreno, '2026-10-27')).toEqual([]);
    // Correr es resistencia; los choques, como los partidos, mixta.
    const otro = entrenoParaGuardar({ tipos: ['resistencia', 'contacto'], viaje: 0, sesiones: [{ tipo: 'resistencia', dias: [2], hora: h('6:30'), minutos: 45 }, { tipo: 'contacto', dias: [2, 4], hora: h('20:00'), minutos: 90 }] })!;
    expect(sesionesDelDia(otro, '2026-10-27').map((s) => [s.inicio, s.tipo])).toEqual([[h('6:30'), 'resistencia'], [h('20:00'), 'mixta']]);
  });

  it('si el horario se cambió a mano en Perfil, vale el horario: las sesiones del cuestionario ya no dicen cuándo', () => {
    const entreno = entrenoParaGuardar({ tipos: ['fuerza', 'equipo'], viaje: 15, sesiones: [{ tipo: 'fuerza', dias: [1, 3, 6], hora: h('7:00'), minutos: 60 }, { tipo: 'equipo', dias: [6], hora: h('16:00'), minutos: 90 }] })!;
    const aMano = { ...entreno, hora: h('18:30') };
    expect(sesionesDelDia(aMano, '2026-10-31')).toEqual([{ inicio: h('18:30'), minutos: 60, tipo: 'mixta' }]);
    // «Mixta» puesta a mano, sin deportes, también es su horario.
    expect(sesionesDelDia({ dias: [6], hora: h('10:00'), minutos: 90, tipo: 'mixta' }, '2026-10-31')).toEqual([{ inicio: h('10:00'), minutos: 90, tipo: 'mixta' }]);
  });
});

describe('las comidas que se suelen anotar', () => {
  const HOY = '2026-11-03';
  const TRES = ['desayuno', 'almuerzo', 'cena'] as const;
  type Fila = { dia: string; comida: Comida; planificado: boolean; borrado?: true };
  /** Anotó desayuno, almuerzo y cena cada uno de los últimos `dias` días, y merienda los de `conMerienda` (días para atrás). */
  const registros = (dias: number, conMerienda: number[], extra: Fila[] = []): Fila[] => [
    ...Array.from({ length: dias }, (_, i) => sumarDias(HOY, -(i + 1))).flatMap((dia, i) =>
      [...TRES, ...(conMerienda.includes(i + 1) ? ['merienda' as const] : [])].map((comida) => ({ dia, comida, planificado: false }))),
    ...extra,
  ];

  it('con merienda en 4 de cada 10 días anotados de las dos últimas semanas, cuatro; si no, tres', () => {
    expect(comidasHabituales(registros(14, [1, 3, 5, 7, 9, 11]), HOY)).toBe(4);
    expect(comidasHabituales(registros(14, [1, 3, 5, 7, 9]), HOY)).toBe(3);
    // Cuenta sobre los días anotados: quien anotó solo cinco días, dos con merienda, cuatro.
    expect(comidasHabituales(registros(5, [1, 2]), HOY)).toBe(4);
    // Lo de hace más de dos semanas no cuenta: siete meriendas en tres semanas, pero cinco en las dos últimas.
    expect(comidasHabituales(registros(21, [1, 3, 6, 9, 12, 16, 19]), HOY)).toBe(3);
    expect(comidasHabituales([], HOY)).toBe(3);
  });

  it('sin lo planificado, lo borrado ni lo de hoy', () => {
    const ruido: Fila[] = [
      ...[2, 4, 6, 8].map((d) => ({ dia: sumarDias(HOY, -d), comida: 'merienda' as const, planificado: true })),
      ...[2, 4, 6, 8].map((d) => ({ dia: sumarDias(HOY, -d), comida: 'merienda' as const, planificado: false, borrado: true as const })),
      { dia: HOY, comida: 'merienda', planificado: false },
    ];
    expect(comidasHabituales(registros(10, [1, 3]), HOY)).toBe(3);
    expect(comidasHabituales(registros(10, [1, 3], ruido), HOY)).toBe(3);
  });

  it('mientras lo anotado no alcanza para saberlo (menos de 5 días), tu día: la merienda con hora cuenta; «No suelo», no', () => {
    expect(comidasHabituales([], HOY, { merienda: h('17:30') })).toBe(4);
    expect(comidasHabituales([], HOY, { merienda: null })).toBe(3);
    expect(comidasHabituales(registros(4, []), HOY, { merienda: h('17:30') })).toBe(4);
    // Con cinco días anotados, lo anotado.
    expect(comidasHabituales(registros(5, []), HOY, { merienda: h('17:30') })).toBe(3);
    expect(comidasHabituales(registros(5, [1, 2]), HOY, { merienda: null })).toBe(4);
  });
});

describe('comer antes de entrenar: una regla para Comida, el aviso y la energía (la 13)', () => {
  it('sesión larga y 3 horas o más sin comer al empezar; sin comida antes de empezar, vienes de la noche', () => {
    expect(comerAntes(PESAS, [h('8:00'), h('15:59')])).toBe(true);
    expect(comerAntes(PESAS, [h('8:00'), h('16:01')])).toBe(false);
    // Lo de después de empezar no cuenta.
    expect(comerAntes(PESAS, [h('8:00'), h('20:00')])).toBe(true);
    expect(comerAntes({ ...PESAS, inicio: h('7:00') }, [h('9:00')])).toBe(true);
    expect(comerAntes({ ...PESAS, minutos: 45 }, [])).toBe(false);
  });

  it('las horas de comer: lo anotado a su hora y lo que falta a la de siempre, sin la merienda que no sueles hacer ni lo de antes de despertarte', () => {
    const horas = { desayuno: h('7:00'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('21:00') };
    expect(horasParaComerAntes({ anotado: { almuerzo: { hora: h('14:10') } }, horaDeComida: horas, comidasHabituales: 4, despertar: h('6:30') }).sort((a, b) => a - b))
      .toEqual([h('7:00'), h('14:10'), h('17:30'), h('21:00')]);
    expect(horasParaComerAntes({ anotado: {}, horaDeComida: horas, comidasHabituales: 3, despertar: h('9:30') }).sort((a, b) => a - b))
      .toEqual([h('13:00'), h('21:00')]);
    // «Voy directo al almuerzo»: el desayuno de siempre no cuenta, salvo que lo anotes.
    expect(horasParaComerAntes({ anotado: {}, horaDeComida: horas, comidasHabituales: 3, despertar: h('6:30'), noCome: ['desayuno'] })).toEqual([h('13:00'), h('21:00')]);
    expect(horasParaComerAntes({ anotado: { desayuno: { hora: h('8:00') } }, horaDeComida: horas, comidasHabituales: 3, despertar: h('6:30'), noCome: ['desayuno'] }).sort((a, b) => a - b))
      .toEqual([h('8:00'), h('13:00'), h('21:00')]);
  });

  it('la idea sale de lo que sueles comer, con carbohidratos y poca grasa; sin nada así, null', () => {
    const HOY = '2026-11-16';
    const comida = (dia: string, c: Comida, nombre: string, carbohidratos: number, grasas: number) => ({
      id: `${dia}-${nombre}`, dia, comida: c, momento: `${dia}T17:00:00.000Z`, planificado: false, actualizado: '', fuente: 'base' as const, ref: nombre, nombre,
      cantidad: { gramos: 100 } as const, valores: { kcal: 4 * carbohidratos + 9 * grasas, proteina: 2, carbohidratos, grasas },
    });
    const dias = [1, 2, 3].map((n) => sumarDias(HOY, -n));
    expect(ideaParaAntes(dias.flatMap((d) => [comida(d, 'snack', 'Maní', 6, 14), comida(d, 'merienda', 'Banana', 23, 0.3)]), HOY)).toBe('Banana');
    expect(ideaParaAntes(dias.map((d) => comida(d, 'snack', 'Maní', 6, 14)), HOY)).toBeNull();
    // Un nombre largo no entra: el aviso no pasaría de 100.
    expect(ideaParaAntes(dias.map((d) => comida(d, 'snack', 'Overnight oats with banana and peanut butter', 30, 6)), HOY)).toBeNull();
  });
});

describe('las cantidades', () => {
  it('la proteína de la comida de después: 0,3 g/kg de 20 a 40, o su parte de la meta; sin peso, 30; nunca más de lo que queda', () => {
    expect(proteinaDeComida(tarde(), 'despues')).toBe(35);
    expect(proteinaDeComida(tarde({ pesoKg: null, comido: NADA, meta: { ...tarde().meta, proteina: 80 } }), 'ayunas')).toBe(30);
    expect(proteinaDeComida(tarde({ comido: { ...tarde().comido, proteina: 130 } }), 'despues')).toBe(10);
    // Desde los 65, 0,4 g/kg.
    expect(proteinaDeComida(tarde({ edad: 70, comido: NADA, meta: { ...tarde().meta, proteina: 80 } }), 'despues')).toBe(30);
  });

  it('larga: fuerza de más de 45 minutos o con 10 series por músculo; resistencia de una hora', () => {
    expect(larga({ ...PESAS, minutos: 45 })).toBe(false);
    expect(larga({ ...PESAS, minutos: 40, seriesPorMusculo: 10 })).toBe(true);
    expect(larga({ inicio: 0, minutos: 60, tipo: 'resistencia' })).toBe(true);
    expect(larga({ inicio: 0, minutos: 59, tipo: 'mixta' })).toBe(false);
  });
});

describe('con Ascent vinculada, las pesas salen de lo que haces de verdad', () => {
  // Martes 8/12/2026. En Perfil, pesas lunes, miércoles y viernes a las 19; en Ascent va los lunes y los miércoles a la mañana.
  const HOY = '2026-12-08';
  const PERFIL: Entreno = { dias: [1, 3, 5], hora: h('19:00'), minutos: 60, tipo: 'fuerza' };
  const a = (fecha: string, hora: string, minutos: number) => {
    const [anio, mes, dia] = fecha.split('-').map(Number);
    return { fecha, minutos, inicio: new Date(anio, mes - 1, dia, ...hora.split(':').map(Number)).toISOString() };
  };
  const ASCENT = { sesiones: [a('2026-11-23', '7:00', 50), a('2026-11-25', '7:30', 70), a('2026-11-30', '7:10', 60), a('2026-12-02', '7:20', 60), a('2026-12-07', '7:30', 55)] };

  it('sin vínculo, el horario de Perfil', () => {
    expect(sesionesConAscent(PERFIL, '2026-12-09', null, HOY)).toEqual(sesionesDelDia(PERFIL, '2026-12-09'));
  });

  it('el día que ya fuiste, la sesión de Ascent con su hora y lo que duró', () => {
    expect(sesionesConAscent(PERFIL, '2026-12-07', ASCENT, HOY)).toEqual([{ inicio: h('7:30'), minutos: 55, tipo: 'fuerza', hecha: true }]);
    expect(terminasteEnAscent(ASCENT, '2026-12-07')).toBe(h('8:25'));
    expect(terminasteEnAscent(ASCENT, HOY)).toBeNull();
  });

  it('los días que sueles ir, a la hora y con lo que sueles tardar; el viernes que nunca vas, sin pesas', () => {
    // Lunes 14: los lunes de antes empezaron 7:00, 7:10 y 7:30 y duraron 50, 60 y 55.
    expect(sesionesConAscent(PERFIL, '2026-12-14', ASCENT, HOY)).toEqual([{ inicio: h('7:10'), minutos: 55, tipo: 'fuerza' }]);
    // Miércoles 9: 7:30 y 7:20, 70 y 60.
    expect(sesionesConAscent(PERFIL, '2026-12-09', ASCENT, HOY)).toEqual([{ inicio: h('7:25'), minutos: 65, tipo: 'fuerza' }]);
    expect(sesionesConAscent(PERFIL, '2026-12-11', ASCENT, HOY)).toEqual([]);
  });

  it('con pocas sesiones con hora, el horario de Perfil; las de sin cronómetro no cuentan', () => {
    const pocas = { sesiones: [a('2026-11-30', '7:10', 60), a('2026-12-02', '7:20', 60), { fecha: '2026-12-04', minutos: 0 }] };
    expect(sesionesConAscent(PERFIL, '2026-12-09', pocas, HOY)).toEqual(sesionesDelDia(PERFIL, '2026-12-09'));
  });

  it('los días sin cronómetro también cuentan como que vas; la hora sale de los cronometrados', () => {
    // Los miércoles sin cronómetro: se va igual, a la hora de siempre de los lunes (la única con hora).
    const sinCrono = { sesiones: [a('2026-11-23', '7:00', 50), a('2026-11-30', '7:10', 60), a('2026-12-07', '7:30', 55), { fecha: '2026-11-25', minutos: 60 }, { fecha: '2026-12-02', minutos: 60 }] };
    expect(sesionesConAscent(PERFIL, '2026-12-09', sinCrono, HOY)).toEqual([{ inicio: h('7:10'), minutos: 55, tipo: 'fuerza' }]);
    // Hoy fuiste sin cronómetro: hay pesas aunque los martes no sueles ir, pero no se sabe cuándo terminaste.
    const hoySinCrono = { sesiones: [...sinCrono.sesiones, { fecha: HOY, minutos: 45 }] };
    expect(sesionesConAscent(PERFIL, HOY, hoySinCrono, HOY)).toHaveLength(1);
    expect(terminasteEnAscent(hoySinCrono, HOY)).toBeNull();
  });

  it('un cronómetro olvidado no corre la hora ni lo que sueles tardar', () => {
    const olvidado = { sesiones: [...ASCENT.sesiones, a('2026-11-16', '7:00', 400)] };
    expect(sesionesConAscent(PERFIL, '2026-12-14', olvidado, HOY)).toEqual([{ inicio: h('7:10'), minutos: 55, tipo: 'fuerza' }]);
  });

  it('la «mixta» puesta a mano suele ser el gimnasio: con Ascent, no queda aparte', () => {
    expect(sesionesConAscent({ ...PERFIL, tipo: 'mixta' }, '2026-12-09', ASCENT, HOY)).toEqual([{ inicio: h('7:25'), minutos: 65, tipo: 'fuerza' }]);
  });

  it('con dos sesiones el mismo día, cada una a su hora; terminaste, en la última', () => {
    // A la mañana 50 minutos y a la noche 40; juntas llegaban como una de 90 a las 7:00.
    const dos = { sesiones: [...ASCENT.sesiones, { ...a(HOY, '7:00', 90), porSesion: [a(HOY, '7:00', 50), a(HOY, '19:30', 40)] }] };
    expect(sesionesConAscent(PERFIL, HOY, dos, HOY)).toEqual([{ inicio: h('7:00'), minutos: 50, tipo: 'fuerza', hecha: true }, { inicio: h('19:30'), minutos: 40, tipo: 'fuerza', hecha: true }]);
    expect(terminasteEnAscent(dos, HOY)).toBe(h('20:10'));
    // La que no se terminó, o duró menos de 5 minutos, llega con 0: no cuenta, y la otra sí.
    const corta = { sesiones: [{ ...a(HOY, '7:00', 40), porSesion: [a(HOY, '7:00', 0), a(HOY, '19:30', 40)] }] };
    expect(sesionesConAscent(PERFIL, HOY, corta, HOY)).toEqual([{ inicio: h('19:30'), minutos: 40, tipo: 'fuerza', hecha: true }]);
    expect(terminasteEnAscent(corta, HOY)).toBe(h('20:10'));
  });

  it('los otros deportes del horario siguen', () => {
    const conBici: Entreno = { ...PERFIL, tipo: 'resistencia' };
    expect(sesionesConAscent(conBici, '2026-12-09', ASCENT, HOY)).toEqual([{ inicio: h('7:25'), minutos: 65, tipo: 'fuerza' }, { inicio: h('19:00'), minutos: 60, tipo: 'resistencia' }]);
  });
});
