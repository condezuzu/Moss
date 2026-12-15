import { describe, expect, it } from '@jest/globals';

import type { Sesion } from './alrededorDelEntreno';
import { textoDelAviso, tituloDelAviso, type Aviso, type Avisos, type Notificacion, type ParaElTexto, type Sueno } from './avisos';
import type { Comida } from './comidas';
import { entrenoParaGuardar } from './cuestionario';
import type { DiaSemana } from './fechas';
import type { Habito } from './habitos';
import { avisosConLoQueConviene, delDeporte, loQueConviene, QUE_CONVIENE, VIAJE_DE_FABRICA, type Conviene, type DeLoQueConviene } from './loQueConviene';
import es from '../textos/es.json';
import en from '../textos/en.json';

/** «7:30» en minutos desde la medianoche. */
const h = (texto: string) => {
  const [hora, minuto] = texto.split(':').map(Number);
  return hora * 60 + minuto;
};
/** Lo mismo en la cuenta de las noches, desde las 18 del día anterior. */
const n = (texto: string) => (h(texto) + 6 * 60) % (24 * 60);

const DIA = '2026-11-03';
/** Se despierta a las 7 y se acuesta a las 23: necesita 8 horas, sin deuda y sin tardar en dormirse. */
const SUENO: Sueno = { habitual: () => ({ dormirse: n('23:00'), despertar: n('7:00') }), necesidad: 8 * 60, deuda: null };
const HORA: Record<Comida, number> = { desayuno: h('7:30'), almuerzo: h('13:00'), merienda: h('17:30'), cena: h('20:30'), snack: h('16:00') };
const META = { kcal: 2400, proteina: 160, carbohidratos: 280, grasas: 75 };
const si = { encendido: true };
const TODOS = Object.fromEntries(QUE_CONVIENE.map((q) => [q, si])) as Avisos;
const pesas = (inicio: string, minutos = 60): Sesion => ({ inicio: h(inicio), minutos, tipo: 'fuerza' });

/** Tu caso: almuerzas a las 13, entrenas pesas a las 16 una hora y tardas una hora en llegar. 75 kg. */
const dia = (extra: Partial<DeLoQueConviene> = {}): DeLoQueConviene => ({
  dia: DIA, ajustes: TODOS, sueno: SUENO, horaDeComida: (c) => HORA[c], sesiones: [pesas('16:00')], viaje: 60,
  meta: META, pesoKg: 75, edad: 32, comidasHabituales: 4, ...extra,
});
const conviene = (extra: Partial<DeLoQueConviene> = {}) => loQueConviene(dia(extra));
const de = (lista: Aviso[], tipo: Aviso['tipo']) => lista.filter((a) => a.tipo === tipo);
const uno = (lista: Aviso[], tipo: Aviso['tipo']) => {
  const [a, ...otros] = de(lista, tipo);
  expect(otros).toEqual([]);
  return a;
};
/** A qué hora suena cada cosa, con el horario de comidas y el de dormir prendidos. */
const elDia = (ajustes: Avisos, { ahora, ...extra }: Partial<DeLoQueConviene> & { ahora?: number } = {}) =>
  avisosConLoQueConviene({
    ...dia(extra), ahora, habitos: [],
    ajustes: { dormir: si, horario: ['desayuno', 'almuerzo', 'merienda', 'cena'], maximoPorDia: 8, ...ajustes },
  }).map((x): [string, string] => [`${String(Math.floor(x.minutos / 60)).padStart(2, '0')}:${String(x.minutos % 60).padStart(2, '0')}`, x.aviso.id]);

describe('tu día: almuerzas a las 13, entrenas a las 16 y tardas una hora en llegar', () => {
  it('el de comer antes suena media hora antes de salir; el café, con su hora; y nada mientras vas', () => {
    expect(elDia({ ...TODOS, comidas: ['cena'] })).toEqual([
      ['07:30', 'horario:desayuno'],
      ['13:00', 'horario:almuerzo'],
      // El café de antes sería al salir, a las 15, y ya quita sueño: suena el corte, a las 14.
      ['14:00', 'cafe'],
      ['14:30', 'antesDeEntrenar:0'],
      ['17:00', 'despuesDeEntrenar:0'],
      ['20:15', 'ultimaComida'],
      // Con el máximo de 8, «Falta anotar la cena» queda afuera.
      ['21:30', 'luces'],
      ['22:30', 'dormir'],
    ]);
  });

  it('desde el almuerzo hasta empezar pasan 3 horas: suena media hora antes de salir, con la hora de la sesión y una idea', () => {
    const antes = uno(conviene(), 'antesDeEntrenar');
    expect(antes).toEqual({ id: 'antesDeEntrenar:0', tipo: 'antesDeEntrenar', minutos: h('14:30'), conviene: { que: 'antesDeEntrenar', entreno: h('16:00') } });
    expect(uno(conviene({ idea: 'Banana' }), 'antesDeEntrenar').conviene).toEqual({ que: 'antesDeEntrenar', entreno: h('16:00'), idea: 'Banana' });
  });

  it('el café: a las 15, al salir, ya cae después del corte (9 h antes de la cama, las 14): queda el último del día', () => {
    expect(uno(conviene(), 'cafe')).toMatchObject({ minutos: h('14:00'), conviene: { que: 'cafe', forma: 'ultimoEntrenas', a: h('14:00'), cama: h('23:00'), entreno: h('16:00') } });
    // Entrenando a las 14, el de las 13 sí entra: faltan 10 h para ir a la cama.
    expect(uno(conviene({ sesiones: [pesas('14:00')] }), 'cafe')).toMatchObject({ minutos: h('12:45'), conviene: { que: 'cafe', forma: 'antes', a: h('13:00'), faltan: 10 * 60 } });
  });

  it('al terminar, la proteína en la merienda: hace más de 4 horas que almorzaste', () => {
    const despues = uno(conviene({ entrenado: h('16:30') }), 'despuesDeEntrenar');
    expect(despues).toMatchObject({ minutos: h('17:00'), comida: 'merienda', reemplaza: ['horario:merienda'] });
    expect(despues.conviene).toEqual({ que: 'despuesDeEntrenar', comida: 'merienda', a: h('17:30'), proteina: 40 });
  });
});

describe('comer antes de entrenar: la regla de Comida y la energía (la 13)', () => {
  it('solo con sesión larga y 3 horas o más sin comer: almorzando a las 13:30, o con una sesión corta, no suena', () => {
    expect(de(conviene({ horaDeComida: (c) => (c === 'almuerzo' ? h('13:30') : HORA[c]) }), 'antesDeEntrenar')).toEqual([]);
    expect(de(conviene({ sesiones: [pesas('16:00', 40)] }), 'antesDeEntrenar')).toEqual([]);
    // Lo suave o de menos de 20 minutos no es entrenar: nada.
    expect(conviene({ sesiones: [{ inicio: h('16:00'), minutos: 60, tipo: 'suave' }] }).filter((a) => a.tipo !== 'luces' && a.tipo !== 'cafe' && a.tipo !== 'ultimaComida')).toEqual([]);
  });

  it('algo unos 45 minutos antes de empezar, o al salir si tardas más: el aviso, media hora antes', () => {
    // Sin merienda (tres comidas), desde el almuerzo de las 13 hasta las 18 pasan 5 horas.
    expect(uno(conviene({ comidasHabituales: 3, sesiones: [pesas('18:00')], viaje: 15 }), 'antesDeEntrenar').minutos).toBe(h('16:45'));
    expect(uno(conviene({ comidasHabituales: 3, sesiones: [pesas('18:00')], viaje: 60 }), 'antesDeEntrenar').minutos).toBe(h('16:30'));
    expect(VIAJE_DE_FABRICA).toBe(15);
  });

  it('la merienda que caería en medio del entreno no suena aparte', () => {
    const antes = uno(conviene({ comidasHabituales: 3, sesiones: [pesas('17:00', 90)], viaje: 15 }), 'antesDeEntrenar');
    expect(antes.reemplaza).toEqual(['horario:merienda', 'comida:merienda']);
  });

  it('si hoy comiste en esas 3 horas, sobra y guarda su lugar; si comiste antes de lo de siempre, también suena', () => {
    expect(uno(conviene({ snacks: [h('9:30'), h('14:30')] }), 'antesDeEntrenar').sobra).toBe(true);
    expect(uno(conviene({ snacks: [h('9:30')] }), 'antesDeEntrenar').sobra).toBeUndefined();
    expect(uno(conviene({ eventos: { almuerzo: h('14:00') } }), 'antesDeEntrenar').sobra).toBe(true);
    // Almorzar a las 12:30 en vez de a las 13:30: hoy sí pasan 3 horas.
    const almuerzo = (c: Comida) => (c === 'almuerzo' ? h('13:30') : HORA[c]);
    expect(uno(conviene({ horaDeComida: almuerzo, eventos: { almuerzo: h('12:30') } }), 'antesDeEntrenar').sobra).toBeUndefined();
  });

  it('entrenando apenas te despiertas, vienes de la noche: suena al despertarte', () => {
    expect(uno(conviene({ sesiones: [pesas('7:30')], viaje: 15 }), 'antesDeEntrenar')).toMatchObject({ minutos: h('7:00'), reemplaza: ['horario:desayuno', 'comida:desayuno'] });
  });
});

describe('el café', () => {
  it('si entrenas tarde, el último del día, y que antes de entrenar mejor sin café', () => {
    expect(uno(conviene({ sesiones: [pesas('20:30')] }), 'cafe')).toMatchObject({ minutos: h('14:00'), conviene: { forma: 'ultimoEntrenas', a: h('14:00'), entreno: h('20:30') } });
  });

  it('sin entreno, suena en el corte, «desde ahora» (9 horas antes de acostarte, sin saber la toma)', () => {
    expect(uno(conviene({ sesiones: [] }), 'cafe')).toEqual({ id: 'cafe', tipo: 'cafe', minutos: h('14:00'), conviene: { que: 'cafe', forma: 'ultimo', a: h('14:00'), cama: h('23:00') } });
  });

  it('cuenta desde la hora de ir a la cama: con 20 minutos para dormirte, el corte no se corre', () => {
    const conLatencia: Sueno = { habitual: () => ({ dormirse: n('23:20'), despertar: n('7:20') }), necesidad: 8 * 60, deuda: null, latencia: 20 };
    // Acostada a las 23:00 y dormida a las 23:20: el corte es a las 14, no a las 14:15.
    expect(uno(conviene({ sesiones: [], sueno: conLatencia }), 'cafe').conviene).toEqual({ que: 'cafe', forma: 'ultimo', a: h('14:00'), cama: h('23:00') });
  });

  it('con tu periodo de melatonina, el corte sigue a tu hora de acostarte (22:45, desde las 13:45) y el texto nombra el periodo', () => {
    const periodo = { inicio: n('22:00'), desde: n('0:00'), hasta: n('1:00'), corrido: null, noches: 7 };
    const conPeriodo: Sueno = { ...SUENO, latencia: 15, periodo: () => periodo };
    expect(uno(conviene({ sesiones: [], sueno: conPeriodo }), 'cafe'))
      .toEqual({ id: 'cafe', tipo: 'cafe', minutos: h('13:45'), conviene: { que: 'cafe', forma: 'ultimo', a: h('13:45'), cama: h('22:45'), periodo: h('24:00') } });
    // Con un preentreno (217,5 mg o más), 13,2 h antes de acostarte: desde las 9:30.
    expect(uno(conviene({ sesiones: [], sueno: conPeriodo, cafeinaPorToma: 250 }), 'cafe').conviene).toMatchObject({ a: h('9:30'), periodo: h('24:00') });
  });

  it('con más cafeína por toma, el corte es antes: con 250 mg, el tope de 13,2 horas', () => {
    expect(uno(conviene({ cafeinaPorToma: 250 }), 'cafe').conviene).toMatchObject({ forma: 'ultimoEntrenas', a: h('9:45') });
  });

  it('con un té (50 mg o menos), sin corte: el de antes de entrenar a su hora y ningún último café', () => {
    expect(uno(conviene({ cafeinaPorToma: 47 }), 'cafe')).toMatchObject({ minutos: h('14:45'), conviene: { forma: 'antes', a: h('15:00'), faltan: 8 * 60 } });
    expect(de(conviene({ cafeinaPorToma: 47, sesiones: [] }), 'cafe')).toEqual([]);
  });

  it('si entrenas apenas te despiertas, no hay café de antes: queda el corte', () => {
    expect(uno(conviene({ sesiones: [pesas('7:30')] }), 'cafe').conviene).toMatchObject({ forma: 'ultimo' });
  });

  it('con «sin déficit», nunca para entrenar; sin datos del sueño, nada', () => {
    expect(uno(conviene({ sinDeficit: true }), 'cafe').conviene).toMatchObject({ forma: 'ultimo' });
    expect(de(conviene({ sueno: null }), 'cafe')).toEqual([]);
  });
});

describe('la proteína después de entrenar', () => {
  it('sin pasar 4 horas desde la comida de antes, en la que sigue', () => {
    const horas = { ...HORA, merienda: h('16:30') };
    const despues = uno(conviene({ sesiones: [pesas('15:00')], viaje: 15, horaDeComida: (c) => horas[c], entrenado: h('15:30') }), 'despuesDeEntrenar');
    expect(despues.conviene).toEqual({ que: 'despuesDeEntrenar', comida: 'merienda', a: h('16:30'), proteina: 40 });
  });

  it('si hace mucho que no comes y la comida siguiente está lejos, antes de una hora', () => {
    // Sin merienda en tu día: la siguiente es la cena de las 20:30.
    const despues = uno(conviene({ sesiones: [pesas('17:00')], viaje: 15, entrenado: h('17:30'), noSuele: ['merienda'] }), 'despuesDeEntrenar');
    expect(despues).toMatchObject({ minutos: h('18:00'), conviene: { que: 'despuesDeEntrenar', a: h('19:00'), proteina: 40 } });
    expect(despues.comida).toBeUndefined();
    expect(despues.reemplaza).toBeUndefined();
  });

  it('al terminar la sesión prevista, aunque Moss no sepa si fuiste (se programa antes); si fuiste antes de tu hora, no', () => {
    const prevista: Sesion = { inicio: h('17:00'), minutos: 60, tipo: 'fuerza' };
    const despues = (entrenado?: number) => uno(conviene({ sesiones: [prevista], viaje: 15, ...(entrenado ? { entrenado } : {}) }), 'despuesDeEntrenar');
    expect(despues()).toMatchObject({ minutos: h('18:00') });
    // Marcado al llegar o al salir: la misma sesión, al terminar.
    expect(despues(h('16:45'))).toMatchObject({ minutos: h('18:00') });
    expect(despues(h('18:20'))).toMatchObject({ minutos: h('18:00') });
    // Fuiste a la mañana: Moss lo supo tarde para avisarte a tiempo, y a la hora de siempre ya no viene al caso.
    expect(despues(h('11:00'))).toMatchObject({ minutos: h('18:00'), sobra: true, sobraDesde: h('11:00') });
    // Ya hecha (Ascent sin cronómetro), lo de antes sobra.
    expect(uno(conviene({ sesiones: [{ ...prevista, hecha: true }], viaje: 15 }), 'antesDeEntrenar').sobra).toBe(true);
    expect(uno(conviene({ sesiones: [prevista], viaje: 15 }), 'antesDeEntrenar').sobra).toBeUndefined();
  });

  it('lo que no sueles comer tampoco es la comida de después, ni el desayuno de «Voy directo al almuerzo»', () => {
    const tarde = { sesiones: [pesas('16:00')], viaje: 15 };
    expect(uno(conviene(tarde), 'despuesDeEntrenar').comida).toBe('merienda');
    expect(uno(conviene({ ...tarde, noSuele: ['merienda'] }), 'despuesDeEntrenar').comida).toBeUndefined();
    const temprano = { sesiones: [pesas('9:00')], viaje: 15, horaDeComida: (c: Comida) => ({ ...HORA, desayuno: h('10:30') })[c] };
    expect(uno(conviene(temprano), 'despuesDeEntrenar').comida).toBe('desayuno');
    expect(uno(conviene({ ...temprano, desayuno: 'directo' }), 'despuesDeEntrenar').comida).not.toBe('desayuno');
  });

  it('lo último que comiste, de las comidas que haces: la merienda que no haces no cuenta (como en Comida)', () => {
    const noche = { sesiones: [pesas('19:00')], viaje: 15, horaDeComida: (c: Comida) => ({ ...HORA, cena: h('21:30') })[c] };
    const conMerienda = uno(conviene({ ...noche, comidasHabituales: 4 }), 'despuesDeEntrenar');
    const sinMerienda = uno(conviene({ ...noche, comidasHabituales: 3 }), 'despuesDeEntrenar');
    expect(conMerienda.comida).toBe('cena');
    // Sin la merienda de las 17:30, lo último es el almuerzo de las 13:00: más de 4 h hasta la cena, en cuanto puedas.
    expect(sinMerienda.comida).toBeUndefined();
    expect(sinMerienda.conviene).toMatchObject({ a: h('21:00') });
    expect(uno(conviene({ ...noche, noSuele: ['merienda'] }), 'despuesDeEntrenar').comida).toBeUndefined();
  });

  it('la comida de después, con la regla de Comida: la merienda si la sueles hacer, y la de siempre que cae mientras entrenas, al terminar', () => {
    const tarde = { sesiones: [pesas('16:00')], viaje: 15 };
    expect(uno(conviene({ ...tarde, comidasHabituales: 3 }), 'despuesDeEntrenar').comida).toBeUndefined();
    const cena = { sesiones: [pesas('20:00', 90)], viaje: 15, horaDeComida: (c: Comida) => ({ ...HORA, cena: h('21:00') })[c] };
    expect(uno(conviene(cena), 'despuesDeEntrenar')).toMatchObject({ comida: 'cena', conviene: { comida: 'cena', a: h('21:30') } });
  });

  it('un entrenamiento de Salud no es la marca: la sesión prevista sigue con sus avisos', () => {
    const lista = conviene({ eventos: { entrenamiento: h('7:15') } });
    expect([uno(lista, 'antesDeEntrenar').sobra, uno(lista, 'despuesDeEntrenar').sobra]).toEqual([undefined, undefined]);
  });

  it('la marca después de algo que ya anotó Salud es de eso: la sesión de la noche sigue con sus avisos', () => {
    const corrida: Sesion = { inicio: h('7:00'), minutos: 45, tipo: 'resistencia', hecha: true };
    const dia = { sesiones: [corrida, pesas('17:00')], viaje: 15 };
    const despues = (entrenado: number) => de(conviene({ ...dia, entrenado }), 'despuesDeEntrenar').map((a) => [a.minutos, !!a.sobra]);
    expect(despues(h('8:00'))).toEqual([[h('7:45'), false], [h('18:00'), false]]);
    // Horas después ya no: fuiste al gimnasio antes de tu hora.
    expect(despues(h('13:10'))).toEqual([[h('7:45'), false], [h('18:00'), true]]);
  });

  it('lo de después nunca se adelanta para dejar lugar: no terminaste', () => {
    // Pesas hasta las 22:15 y el de dormir a las 22:30: va después, no antes.
    const tarde = elDia(TODOS, { sesiones: [pesas('21:15')], viaje: 15 }).find(([, id]) => id === 'despuesDeEntrenar:0');
    expect(tarde && h(tarde[0])).toBeGreaterThanOrEqual(h('22:15'));
  });

  it('lo que no sueles comer no cuenta para comer antes: sin desayuno, entrenar a las 10 es venir de la noche', () => {
    const temprano = { sesiones: [pesas('10:00', 75)], viaje: 15 };
    expect(de(conviene(temprano), 'antesDeEntrenar')).toEqual([]);
    expect(de(conviene({ ...temprano, noSuele: ['desayuno'] }), 'antesDeEntrenar')).toHaveLength(1);
  });

  it('en ayunas a la mañana: antes de una hora, sin comida a la vista', () => {
    expect(uno(conviene({ sesiones: [pesas('7:30')], viaje: 15, entrenado: h('8:00') }), 'despuesDeEntrenar').conviene).toEqual({ que: 'despuesDeEntrenar', a: h('9:30'), proteina: 40 });
  });
});

describe('dos sesiones el mismo día: las pesas a la mañana y el partido a la tarde', () => {
  const partido = (inicio: string): Sesion => ({ inicio: h(inicio), minutos: 90, tipo: 'mixta' });
  const deEntrenar = (lista: Aviso[]) => lista.filter((a) => a.tipo === 'antesDeEntrenar' || a.tipo === 'despuesDeEntrenar').map((a) => a.id);

  it('cada sesión lleva lo suyo: lo de antes, donde va la regla', () => {
    // Sin merienda: antes de las pesas de las 10 desayunaste a las 7:30; antes del partido, pasan 5 horas desde el almuerzo.
    const dos = { sesiones: [pesas('10:00'), partido('18:00')], viaje: 15, comidasHabituales: 3 as const };
    const lista = conviene(dos);
    expect(deEntrenar(lista)).toEqual(['despuesDeEntrenar:0', 'antesDeEntrenar:1', 'despuesDeEntrenar:1']);
    expect(uno(lista, 'antesDeEntrenar')).toMatchObject({ minutos: h('16:45'), conviene: { entreno: h('18:00') } });
    // Lo de después, de cada una al terminar.
    expect(de(lista, 'despuesDeEntrenar')).toMatchObject([
      { id: 'despuesDeEntrenar:0', minutos: h('11:00'), conviene: { a: h('12:00') } },
      { id: 'despuesDeEntrenar:1', minutos: h('19:30'), comida: 'cena', conviene: { comida: 'cena', a: h('20:30') } },
    ]);
  });

  it('haber entrenado es de una sola sesión: la otra sigue con sus avisos', () => {
    const dos = { sesiones: [pesas('11:00'), partido('18:00')], viaje: 15, comidasHabituales: 3 as const };
    expect(deEntrenar(conviene(dos))).toEqual(['antesDeEntrenar:0', 'despuesDeEntrenar:0', 'antesDeEntrenar:1', 'despuesDeEntrenar:1']);
    const sobran = (entrenado: number) => deEntrenar(conviene({ ...dos, entrenado }).filter((a) => a.sobra));
    // Marcaste al terminar las pesas: lo de antes de las pesas ya pasó, y lo del partido queda.
    expect(sobran(h('12:05'))).toEqual(['antesDeEntrenar:0']);
    // Entrenaste antes que todo: fueron las pesas, a otra hora.
    expect(sobran(h('8:00'))).toEqual(['antesDeEntrenar:0', 'despuesDeEntrenar:0']);
    // Marcaste al llegar al partido: es el partido, no las pesas.
    expect(sobran(h('17:45'))).toEqual(['antesDeEntrenar:1']);
    // Marcaste después del partido: lo de las pesas no cambia.
    expect(sobran(h('19:40'))).toEqual(['antesDeEntrenar:1']);
  });

  it('entran en el máximo como lo de entrenar, sin pasarlo', () => {
    const lista = elDia({ ...TODOS, maximoPorDia: 6 }, { sesiones: [pesas('11:00'), partido('18:00')], viaje: 15, comidasHabituales: 3 });
    expect(lista).toHaveLength(6);
    expect(lista.map(([, id]) => id)).toEqual(expect.arrayContaining(['antesDeEntrenar:0', 'antesDeEntrenar:1', 'dormir']));
  });
});

describe('lo que cuenta hacia atrás desde la cama', () => {
  it('la última comida grande: cena 2 horas antes de acostarte (3 con reflujo), y reemplaza la hora de la cena', () => {
    expect(uno(conviene(), 'ultimaComida')).toEqual({
      id: 'ultimaComida', tipo: 'ultimaComida', minutos: h('20:15'), comida: 'cena', conviene: { que: 'ultimaComida', a: h('21:00'), cama: h('23:00') }, reemplaza: ['horario:cena'],
    });
    // Con reflujo, en Cuidados: 3 horas, y el aviso 45 minutos antes.
    expect(uno(conviene({ reflujo: true }), 'ultimaComida')).toMatchObject({ minutos: h('19:15'), conviene: { que: 'ultimaComida', a: h('20:00'), cama: h('23:00') } });
    // Si cenas antes, un cuarto de hora antes de tu cena.
    const horas = { ...HORA, cena: h('18:30') };
    expect(uno(conviene({ horaDeComida: (c) => horas[c] }), 'ultimaComida').minutos).toBe(h('18:15'));
  });

  it('si entrenas a esa hora, o el de después ya habla de la cena, no hay última comida', () => {
    expect(de(conviene({ sesiones: [pesas('20:30')] }), 'ultimaComida')).toEqual([]);
    const horas = { ...HORA, cena: h('18:30') };
    const conCena = conviene({ sesiones: [pesas('17:00')], viaje: 15, horaDeComida: (c) => horas[c], entrenado: h('17:30'), comidasHabituales: 3 });
    expect(uno(conCena, 'despuesDeEntrenar').comida).toBe('cena');
    expect(de(conCena, 'ultimaComida')).toEqual([]);
  });

  it('si terminarías a menos de 2 horas de la cama: hasta qué hora lo fuerte, media hora antes de salir', () => {
    expect(uno(conviene({ sesiones: [pesas('20:30')] }), 'entrenarTarde')).toEqual({
      id: 'entrenarTarde:0', tipo: 'entrenarTarde', minutos: h('19:00'), conviene: { que: 'entrenarTarde', a: h('21:00'), entreno: h('20:30'), cama: h('23:00') },
    });
    // Si empiezas tan tarde que no da, mejor suave.
    expect(uno(conviene({ sesiones: [pesas('21:00')] }), 'entrenarTarde').conviene).toMatchObject({ suave: true });
    expect(de(conviene(), 'entrenarTarde')).toEqual([]);
  });

  it('las luces, hora y media antes de la cama', () => {
    expect(uno(conviene(), 'luces')).toEqual({ id: 'luces', tipo: 'luces', minutos: h('21:30'), conviene: { que: 'luces', cama: h('23:00') } });
  });

  it('sin datos del sueño, nada de esto', () => {
    expect(conviene({ sueno: null }).map((a) => a.tipo)).toEqual(['antesDeEntrenar', 'despuesDeEntrenar']);
  });
});

describe('la recuperación, con Ascent', () => {
  const con = (recuperacion: DeLoQueConviene['recuperacion']) => de(conviene({ conAscent: true, recuperacion }), 'recuperacion');

  it('media hora después de despertarte, los días que entrenas: fuerte desde 70', () => {
    expect(con({ porcentaje: 87 })).toEqual([{ id: 'recuperacion', tipo: 'recuperacion', minutos: h('7:30'), conviene: { que: 'recuperacion', porcentaje: 87, fuerte: true } }]);
    expect(con({ porcentaje: 52, dormido: 340 })[0].conviene).toEqual({ que: 'recuperacion', porcentaje: 52, fuerte: false, dormido: 340 });
    // Lo dormido se nombra solo si fue poco.
    expect(con({ porcentaje: 52, dormido: 450 })[0].conviene).toEqual({ que: 'recuperacion', porcentaje: 52, fuerte: false });
    expect([con({ porcentaje: 69 })[0].conviene, con({ porcentaje: 70 })[0].conviene]).toMatchObject([{ fuerte: false }, { fuerte: true }]);
  });

  it('mientras no llega, guarda su lugar sin sonar; sin Ascent o sin entreno, nada', () => {
    expect(con(null)[0].sobra).toBe(true);
    expect(de(conviene({ recuperacion: { porcentaje: 87 } }), 'recuperacion')).toEqual([]);
    expect(de(conviene({ conAscent: true, recuperacion: { porcentaje: 87 }, sesiones: [] }), 'recuperacion')).toEqual([]);
  });
});

describe('lo que ya pasó no suena', () => {
  it('si entrenaste a otra hora, nada de antes ni de después; el café queda en el corte', () => {
    const otraHora = conviene({ entrenado: h('9:10') });
    expect([uno(otraHora, 'antesDeEntrenar'), uno(otraHora, 'despuesDeEntrenar')]).toMatchObject([{ sobra: true, sobraDesde: h('9:10') }, { sobra: true, sobraDesde: h('9:10') }]);
    expect(uno(otraHora, 'cafe')).toEqual({ id: 'cafe', tipo: 'cafe', minutos: h('14:00'), conviene: { que: 'cafe', forma: 'ultimo', a: h('14:00'), cama: h('23:00') } });
    // Si el café de antes ya había sonado cuando marcaste, queda como estaba, y no suena otro.
    expect(uno(conviene({ sesiones: [pesas('14:30')], entrenado: h('13:30') }), 'cafe')).toMatchObject({ minutos: h('13:15'), sobra: true });
    expect(uno(conviene({ entrenado: h('9:10'), sesiones: [pesas('20:30')] }), 'cafe').conviene).toMatchObject({ forma: 'ultimo' });
    expect(uno(conviene({ entrenado: h('9:10'), sesiones: [pesas('20:30')] }), 'entrenarTarde').sobra).toBe(true);
    // Entrenaste a tu hora: lo de después sigue.
    expect(uno(conviene({ entrenado: h('17:05') }), 'despuesDeEntrenar').sobra).toBeUndefined();
  });

  it('si entrenaste a otra hora, la hora del almuerzo y la de la merienda vuelven a sonar en su lugar', () => {
    expect(elDia(TODOS, { entrenado: h('9:10'), ahora: h('9:15') })).toEqual([
      ['13:00', 'horario:almuerzo'],
      ['14:00', 'cafe'],
      ['17:30', 'horario:merienda'],
      ['20:15', 'ultimaComida'],
      ['21:30', 'luces'],
      ['22:30', 'dormir'],
    ]);
    // Y no cambia al reprogramar más tarde: a las 12:45 la hora del almuerzo sigue en pie.
    expect(elDia(TODOS, { entrenado: h('9:10'), ahora: h('12:45') })[0]).toEqual(['13:00', 'horario:almuerzo']);
  });

  it('el de antes no suena si almorzaste a menos de 3 horas de empezar; el de la última comida, si ya cenaste', () => {
    const almorzaste = elDia(TODOS, { anotadas: new Set<Comida>(['desayuno', 'almuerzo']), eventos: { desayuno: h('7:35'), almuerzo: h('13:30') } });
    expect(almorzaste.map(([, id]) => id)).not.toContain('antesDeEntrenar:0');
    // Tampoco vuelve la hora del almuerzo, que ya pasó.
    expect(almorzaste.map(([, id]) => id)).not.toContain('horario:almuerzo');
    const cenaste = elDia(TODOS, { anotadas: new Set<Comida>(['cena']), eventos: { cena: h('19:00') } });
    expect(cenaste.map(([, id]) => id)).not.toContain('ultimaComida');
  });

  it('lo que sobra guarda su lugar en el máximo, como un hábito hecho', () => {
    const leer: Habito = { id: 'leer', nombre: 'Leer', icono: 'star', dias: [0, 1, 2, 3, 4, 5, 6], fuente: { tipo: 'manual' }, orden: 0, desde: '2026-01-01' };
    const ajustes: Avisos = { dormir: si, antesDeEntrenar: si, maximoPorDia: 2, habitos: [{ habito: 'leer', cuando: { tipo: 'hora', minutos: h('18:00') }, dias: [] }] };
    const lista = (entrenado: number | null) => avisosConLoQueConviene({ ...dia(), habitos: [leer], ajustes, entrenado }).map((x) => x.aviso.id);
    expect(lista(null)).toEqual(['antesDeEntrenar:0', 'dormir']);
    // Entrenaste a la mañana: el de comer antes no suena, y leer no entra en su lugar.
    expect(lista(h('9:00'))).toEqual(['dormir']);
  });

  it('lo que ya sonó hoy no vuelve', () => {
    expect(elDia(TODOS, { ahora: h('15:00') }).map(([hora]) => hora)).toEqual(['17:00', '20:15', '21:30', '22:30']);
  });
});

describe('las prioridades y el máximo', () => {
  it('con pocos, quedan el de dormir, lo de entrenar, tus hábitos y el horario; al final lo que cuenta desde la cama', () => {
    const ids = (maximo: number) => elDia({ ...TODOS, maximoPorDia: maximo }).map(([, id]) => id);
    expect(ids(3)).toEqual(['antesDeEntrenar:0', 'despuesDeEntrenar:0', 'dormir']);
    expect(ids(4)).toEqual(['horario:desayuno', 'antesDeEntrenar:0', 'despuesDeEntrenar:0', 'dormir']);
    // Después, la hora del almuerzo y la última comida; luego el café; las luces, lo último.
    expect(ids(5)).toContain('horario:almuerzo');
    expect(ids(6)).toContain('ultimaComida');
    expect(ids(7)).toContain('cafe');
    expect(ids(7)).not.toContain('luces');
  });

  it('cada uno se apaga solo; apagados todos, nada cambia', () => {
    // Con todo lo del día: el entreno tarde, Ascent, el partido de mañana y la carrera de pasado mañana.
    const todo = { conAscent: true, recuperacion: { porcentaje: 80 }, sesiones: [pesas('20:30')], partidos: [{ dia: '2026-11-04' }], carrera: { fecha: '2026-11-05', minutos: 120 } };
    const prendidos = conviene(todo).map((a) => a.tipo);
    expect(prendidos).toEqual(expect.arrayContaining(['antesDeEntrenar', 'recuperacion', 'partido', 'carrera']));
    for (const q of QUE_CONVIENE) {
      const sin = conviene({ ...todo, ajustes: { ...TODOS, [q]: { encendido: false } } as Avisos });
      expect(sin.map((a) => a.tipo)).toEqual(prendidos.filter((t) => t !== q));
    }
    expect(conviene({ ajustes: {} })).toEqual([]);
  });

  it('con «sin déficit», nada de comida para entrenar ni la última comida', () => {
    expect(conviene({ sinDeficit: true }).map((a) => a.tipo)).toEqual(['cafe', 'luces']);
  });

  it('con un cuidado que apaga lo de entrenar, tampoco el café de antes ni lo del deporte; la última comida queda libre', () => {
    const lista = conviene({ sinLoDeEntrenar: true, sesiones: [pesas('14:00')], partidos: [{ dia: '2026-11-04' }] });
    expect(lista.map((a) => a.tipo)).toEqual(['cafe', 'ultimaComida', 'luces']);
    // El café ya no es para entrenar: queda el último del día.
    expect(uno(lista, 'cafe').conviene).toMatchObject({ forma: 'ultimo' });
  });
});

describe('según el deporte: la víspera del partido y la carrera larga', () => {
  const MIERCOLES = '2026-11-04';
  const JUEVES = '2026-11-05';
  const sinEntreno = (extra: Partial<DeLoQueConviene> = {}) => conviene({ sesiones: [], ...extra });

  it('la víspera del partido, a la hora del almuerzo de siempre y en lugar de ella; el día del partido, no', () => {
    expect(uno(sinEntreno({ partidos: [{ dia: MIERCOLES, hora: h('21:00') }] }), 'partido')).toEqual({
      id: 'partido', tipo: 'partido', minutos: h('13:00'), reemplaza: ['horario:almuerzo'], conviene: { que: 'partido' },
    });
    expect(de(sinEntreno({ partidos: [{ dia: DIA }] }), 'partido')).toEqual([]);
    expect(de(sinEntreno({ partidos: [{ dia: JUEVES }] }), 'partido')).toEqual([]);
  });

  it('dos días antes de una carrera de más de 90 minutos; el día antes, o con 90 minutos, no', () => {
    expect(uno(sinEntreno({ carrera: { fecha: JUEVES, minutos: 120 } }), 'carrera')).toMatchObject({ minutos: h('13:00'), conviene: { que: 'carrera' } });
    expect(de(sinEntreno({ carrera: { fecha: JUEVES, minutos: 90 } }), 'carrera')).toEqual([]);
    expect(de(sinEntreno({ carrera: { fecha: MIERCOLES, minutos: 120 } }), 'carrera')).toEqual([]);
  });

  it('la hora del almuerzo corre con lo que anotaste hoy, y anotar el almuerzo no lo calla', () => {
    expect(uno(sinEntreno({ partidos: [{ dia: MIERCOLES }], eventos: { desayuno: h('9:00') } }), 'partido').minutos).toBe(h('14:30'));
    const almorzaste = elDia(TODOS, { sesiones: [], partidos: [{ dia: MIERCOLES }], anotadas: new Set<Comida>(['desayuno', 'almuerzo']), eventos: { desayuno: h('7:35'), almuerzo: h('13:00') } });
    expect(almorzaste.map(([, id]) => id)).toContain('partido');
  });

  it('apagados de fábrica, nada con «sin déficit», y cuentan para el máximo como lo de entrenar', () => {
    const partidos = [{ dia: MIERCOLES }];
    expect(loQueConviene({ ...dia({ partidos }), ajustes: { dormir: si } })).toEqual([]);
    expect(loQueConviene({ ...dia({ partidos, sesiones: [] }), ajustes: { partido: si } }).map((a) => a.id)).toEqual(['partido']);
    expect(de(sinEntreno({ partidos, sinDeficit: true }), 'partido')).toEqual([]);
    const ids = (maximo: number) => elDia({ ...TODOS, maximoPorDia: maximo }, { sesiones: [], partidos }).map(([, id]) => id);
    expect(ids(8)).not.toContain('horario:almuerzo');
    expect(ids(2)).toEqual(['partido', 'dormir']);
  });

  it('de lo guardado en Perfil › Entrenamiento: los partidos de cada semana y la próxima carrera, solo con ese deporte', () => {
    // Pesas y fútbol, con partido los sábados a las 16: el sábado 7 de noviembre.
    const conFutbol = entrenoParaGuardar({
      tipos: ['fuerza', 'equipo'], viaje: 15, partidos: { dia: 6, hora: h('16:00') },
      sesiones: [{ tipo: 'fuerza', dias: [1, 3], hora: h('19:00'), minutos: 60 }, { tipo: 'equipo', dias: [6], hora: h('16:00'), minutos: 100 }],
    })!;
    expect(delDeporte(conFutbol, '2026-11-02', '2026-11-10')).toEqual({ partido: true, carrera: false, partidos: [{ dia: '2026-11-07', hora: h('16:00'), minutos: 100 }], proximaCarrera: null });
    // Aunque la hora de entrenar se haya cambiado a mano, el partido sigue siendo el sábado.
    expect(delDeporte({ ...conFutbol, hora: h('20:00') }, '2026-11-02', '2026-11-10').partidos.map((p) => p.dia)).toEqual(['2026-11-07']);
    // El viernes 6, con su interruptor prendido, suena «Mañana juegas».
    const viernes = (ajustes: Avisos) => loQueConviene({ ...dia({ dia: '2026-11-06', sesiones: [], partidos: delDeporte(conFutbol, '2026-11-02', '2026-11-10').partidos }), ajustes });
    expect(viernes({ partido: si }).map((a) => a.id)).toEqual(['partido']);
    // Con correr, la carrera; el horario de antes dice su tipo, y «mixta» va como partidos, igual que en Perfil › Entrenamiento.
    const carrera = { fecha: '2026-11-08', minutos: 120 };
    const corre = { dias: [2, 4] as DiaSemana[], hora: h('7:00'), minutos: 45, tipo: 'resistencia' as const, carrera };
    expect(delDeporte(corre, '2026-11-02', '2026-11-10')).toEqual({ partido: false, carrera: true, partidos: [], proximaCarrera: carrera });
    expect(delDeporte({ ...corre, tipo: 'mixta' }, '2026-11-02', '2026-11-10')).toEqual({ partido: true, carrera: false, partidos: [], proximaCarrera: null });
    // Sin ese deporte, lo que quedó guardado no cuenta.
    expect(delDeporte({ ...conFutbol, tipos: ['fuerza'] }, '2026-11-02', '2026-11-10')).toMatchObject({ partido: false, partidos: [] });
    expect(delDeporte(null, '2026-11-02', '2026-11-10')).toEqual({ partido: false, carrera: false, partidos: [], proximaCarrera: null });
  });
});

describe('lo que dice cada uno', () => {
  type Rama = { [k: string]: string | Rama };
  const palabras = (idioma: Rama) => (clave: string, valores: Record<string, string | number> = {}) => {
    const hoja = clave.split('.').reduce<string | Rama>((o, k) => (o as Rama)[k], idioma);
    if (typeof hoja !== 'string') throw new Error(`Falta ${clave}`);
    return hoja.replace(/\{(\w+)\}/g, (_, k) => {
      if (valores[k] === undefined) throw new Error(`Falta {${k}} en ${clave}`);
      return String(valores[k]);
    });
  };
  const duracion = (m: number) => (m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
  const para = (idioma: Rama): ParaElTexto => ({ t: palabras(idioma), habito: () => '', plan: () => '', duracion });
  const aviso = (c: Conviene): Notificacion => ({ dia: DIA, minutos: 0, aviso: { id: 'x', minutos: 0, tipo: c.que, conviene: c } });
  const dicho = (c: Conviene, idioma: Rama = es as unknown as Rama) => [tituloDelAviso(aviso(c), para(idioma)), textoDelAviso(aviso(c), para(idioma))];

  it('el título dice de qué se trata y el texto, a qué hora, cuánto y por qué, sin mandar', () => {
    expect(dicho({ que: 'antesDeEntrenar', entreno: h('18:00') }))
      .toEqual(['Sesión larga a las 18:00', 'Comer algo antes puede ayudarte a aguantar. Por ejemplo, una fruta o pan.']);
    expect(dicho({ que: 'antesDeEntrenar', entreno: h('18:00'), idea: 'Banana' })[1]).toBe('Comer algo antes puede ayudarte a aguantar. Por ejemplo: Banana.');
    expect(dicho({ que: 'cafe', forma: 'antes', a: h('15:00'), faltan: 480 })).toEqual(['Café antes de entrenar', 'Si tomas uno, las 15:00 son buen momento: una hora antes de empezar y a 8 h de acostarte.']);
    expect(dicho({ que: 'cafe', forma: 'ultimo', a: h('14:00'), cama: h('23:45'), periodo: h('24:00') }))
      .toEqual(['Desde ahora, mejor sin cafeína', 'Tu periodo de melatonina empieza a las 00:00: la cafeína podría quitarle calidad a tu sueño.']);
    expect(dicho({ que: 'cafe', forma: 'ultimo', a: h('14:00'), cama: h('23:00') })[1]).toBe('Te acuestas a las 23:00: la cafeína de ahora podría quitarle calidad a tu sueño.');
    expect(dicho({ que: 'cafe', forma: 'ultimoEntrenas', a: h('15:00'), cama: h('24:00'), entreno: h('20:30') }))
      .toEqual(['Desde ahora, mejor sin cafeína', 'Entrenas a las 20:30, pero te acuestas a las 00:00 y la cafeína dura horas.']);
    expect(dicho({ que: 'despuesDeEntrenar', comida: 'merienda', a: h('17:30'), proteina: 40 })).toEqual(['Proteína después de entrenar', 'Unos 40 g, en la merienda de las 17:30.']);
    expect(dicho({ que: 'despuesDeEntrenar', a: h('19:00') })[1]).toBe('Algo con proteína, antes de las 19:00.');
    expect(dicho({ que: 'ultimaComida', a: h('20:00'), cama: h('23:00') })).toEqual(['Última comida grande', 'Si cenas antes de las 20:00, te acuestas a las 23:00 con la digestión hecha.']);
    expect(dicho({ que: 'entrenarTarde', a: h('21:00'), entreno: h('20:30'), cama: h('23:00') })).toEqual(['Evita entrenar fuerte de noche', 'Lo fuerte, hasta las 21:00: así tu temperatura y tu cortisol bajan antes de acostarte, a las 23:00.']);
    expect(dicho({ que: 'luces', cama: h('23:00') })).toEqual(['Buen momento para bajar la luz', 'Te acuestas a las 23:00. Con luz baja y cálida, tu melatonina sube a tiempo.']);
    expect(dicho({ que: 'recuperacion', porcentaje: 52, fuerte: false, dormido: 340 })).toEqual(['Recuperación: 52 %', 'Hoy, mejor suave: dormiste 5 h 40 min.']);
    expect(dicho({ que: 'partido' })).toEqual(['Mañana juegas', 'Hoy y mañana, carbohidratos en cada comida.']);
    expect(dicho({ que: 'carrera' })).toEqual(['Tu carrera es pasado mañana', 'Carbohidratos en todas tus comidas y menos fibra.']);
    expect(dicho({ que: 'carrera' }, en as unknown as Rama)).toEqual(['Race in two days', 'Carbs at every meal, and less fiber.']);
    expect(dicho({ que: 'antesDeEntrenar', entreno: h('18:00'), idea: 'Banana' }, en as unknown as Rama))
      .toEqual(['Long session at 18:00', 'Eating something beforehand may help you last. For example: Banana.']);
    expect(dicho({ que: 'cafe', forma: 'ultimo', a: h('14:00'), cama: h('23:45'), periodo: h('24:00') }, en as unknown as Rama))
      .toEqual(['Best to skip caffeine from now', 'Your melatonin window starts at 00:00: caffeine could lower your sleep quality.']);
  });

  it('el horario y los hábitos siguen con el nombre de la app de título', () => {
    expect(tituloDelAviso({ dia: DIA, minutos: 0, aviso: { id: 'horario:cena', minutos: 0, tipo: 'horario', comida: 'cena' } }, para(es as unknown as Rama))).toBe('Moss');
  });

  it('todas las formas tienen su texto en los dos idiomas, sin nada sin completar y cortas', () => {
    const formas: Conviene[] = [
      { que: 'antesDeEntrenar', entreno: h('18:00') }, { que: 'antesDeEntrenar', entreno: h('18:00'), idea: 'Pan integral con mermelada' },
      ...(['desayuno', 'almuerzo', 'merienda', 'cena'] as const).flatMap((comida) => [
        { que: 'despuesDeEntrenar' as const, comida, a: h('17:30'), proteina: 40 },
        { que: 'despuesDeEntrenar' as const, comida, a: h('17:30') },
      ]),
      { que: 'despuesDeEntrenar', a: h('19:00'), proteina: 40 },
      { que: 'cafe', forma: 'antes', a: h('15:00'), faltan: 480 }, ...[{}, { periodo: h('24:55') }].flatMap((p) => [
        { que: 'cafe' as const, forma: 'ultimo' as const, a: h('15:00'), cama: h('24:40'), ...p },
        { que: 'cafe' as const, forma: 'ultimoEntrenas' as const, a: h('15:00'), cama: h('24:40'), entreno: h('20:30'), ...p },
      ]),
      { que: 'ultimaComida', a: h('20:00'), cama: h('23:00') },
      { que: 'entrenarTarde', a: h('21:00'), entreno: h('20:30'), cama: h('23:00') }, { que: 'entrenarTarde', a: h('21:00'), entreno: h('21:15'), cama: h('23:00'), suave: true },
      { que: 'luces', cama: h('23:00') },
      { que: 'recuperacion', porcentaje: 87, fuerte: true }, { que: 'recuperacion', porcentaje: 52, fuerte: false, dormido: 340 }, { que: 'recuperacion', porcentaje: 40, fuerte: false },
      { que: 'partido' }, { que: 'carrera' },
    ];
    for (const idioma of [es, en] as unknown as Rama[]) {
      for (const c of formas) {
        const [titulo, texto] = dicho(c, idioma);
        expect(`${titulo} ${texto}`).not.toMatch(/[{}]|undefined|NaN/);
        expect(titulo.length).toBeLessThanOrEqual(32);
        expect(texto.length).toBeLessThanOrEqual(100);
      }
    }
  });
});
