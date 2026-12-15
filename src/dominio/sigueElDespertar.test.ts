import { describe, expect, it } from '@jest/globals';

import { entrenasteCercaDeLaCama, horasDeSueno, PENDIENTES_EN_EL_AVISO, SEPARACION, textoDelAviso, tituloDelAviso, type Avisos, type Notificacion, type ParaElTexto, type Sueno } from './avisos';
import type { Comida } from './comidas';
import { diaDeLaSemana, type DiaSemana } from './fechas';
import type { Habito } from './habitos';
import type { PeriodoDeMelatonina } from './melatonina';
import { LUCES } from './loQueConviene';
import {
  alternarSinAnotar, ANTES_DEL_PERIODO, avisosDelDespertar, avisosQueSiguenElDespertar, comidasSinAnotar, DE_FABRICA, deFabrica, despertarDelDia, DEUDA_SIN_SABERLO, HORARIO_DE_FABRICA, MAS,
  MAXIMO_QUE_SIGUE_EL_DESPERTAR, maximoDeFabrica, REVOLUCIONES, soloAlAbrir, type DelDespertar, type DeSigueElDespertar, type SenalesDelDespertar,
} from './sigueElDespertar';
import es from '../textos/es.json';
import en from '../textos/en.json';

const h = (texto: string) => {
  const [hora, minuto] = texto.split(':').map(Number);
  return hora * 60 + minuto;
};
/** En la cuenta de las noches, desde las 18 del día anterior. */
const n = (texto: string) => (h(texto) + 6 * 60) % (24 * 60);

const VIERNES = '2026-10-23';
// Se duerme a las 23:45 y se despierta a las 7:30; necesita 8 h, media hora despierta en la noche, tarda 15
// minutos en dormirse y tiene 1 h 30 min de deuda (ayer, 2 h 20 min). Su hora de dormirse esta noche es 15 minutos
// antes de lo de siempre, las 23:30 (horasDeSueno), y la de acostarse, con su margen, las 23:15.
const SIN_PERIODO: Sueno = { habitual: () => ({ dormirse: n('23:45'), despertar: n('7:30') }), necesidad: 480, deuda: 90, despierto: 30, latencia: 15 };
// Su periodo de melatonina, el que dice Sueño: de 23:30 a 0:30, con la melatonina subiendo desde las 21:30.
const PERIODO: PeriodoDeMelatonina = { inicio: n('21:30'), desde: n('23:30'), hasta: n('0:30'), corrido: 0, noches: 7 };
const SUENO: Sueno = { ...SIN_PERIODO, periodo: () => PERIODO };
const conDespertar = (despertar: number | null): Sueno => ({ ...SUENO, despertarReal: (d) => (d === VIERNES ? despertar : null) });
const HORARIO: Comida[] = ['desayuno', 'almuerzo', 'merienda', 'cena'];
const HORA: Record<Comida, number> = { desayuno: h('7:30'), almuerzo: h('13:00'), merienda: h('17:00'), cena: h('20:30'), snack: h('16:00') };
const META = { kcal: 2400, proteina: 150, carbohidratos: 280, grasas: 75 };
const NADA = { kcal: 0, proteina: 0, carbohidratos: 0, grasas: 0 };
/** La noche entera, prendida a mano: de fábrica (25/11/2026) suena solo tu periodo de melatonina. */
const LA_NOCHE: Avisos = { dormir: { encendido: true }, luces: { encendido: true }, revoluciones: { encendido: true } };
const AJUSTES: Avisos = deFabrica({ pesarse: { encendido: true, todos: true }, horario: HORARIO, ...LA_NOCHE });
const MEDITAR: Habito = { id: 'meditar', nombre: 'meditar', icono: 'star', dias: [0, 1, 2, 3, 4, 5, 6], fuente: { tipo: 'manual' }, orden: 0, desde: '2026-01-01' };

const dia = (extra: Partial<DeSigueElDespertar & { ahora: number; habitos: Habito[] }> = {}): Notificacion[] =>
  avisosQueSiguenElDespertar({
    dia: VIERNES, ajustes: AJUSTES, habitos: [], sueno: conDespertar(h('10:00')), horaDeComida: (c) => HORA[c],
    deudaAntes: 140, meta: META, comido: NADA, ...extra,
  });
const ids = (lista: Notificacion[]) => lista.map((x) => x.aviso.id);
const aLa = (lista: Notificacion[], id: string) => lista.find((x) => x.aviso.id === id)?.minutos;

type Rama = { [k: string]: string | Rama };
const palabras = (idioma: Rama) => (clave: string, valores: Record<string, string | number> = {}) => {
  const hoja = clave.split('.').reduce<string | Rama>((o, k) => (o as Rama)[k], idioma);
  if (typeof hoja !== 'string') throw new Error(`Falta ${clave}`);
  return hoja.replace(/\{(\w+)\}/g, (_, k) => {
    if (valores[k] === undefined) throw new Error(`Falta {${k}} en ${clave}`);
    return String(valores[k]);
  });
};
const duracion = (m: number) => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`);
const ES = es as unknown as Rama;
const EN = en as unknown as Rama;
const para = (idioma: Rama): ParaElTexto => ({ t: palabras(idioma), habito: () => '', plan: () => '', duracion });
const dice = (x: Notificacion | undefined, idioma: Rama = ES) => (x ? textoDelAviso(x, para(idioma)) : '');
/** El título y el cuerpo. */
const dos = (x: Notificacion | undefined, idioma: Rama = ES) => (x ? [tituloDelAviso(x, para(idioma)), textoDelAviso(x, para(idioma))] : []);

describe('la mañana espera a tu despertar', () => {
  it('mientras no se sabe a qué hora te despertaste, de la mañana suena solo la deuda, 45 minutos después de tu hora de siempre', () => {
    const lista = dia({ sueno: conDespertar(null), ajustes: { ...AJUSTES, habitos: [{ habito: 'meditar', cuando: { tipo: 'despertar', despues: 15 }, dias: [] }] }, habitos: [MEDITAR] });
    for (const id of ['pesarse', 'desayuno', 'horario:desayuno', 'habito:meditar:0']) expect(ids(lista)).not.toContain(id);
    expect(aLa(lista, 'deuda')).toBe(h('8:15'));
    // El almuerzo y la noche sí: no dependen de la mañana.
    expect(ids(lista)).toEqual(expect.arrayContaining(['horario:almuerzo', 'melatonina', 'dormir']));
  });

  it('con el despertar, de a uno: la deuda, pesarse y «¿Desayunas hoy?», en lugar de la hora del desayuno', () => {
    // Te despertaste a las 7:00, antes que siempre (7:30), y Moss lo supo al momento.
    const temprano = dia({ sueno: conDespertar(h('7:00')) });
    expect([aLa(temprano, 'deuda'), aLa(temprano, 'pesarse'), aLa(temprano, 'desayuno')]).toEqual([h('7:00'), h('7:20'), h('7:40')]);
    // A las 10:00, más tarde que siempre: la deuda ya sonó a las 8:15, y lo demás va desde tu despertar, en sus lugares.
    const lista = dia();
    expect([aLa(lista, 'deuda'), aLa(lista, 'pesarse'), aLa(lista, 'desayuno')]).toEqual([h('8:15'), h('10:20'), h('10:40')]);
    expect(ids(lista)).not.toContain('horario:desayuno');
    expect(lista.find((x) => x.aviso.id === 'desayuno')?.aviso.comida).toBe('desayuno');
    // Los hábitos de al despertar cuentan desde el despertar de verdad.
    const conHabito = dia({ ajustes: { ...AJUSTES, habitos: [{ habito: 'meditar', cuando: { tipo: 'despertar', despues: 15 }, dias: [] }] }, habitos: [MEDITAR] });
    expect(aLa(conHabito, 'habito:meditar:0')).toBeGreaterThanOrEqual(h('10:00'));
  });

  it('sin la deuda prendida, pesarse va como siempre, a los 10 minutos; si ya desayunaste, ni pesarse ni la pregunta', () => {
    const sinDeuda = dia({ ajustes: { ...AJUSTES, deuda: { encendido: false } } });
    expect(ids(sinDeuda)).not.toContain('deuda');
    expect(aLa(sinDeuda, 'pesarse')).toBe(h('10:10'));
    const desayuno = dia({ anotadas: new Set(['desayuno']), eventos: { desayuno: h('10:30') } });
    expect(ids(desayuno)).not.toContain('pesarse');
    expect(ids(desayuno)).not.toContain('desayuno');
  });

  it('pesarse sigue siendo lo que elegiste: el día del control o todos', () => {
    expect(ids(dia({ ajustes: { ...AJUSTES, pesarse: { encendido: true } } }))).not.toContain('pesarse');
    expect(dia({ ajustes: { ...AJUSTES, pesarse: { encendido: true } }, diaDelControl: 5 }).find((x) => x.aviso.id === 'pesarse')?.aviso.control).toBe(true);
    expect(ids(dia({ ajustes: { ...AJUSTES, pesarse: undefined } }))).not.toContain('pesarse');
  });

  it('la deuda, sin festejar: en el título, si bajó o subió; en el cuerpo, en cuánto quedó y cuánto cambió desde ayer', () => {
    const deuda = (ahora: number, antes: number | null, idioma: Rama = ES) =>
      dos(dia({ sueno: { ...conDespertar(h('7:00')), deuda: ahora }, deudaAntes: antes }).find((x) => x.aviso.id === 'deuda'), idioma);
    expect(deuda(90, 140)).toEqual(['Tu deuda de sueño bajó', 'Ahora es de 1 h 30 min: 1 h menos que ayer.']);
    expect(deuda(120, 90)).toEqual(['Tu deuda de sueño subió', 'Ahora es de 2 h: 30 min más que ayer.']);
    // A la media hora, como en Sueño: 80 y 95 son lo mismo.
    expect(deuda(80, 95)).toEqual(['Tu deuda de sueño sigue igual', 'Sigue en 1 h 30 min, como ayer.']);
    expect(deuda(0, 60)).toEqual(['Tu deuda de sueño bajó a cero', 'Dormiste lo que te faltaba.']);
    expect(deuda(0, 0)).toEqual(['Sin deuda de sueño', 'Duermes lo que necesitas.']);
    // La primera vez, sin el día anterior: cuánta y qué es.
    expect(deuda(60, null)).toEqual(['Tu deuda de sueño: 1 h', 'Es lo que te falta dormir de las últimas dos semanas.']);
    expect(deuda(90, 140, EN)).toEqual(['Your sleep debt went down', 'Now 1 h 30 min: 1 h less than yesterday.']);
    // Sin datos de la deuda, no hay aviso.
    expect(ids(dia({ sueno: { ...conDespertar(h('10:00')), deuda: null } }))).not.toContain('deuda');
  });
});

describe('la deuda llega todas las mañanas (lo pediste el 27/11/2026)', () => {
  const supoA = (despertar: string, cuando: string): Sueno => ({ ...conDespertar(h(despertar)), despertarSabido: (d) => (d === VIERNES ? h(cuando) : null) });
  const laDeuda = (lista: Notificacion[]) => lista.filter((x) => x.aviso.id === 'deuda');

  it('si 45 minutos después de tu hora de siempre Moss todavía no sabe cómo fue la noche, suena igual, con la de ayer y sin inventar la de hoy', () => {
    // Te despiertas siempre a las 7:30, y Moss no se abrió ni corrió de fondo: suena a las 8:15, y no a las 7:32, que
    // el día que duermes un rato más te despertaba.
    expect(DEUDA_SIN_SABERLO).toBe(45);
    const lista = dia({ sueno: conDespertar(null) });
    expect(laDeuda(lista).map((x) => x.minutos)).toEqual([h('7:30') + DEUDA_SIN_SABERLO]);
    expect(dos(laDeuda(lista)[0])).toEqual(['Tu deuda de sueño', 'Ayer era de 2 h 30 min. Al abrir Moss se suma la noche de anoche.']);
    expect(dos(laDeuda(lista)[0], EN)).toEqual(['Your sleep debt', 'Yesterday it was 2 h 30 min. Opening Moss adds last night.']);
    expect(dos(laDeuda(dia({ sueno: conDespertar(null), deudaAntes: 10 }))[0])[1]).toBe('Ayer no tenías deuda. Al abrir Moss se suma la noche de anoche.');
    // Sin la de ayer (Moss lleva días sin abrirse), sin número.
    expect(dos(laDeuda(dia({ sueno: conDespertar(null), deudaAntes: null }))[0])).toEqual(['Tu deuda de sueño', 'Al abrir Moss se suman tus últimas noches.']);
    expect(dos(laDeuda(dia({ sueno: conDespertar(null), deudaAntes: null }))[0], EN)[1]).toBe('Opening Moss adds your latest nights.');
  });

  it('apagada, sin datos de la deuda o sin tu hora de siempre, no suena', () => {
    expect(laDeuda(dia({ sueno: conDespertar(null), ajustes: { ...AJUSTES, deuda: { encendido: false } } }))).toEqual([]);
    expect(laDeuda(dia({ sueno: { ...conDespertar(null), deuda: null } }))).toEqual([]);
    expect(laDeuda(dia({ sueno: { ...conDespertar(null), habitual: () => null } }))).toEqual([]);
  });

  it('si Moss se entera antes de esa hora, suena la de siempre, con si bajó o subió, y no la otra', () => {
    // Te despertaste a las 7:00 y la tarea de fondo lo supo a las 7:10.
    const lista = laDeuda(dia({ sueno: supoA('7:00', '7:10') }));
    expect(lista.map((x) => [x.minutos, x.aviso.despertar])).toEqual([[h('7:12'), { que: 'deuda', ahora: 90, antes: 150 }]]);
    expect(dos(lista[0])[0]).toBe('Tu deuda de sueño bajó');
  });

  it('si se entera después, la de ayer ya sonó: no suenan las dos', () => {
    // Abriste Moss a las 10:00 y la noche dice que te despertaste a las 8:30. La de las 8:15 ya sonó (el teléfono lo dice).
    const abriste = supoA('8:30', '10:00');
    expect(laDeuda(dia({ sueno: abriste, ahora: h('10:00'), deudaPendiente: null }))).toEqual([]);
    // Es la misma de antes de saberlo, a la misma hora: reprogramar no la cambia.
    expect(laDeuda(dia({ sueno: abriste })).map((x) => [x.minutos, x.aviso.despertar])).toEqual([[h('8:15'), { que: 'deuda', ahora: null, antes: 150 }]]);
    // Lo demás de la mañana sigue desde que Moss lo supo, en los mismos lugares.
    expect([aLa(dia({ sueno: abriste, ahora: h('10:00'), deudaPendiente: null }), 'pesarse'), aLa(dia({ sueno: abriste, ahora: h('10:00'), deudaPendiente: null }), 'desayuno')]).toEqual([h('10:22'), h('10:42')]);
  });

  it('si nunca quedó programada (recién prendida, o la primera vez con esta versión), suena al saberlo, mientras sea de mañana', () => {
    // Abriste Moss a las 9:00 y te despertaste a las 8:30: no hubo ninguna a las 8:15, y suena la de hoy a las 9:02.
    expect(laDeuda(dia({ sueno: supoA('8:30', '9:00'), ahora: h('9:00') })).map((x) => [x.minutos, x.aviso.despertar])).toEqual([[h('9:02'), { que: 'deuda', ahora: 90, antes: 150 }]]);
    // Más de dos horas después de despertarte ya no es «al despertarte»: como pesarse, no suena.
    expect(laDeuda(dia({ sueno: supoA('7:00', '9:30'), ahora: h('9:30') }))).toEqual([]);
    // Sin saber todavía la noche, la de ayer a su hora, si no pasó.
    expect(laDeuda(dia({ sueno: conDespertar(null), ahora: h('7:00') })).map((x) => x.minutos)).toEqual([h('8:15')]);
  });

  it('el borde: si Moss lo supo justo a esa hora, ya sonó la de ayer; un minuto antes, va la de siempre', () => {
    expect(laDeuda(dia({ sueno: supoA('7:00', '8:15') })).map((x) => [x.minutos, x.aviso.despertar])).toEqual([[h('8:15'), { que: 'deuda', ahora: null, antes: 150 }]]);
    expect(laDeuda(dia({ sueno: supoA('7:00', '8:14') })).map((x) => [x.minutos, x.aviso.despertar])).toEqual([[h('8:16'), { que: 'deuda', ahora: 90, antes: 150 }]]);
  });

  it('sin la noche de hoy (el anillo todavía no sincronizó) Moss no sabe la de hoy: va la de ayer, aunque sepa que te despertaste', () => {
    expect(laDeuda(dia({ sueno: supoA('7:00', '7:10'), conLaNoche: false })).map((x) => [x.minutos, x.aviso.despertar])).toEqual([[h('8:15'), { que: 'deuda', ahora: null, antes: 150 }]]);
  });

  it('con el despertador de Moss, cuenta desde él: no suena antes de que te despierte, y la noche no se mueve', () => {
    const viernes = diaDeLaSemana(VIERNES);
    // El viernes suena a las 9:00 (duermes un rato más): la de ayer, a las 9:45 y no a las 8:15.
    expect(laDeuda(dia({ sueno: conDespertar(null), despertador: { [viernes]: h('9:00') } })).map((x) => x.minutos)).toEqual([h('9:45')]);
    // Otro día, o sin despertador, tu hora de siempre.
    expect(laDeuda(dia({ sueno: conDespertar(null), despertador: { [((viernes + 1) % 7) as DiaSemana]: h('9:00') } })).map((x) => x.minutos)).toEqual([h('8:15')]);
    expect(aLa(dia({ sueno: conDespertar(null), despertador: { [viernes]: h('9:00') } }), 'dormir')).toBe(aLa(dia({ sueno: conDespertar(null) }), 'dormir'));
  });
});

describe('la deuda, en el teléfono: una sola vez, con lo que de verdad quedó programado (27/11/2026)', () => {
  const supoA = (despertar: string, cuando: string): Sueno => ({ ...conDespertar(h(despertar)), despertarSabido: (d) => (d === VIERNES ? h(cuando) : null) });
  /** Solo lo de fábrica (la deuda y la melatonina): nada más en la mañana que la corra. */
  const deFabricaHoy = (sueno: Sueno, ahora: string, deudaPendiente: DeSigueElDespertar['deudaPendiente'], extra: Partial<DeSigueElDespertar> = {}) =>
    dia({ sueno, ahora: h(ahora), deudaPendiente, ajustes: deFabrica({}), ...extra });
  const laDeuda = (lista: Notificacion[]) => lista.filter((x) => x.aviso.id === 'deuda').map((x) => [x.minutos, x.aviso.despertar?.que === 'deuda' ? x.aviso.despertar.ahora : undefined]);
  // Quedó a las 8:25 (otro aviso la corrió de las 8:15) y todavía no sonó.
  const pendiente = { minutos: h('8:25'), sinLaNoche: true };

  it('la que quedó programada sigue a su hora de verdad, con la de ayer, mientras Moss no sabe la noche', () => {
    expect(laDeuda(deFabricaHoy(conDespertar(null), '7:00', pendiente))).toEqual([[h('8:25'), null]]);
    // Moss supo de fondo que te despertaste (el despertador, a las 7:30), pero sin la noche: sigue igual.
    expect(laDeuda(deFabricaHoy(supoA('7:30', '7:31'), '7:31', pendiente, { conLaNoche: false }))).toEqual([[h('8:25'), null]]);
  });

  it('si Moss se entera de la noche antes de que suene, va la de hoy en su lugar: al saberlo, o en el suyo si la mañana ya empezó', () => {
    // Abres Moss a las 8:00 y llega la noche: la de hoy, dos minutos después de saberlo.
    expect(laDeuda(deFabricaHoy(supoA('7:50', '8:00'), '8:00', pendiente))).toEqual([[h('8:02'), 90]]);
    // Moss supo a las 7:31 que te despertaste, y la noche llega a las 7:45: la de hoy, a las 8:25.
    expect(laDeuda(deFabricaHoy(supoA('7:30', '7:31'), '7:45', pendiente))).toEqual([[h('8:25'), 90]]);
    // Si se entera justo antes de que suene (a las 8:24), no se corre a después: podían sonar la que ya salía y la nueva.
    expect(laDeuda(deFabricaHoy(supoA('7:43', '8:24'), '8:24', pendiente))).toEqual([[h('8:25'), 90]]);
    // La de hoy ya programada queda a su hora, aunque tu hora de siempre cambie con noches nuevas.
    const otraHora: Sueno = { ...supoA('7:50', '8:00'), habitual: () => ({ dormirse: n('23:15'), despertar: n('8:30') }) };
    expect(laDeuda(deFabricaHoy(otraHora, '8:01', { minutos: h('8:02'), sinLaNoche: false }))).toEqual([[h('8:02'), 90]]);
  });

  it('sin ninguna programada hoy, ya sonó (o hoy no tocaba): no suena otra aunque cambie tu hora de siempre, y guarda su lugar', () => {
    // Sonó la de ayer a las 8:15; abres Moss a las 8:20 con la noche: no suena otra.
    const despues = deFabricaHoy(supoA('8:18', '8:20'), '8:20', null, { ajustes: deFabrica({ pesarse: { encendido: true, todos: true } }) });
    expect(laDeuda(despues)).toEqual([]);
    // Pesarte, a los 20 minutos de saberlo, como si la deuda hubiera sonado al saberlo.
    expect(aLa(despues, 'pesarse')).toBe(h('8:42'));
    // Con noches nuevas tu hora de siempre pasó a las 8:00 (la de ayer, 8:45), y Moss lo supo a las 8:20: tampoco.
    const otraHora: Sueno = { ...supoA('8:18', '8:20'), habitual: () => ({ dormirse: n('23:15'), despertar: n('8:00') }) };
    expect(laDeuda(deFabricaHoy(otraHora, '8:20', null))).toEqual([]);
    // Sin saber qué quedó programado, como siempre: con esa hora nueva, la de hoy.
    expect(laDeuda(deFabricaHoy(otraHora, '8:20', undefined))).toEqual([[h('8:22'), 90]]);
  });
});

describe('sin poder leer las noches (Salud, con el iPhone bloqueado)', () => {
  it('lo que sale de ellas no se arma, y la deuda guarda su lugar en la mañana: lo demás va igual que con ellas', () => {
    // De fondo, a las 7:01: Moss sabe que te despertaste a las 7:00 (el despertador), pero no tiene tus noches.
    const despertar = { despertarReal: (d: string) => (d === VIERNES ? h('7:00') : null), despertarSabido: (d: string) => (d === VIERNES ? h('7:01') : null) };
    const sinLeer: Sueno = { habitual: () => null, necesidad: 480, deuda: null, ...despertar, sinLeer: true };
    const todo: Avisos = { ...AJUSTES, descarga: { encendido: true }, gafas: { encendido: true } };
    const pendientes = [{ texto: 'Llamar al dentista', hecho: false }];
    const lista = dia({ sueno: sinLeer, ajustes: todo, pendientes });
    for (const id of ['deuda', 'melatonina', 'revoluciones', 'gafas', 'descarga', 'dormir', 'luces']) expect(ids(lista)).not.toContain(id);
    // Pesarte, la pregunta y lo de hoy, a la misma hora que con las noches: la deuda guarda su lugar de las 7:03.
    const manana = (l: Notificacion[]) => ['pesarse', 'desayuno', 'pendientes'].map((id) => aLa(l, id));
    expect(manana(lista)).toEqual([h('7:23'), h('7:43'), h('8:03')]);
    expect(manana(dia({ sueno: { ...SUENO, ...despertar }, ajustes: todo, pendientes }))).toEqual(manana(lista));
  });
});

describe('sin desayuno, lo del desayuno se reparte', () => {
  it('«Voy directo al almuerzo»: lo del día entre el almuerzo, la merienda y la cena, sin pasarse', () => {
    const lista = dia({ desayuno: 'directo' });
    const kcal = ['almuerzo', 'merienda', 'cena'].map((c) => {
      const x = lista.find((a) => a.aviso.id === `despertar:${c}`);
      return x?.aviso.despertar?.que === 'comida' ? x.aviso.despertar.kcal ?? 0 : 0;
    });
    expect(kcal).toEqual([1050, 450, 900]);
    expect(kcal.reduce((s, x) => s + x, 0)).toBeLessThanOrEqual(META.kcal);
    for (const c of ['almuerzo', 'merienda', 'cena']) expect(ids(lista)).not.toContain(`horario:${c}`);
    // El título dice cuánto le toca; el cuerpo, de dónde sale.
    expect(dos(lista.find((a) => a.aviso.id === 'despertar:almuerzo')))
      .toEqual(['Tu almuerzo: unas 1050 kcal', 'Lo que no comiste en el desayuno va al almuerzo, a la merienda y a la cena.']);
    expect(dos(lista.find((a) => a.aviso.id === 'despertar:almuerzo'), EN))
      .toEqual(['Your lunch: about 1050 kcal', 'What you didn’t eat at breakfast goes to lunch, your afternoon snack and dinner.']);
  });

  it('con un cuidado que apaga el reparto (un trastorno de la alimentación), cada comida a su hora, sin repartir', () => {
    const lista = dia({ desayuno: 'directo', sinReparto: true });
    for (const c of ['almuerzo', 'merienda', 'cena']) {
      expect(ids(lista)).toContain(`horario:${c}`);
      expect(ids(lista)).not.toContain(`despertar:${c}`);
    }
  });

  it('la primera comida que anotas corre las demás, y lo que queda se reparte entre ellas', () => {
    const lista = dia({ desayuno: 'directo', anotadas: new Set(['almuerzo']), eventos: { almuerzo: h('13:30') }, comido: { ...NADA, kcal: 950 }, ahora: h('13:31') });
    expect(aLa(lista, 'despertar:merienda')).toBe(h('17:30'));
    expect(aLa(lista, 'despertar:cena')).toBe(h('21:00'));
    expect(dos(lista.find((a) => a.aviso.id === 'despertar:merienda'))).toEqual(['Tu merienda: unas 480 kcal', 'Lo que no comiste en el desayuno va a la merienda y a la cena.']);
    expect(dos(lista.find((a) => a.aviso.id === 'despertar:cena'))).toEqual(['Tu cena: unas 970 kcal', 'Lo que no comiste en el desayuno va a la cena.']);
  });

  it('con desayuno, aunque sea tarde, las demás se corren con tu despertar y no con el desayuno: hasta hora y media', () => {
    // Te despertaste a las 10, dos horas y media más tarde que siempre: el almuerzo, la merienda y la cena, hora y media.
    const lista = dia({ desayuno: 'si', anotadas: new Set(['desayuno']), eventos: { desayuno: h('10:50') }, ahora: h('10:51') });
    expect([aLa(lista, 'horario:almuerzo'), aLa(lista, 'horario:merienda'), aLa(lista, 'horario:cena')]).toEqual([h('14:30'), h('18:30'), h('22:00')]);
    // Media hora más tarde que siempre, media hora.
    const poco = dia({ sueno: conDespertar(h('8:00')), desayuno: 'si', anotadas: new Set(['desayuno']), eventos: { desayuno: h('8:30') }, ahora: h('8:31') });
    expect([aLa(poco, 'horario:almuerzo'), aLa(poco, 'horario:merienda'), aLa(poco, 'horario:cena')]).toEqual([h('13:30'), h('17:30'), h('21:00')]);
  });

  it('sin contestar, también si la primera que anotas es el almuerzo; con números ocultos, sin kcal', () => {
    const lista = dia({ anotadas: new Set(['almuerzo']), eventos: { almuerzo: h('13:00') }, comido: { ...NADA, kcal: 900 }, sinNumeros: true, ahora: h('13:01') });
    // Sin números, el título es la hora de esa comida.
    expect(dos(lista.find((a) => a.aviso.id === 'despertar:merienda'))).toEqual(['Hora de la merienda', 'Lo que no comiste en el desayuno va a la merienda y a la cena.']);
    // Si desayunaste, cada comida a su hora, como siempre.
    expect(ids(dia({ desayuno: 'si', anotadas: new Set(['desayuno']), eventos: { desayuno: h('10:45') }, ahora: h('10:46') }))).toContain('horario:almuerzo');
  });

  it('la pregunta calla el «falta anotar» del desayuno, que con un despertar tarde sonaba mientras dormías', () => {
    const conFalta = { ...AJUSTES, comidas: ['desayuno' as const, 'cena' as const] };
    expect(ids(dia({ ajustes: conFalta }))).not.toContain('comida:desayuno');
    // Sin horario para el desayuno no hay pregunta. Mientras Moss no sabe que te despertaste, «¿Ya anotaste el desayuno?»
    // queda programado a tu hora de siempre y llega en silencio; sabiéndolo, a la media hora de despertarte, con sonido.
    const sinHorario = { ...conFalta, horario: ['almuerzo', 'cena'] as Comida[] };
    const desayuno = (l: Notificacion[]) => l.filter((x) => x.aviso.id === 'comida:desayuno').map((x) => [x.minutos, !!x.aviso.silencioso]);
    expect(desayuno(dia({ ajustes: sinHorario, sueno: conDespertar(null) }))).toEqual([[h('8:00'), true]]);
    // Te despertaste a las 10: pesarte a las 10:20, y el desayuno, a la media hora, se aparta de él.
    expect(desayuno(dia({ ajustes: sinHorario }))).toEqual([[h('10:40'), false]]);
    expect(desayuno(dia({ ajustes: { ...sinHorario, pesarse: { encendido: false } } }))).toEqual([[h('10:30'), false]]);
    // Con la hora del desayuno: si el de silencio (a las 8) ya llegó contigo despierto, «¿Desayunas hoy?» no pregunta otra vez.
    const sabido = (m: number): Sueno => ({ ...conDespertar(h('7:00')), despertarSabido: (d) => (d === VIERNES ? m : null) });
    expect(ids(dia({ ajustes: conFalta, sueno: sabido(h('8:40')) }))).not.toContain('desayuno');
    expect(ids(dia({ ajustes: conFalta, sueno: sabido(h('7:05')) }))).toContain('desayuno');
    expect(ids(dia({ ajustes: AJUSTES, sueno: sabido(h('8:40')) }))).toContain('desayuno');
    expect(ids(dia({ ajustes: conFalta, sueno: sabido(h('7:05')), desayunoTocado: true }))).not.toContain('desayuno');
  });
});

describe('la noche sale de tu despertar; tu periodo de melatonina se informa (el error A)', () => {
  const sinPeriodo = (despertar: number | null): Sueno => ({ ...conDespertar(despertar), periodo: () => null });

  it('la hora de acostarte es la misma con periodo o sin él, y el periodo va con sus horas', () => {
    const cama = (s: Sueno) => horasDeSueno(VIERNES, s).acostarse;
    expect([h('6:00'), h('7:30'), h('10:00')].map((d) => cama(conDespertar(d)))).toEqual([h('6:00'), h('7:30'), h('10:00')].map((d) => cama(sinPeriodo(d))));
    expect(horasDeSueno(VIERNES, conDespertar(h('10:00'))).periodo).toEqual({ inicio: h('21:30'), desde: h('23:30'), hasta: 24 * 60 + h('0:30') });
  });

  it('despertarte tarde corre la hora de acostarte de esta noche, la mitad de lo que te atrasaste', () => {
    const temprano = horasDeSueno(VIERNES, sinPeriodo(h('7:30')));
    const tarde = horasDeSueno(VIERNES, sinPeriodo(h('10:00')));
    expect([temprano.despertar, temprano.acostarse]).toEqual([h('7:30'), h('23:15')]);
    // Dos horas y media tarde corren lo de siempre 1 h 15: a dormirse a la 0:45 y a la cama a la 0:30.
    expect([tarde.despertar, tarde.acostarse]).toEqual([h('10:00'), 24 * 60 + h('0:30')]);
    // Despertarte temprano no la adelanta más de lo de siempre.
    expect(horasDeSueno(VIERNES, sinPeriodo(h('6:00'))).acostarse).toBe(h('23:15'));
  });

  it('en orden: las luces, bajar el ritmo, tu periodo de melatonina (una hora antes de que empiece) y acostarte', () => {
    // Despierta a las 7:30, a su hora: a la cama a las 23:15.
    const lista = dia({ sueno: conDespertar(h('7:30')) });
    // Una hora antes de que empiece el periodo (23:30) son las 22:30, a 15 minutos de acostarte (22:45): va SEPARACION antes.
    expect(h('23:30') - ANTES_DEL_PERIODO).toBe(h('22:30'));
    expect(aLa(lista, 'melatonina')).toBe(h('22:45') - SEPARACION);
    expect(aLa(lista, 'luces')).toBe(h('23:15') - LUCES);
    // Bajar el ritmo caía 10 minutos antes de la melatonina: va SEPARACION antes.
    expect(h('23:15') - REVOLUCIONES).toBe(h('22:15'));
    expect(aLa(lista, 'revoluciones')).toBe(h('22:25') - SEPARACION);
    expect(aLa(lista, 'dormir')).toBe(h('22:45'));
    const noche = lista.filter((x) => x.minutos >= h('21:00')).map((x) => x.aviso.id);
    expect(noche).toEqual(['luces', 'revoluciones', 'melatonina', 'dormir']);
    // El aviso del periodo y el de acostarte dicen las mismas horas, las de Sueño: el dato en el título y una sugerencia
    // corta en el cuerpo (lo pediste el 27/11/2026).
    expect(dos(lista.find((x) => x.aviso.id === 'melatonina')))
      .toEqual(['Tu periodo de melatonina empieza a las 23:30', 'Evita las pantallas y las comidas pesadas. Empieza tu rutina de sueño.']);
    expect(dos(lista.find((x) => x.aviso.id === 'dormir')))
      .toEqual(['Tu hora de acostarte: 23:15', 'Falta media hora. A esa hora dormirías 7 h 30 min y te despertarías a las 07:30.']);
    // Bajar el ritmo, como Rise (28/11/2026): qué hacer, el tramo hasta acostarte y el porqué.
    expect(dos(lista.find((x) => x.aviso.id === 'revoluciones'))).toEqual(['Llegó el momento de relajarte', expect.stringMatching(/^22:15 – 23:15\nSi usas pantallas/)]);
    expect(dos(lista.find((x) => x.aviso.id === 'luces'))).toEqual(['Buen momento para bajar la luz', 'Te acuestas a las 23:15. Con luz baja y cálida, tu melatonina sube a tiempo.']);
    expect(dos(lista.find((x) => x.aviso.id === 'melatonina'), EN)).toEqual(['Your melatonin window starts at 23:30', 'Avoid screens and heavy meals. Start your sleep routine.']);
    expect(dos(lista.find((x) => x.aviso.id === 'revoluciones'), EN)).toEqual(['Time to wind down', expect.stringMatching(/^22:15 – 23:15\nIf you use screens/)]);
  });

  it('a la una, en singular: «empieza a la 01:10» y «es a la 01:00», no «a las»; las demás horas, «a las»', () => {
    // En la cuenta del día: pasada la medianoche, más de 1440.
    const pasada = (hora: string) => h(hora) + (h(hora) < h('12:00') ? 24 * 60 : 0);
    const aviso = (despertar: DelDespertar): Notificacion => ({ dia: VIERNES, minutos: 0, aviso: { id: 'x', tipo: 'melatonina', minutos: 0, despertar } });
    expect(dos(aviso({ que: 'melatonina', desde: pasada('1:10'), hasta: pasada('2:10') }))[0]).toBe('Tu periodo de melatonina empieza a la 01:10');
    expect(dos(aviso({ que: 'acostarte', cama: pasada('1:00') }))[0]).toBe('Tu hora de acostarte es a la 01:00');
    expect(dos(aviso({ que: 'acostarte', cama: pasada('0:45') }))[0]).toBe('Tu hora de acostarte es a las 00:45');
    expect(dos(aviso({ que: 'acostarte', cama: pasada('2:00') }))[0]).toBe('Tu hora de acostarte es a las 02:00');
    expect(dos(aviso({ que: 'melatonina', desde: pasada('1:10'), hasta: pasada('2:10') }), EN)[0]).toBe('Your melatonin window starts at 01:10');
    expect(dos(aviso({ que: 'acostarte', cama: pasada('1:00') }), EN)[0]).toBe('Your bedtime is at 01:00');
  });

  it('bajar el ritmo, como Rise (28/11): qué hacer en el título y, en el cuerpo, el tramo hasta acostarte y el porqué', () => {
    const pasada = (hora: string) => h(hora) + (h(hora) < h('12:00') ? 24 * 60 : 0);
    const aviso = (despertar: DelDespertar): Notificacion => ({ dia: VIERNES, minutos: 0, aviso: { id: 'x', tipo: 'revoluciones', minutos: 0, despertar } });
    const [titulo, texto] = dos(aviso({ que: 'revoluciones', cama: pasada('0:28'), desde: pasada('0:28') - 60 }));
    expect(titulo).toBe('Llegó el momento de relajarte');
    expect(texto.split('\n')[0]).toBe('23:28 – 00:28');
    expect(dos(aviso({ que: 'revoluciones', cama: pasada('0:28'), desde: pasada('0:28') - 60 }), EN)[0]).toBe('Time to wind down');
  });

  it('sin periodo (menos de tres noches en la semana), el aviso del periodo no suena y lo demás cuenta desde la misma hora', () => {
    const lista = dia({ sueno: sinPeriodo(h('7:30')) });
    expect(ids(lista)).not.toContain('melatonina');
    expect([aLa(lista, 'luces'), aLa(lista, 'revoluciones'), aLa(lista, 'dormir')]).toEqual([h('21:45'), h('22:15'), h('22:45')]);
    expect(dos(lista.find((x) => x.aviso.id === 'dormir'))).toEqual(['Tu hora de acostarte: 23:15', 'Falta media hora. A esa hora dormirías 7 h 30 min y te despertarías a las 07:30.']);
  });

  it('las luces esperan a estar a SEPARACION de la cena', () => {
    // A la cama a las 22:15: las luces, a las 20:45, caían a 15 minutos de la cena (20:30).
    const lista = dia({ sueno: { ...sinPeriodo(h('7:30')), habitual: () => ({ dormirse: n('22:30'), despertar: n('7:30') }) } });
    expect([aLa(lista, 'luces'), aLa(lista, 'dormir')]).toEqual([h('20:30') + SEPARACION, h('21:45')]);
  });

  it('de fábrica y sin periodo, el de la noche suena igual, una hora antes de acostarte y sin nombrar la melatonina', () => {
    const lista = dia({ ajustes: deFabrica({}), sueno: sinPeriodo(h('7:30')) });
    // Sin periodo te acuestas a las 23:15: a las 22:15, lo que dice bajar el ritmo.
    expect(lista.filter((x) => x.minutos >= h('18:00')).map((x) => [x.aviso.id, x.aviso.tipo, x.minutos])).toEqual([['melatonina', 'melatonina', h('23:15') - ANTES_DEL_PERIODO]]);
    expect(dos(lista.find((x) => x.aviso.id === 'melatonina')))
      .toEqual(['Tu hora de acostarte es a las 23:15', 'Evita las pantallas y las comidas pesadas. Empieza tu rutina de sueño.']);
    expect(dos(lista.find((x) => x.aviso.id === 'melatonina'), EN).join(' ')).not.toMatch(/melatonin/i);
    // Con bajar el ritmo prendido ya lo dice ese, a la misma hora: no suena dos veces.
    const conRitmo = dia({ ajustes: deFabrica({ revoluciones: { encendido: true } }), sueno: sinPeriodo(h('7:30')) });
    expect(conRitmo.filter((x) => x.minutos >= h('18:00')).map((x) => x.aviso.id)).toEqual(['revoluciones']);
    // Con «Tu hora de acostarte» prendido tampoco: dice la misma hora, de 15 a 60 minutos antes. Con 60, sonaban los dos a
    // las 21:15; con 30, dos de la misma hora separados media hora.
    for (const antes of [15, 30, 45, 60]) {
      const conAcostarte = dia({ ajustes: deFabrica({ dormir: { encendido: true, antes } }), sueno: sinPeriodo(h('7:30')) });
      expect(conAcostarte.filter((x) => x.minutos >= h('18:00')).map((x) => [x.aviso.id, x.minutos])).toEqual([['dormir', h('23:15') - antes]]);
    }
    // Apagado, o sin hora de acostarte (sin noches), nada.
    expect(ids(dia({ ajustes: deFabrica({ melatonina: { encendido: false } }), sueno: sinPeriodo(h('7:30')) }))).not.toContain('melatonina');
    expect(ids(dia({ ajustes: deFabrica({}), sueno: { ...sinPeriodo(h('7:30')), habitual: () => null } }))).not.toContain('melatonina');
  });

  it('si tu sesión de Ascent terminó a menos de 2 h de acostarte, el de la noche sugiere un rato tranquilo antes', () => {
    expect([entrenasteCercaDeLaCama(h('21:30'), h('23:15')), entrenasteCercaDeLaCama(h('21:15'), h('23:15')), entrenasteCercaDeLaCama(null, h('23:15'))]).toEqual([true, false, false]);
    const texto = (terminaste: number | null, sueno = conDespertar(h('7:30'))) => dos(dia({ sueno, terminaste }).find((x) => x.aviso.id === 'melatonina'));
    // Con periodo: el título sigue diciendo cuándo empieza; el cuerpo, lo de entrenar.
    expect(texto(h('21:40'))).toEqual(['Tu periodo de melatonina empieza a las 23:30', 'Entrenaste hace poco: un rato tranquilo antes de acostarte puede ayudarte a dormirte.']);
    expect(texto(h('20:00'))[1]).toBe('Evita las pantallas y las comidas pesadas. Empieza tu rutina de sueño.');
    // Sin periodo, el de tu hora de acostarte (de fábrica), igual.
    const sinPeriodo: Sueno = { ...conDespertar(h('7:30')), periodo: () => null };
    const deFabricaSinPeriodo = (terminaste: number | null) => dos(dia({ ajustes: deFabrica({}), sueno: sinPeriodo, terminaste }).find((x) => x.aviso.id === 'melatonina'));
    expect(deFabricaSinPeriodo(h('22:00'))).toEqual(['Tu hora de acostarte es a las 23:15', 'Entrenaste hace poco: un rato tranquilo antes de acostarte puede ayudarte a dormirte.']);
    expect(dos(dia({ ajustes: deFabrica({}), sueno: sinPeriodo, terminaste: h('22:00') }).find((x) => x.aviso.id === 'melatonina'), EN)[1]).toBe('You trained recently: some quiet time before bed can help you fall asleep.');
  });

  it('si el aviso del periodo llegaría después de tu hora de acostarte, el de la noche es el de acostarte', () => {
    const tarde: Sueno = { ...conDespertar(h('7:30')), periodo: () => ({ ...PERIODO, inicio: n('22:40'), desde: n('0:40'), hasta: n('1:40') }) };
    const x = dia({ ajustes: deFabrica({}), sueno: tarde }).find((a) => a.aviso.id === 'melatonina');
    expect(x).toMatchObject({ minutos: h('22:15'), aviso: { despertar: { que: 'acostarte', cama: h('23:15') } } });
  });

  it('las gafas y anotar lo que tienes en la cabeza, solo si los prendes', () => {
    expect(ids(dia())).not.toEqual(expect.arrayContaining(['gafas']));
    expect(ids(dia())).not.toContain('descarga');
    const conTodo = dia({ ajustes: { ...AJUSTES, gafas: { encendido: true }, descarga: { encendido: true }, maximoPorDia: 12 }, sueno: conDespertar(h('7:30')) });
    expect(aLa(conTodo, 'descarga')).toBe(h('23:10'));
    expect(aLa(conTodo, 'gafas')).toBeDefined();
    expect(dos(conTodo.find((x) => x.aviso.id === 'descarga'))[0]).toBe('Tareas para mañana');
    expect(dos(conTodo.find((x) => x.aviso.id === 'gafas'))).toEqual(['Es hora de ponerte las gafas', 'Empieza a bloquear la luz azul para que tu cuerpo se prepare para dormir.']);
    expect(dos(conTodo.find((x) => x.aviso.id === 'revoluciones'))).toEqual(['Llegó el momento de relajarte', expect.stringMatching(/^22:15 – 23:15\n/)]);
    // Con las gafas, la noche entra entera: cada uno a SEPARACION del anterior.
    expect(conTodo.filter((x) => x.minutos >= h('21:00')).map((x) => x.aviso.id)).toEqual(['gafas', 'luces', 'revoluciones', 'melatonina', 'dormir', 'descarga']);
  });
});

describe('lo que hay que hacer hoy', () => {
  // Sin elegir el máximo: con anotar prendido, el de fábrica sube solo a 12.
  const ELEGIDO: Avisos = { pesarse: { encendido: true, todos: true }, horario: HORARIO, descarga: { encendido: true }, ...LA_NOCHE };
  const conAnotar: Avisos = deFabrica(ELEGIDO);
  const anotados = (textos: string[], hechos: number[] = []) => textos.map((texto, i) => ({ texto, hecho: hechos.includes(i) }));
  const elAviso = (lista: Notificacion[]) => lista.find((x) => x.aviso.id === 'pendientes');

  it('20 minutos después de «¿Desayunas hoy?», lo que anotaste anoche, uno por línea', () => {
    const lista = dia({ ajustes: conAnotar, pendientes: anotados(['Llamar al dentista', 'Pagar la luz']) });
    expect([aLa(lista, 'desayuno'), aLa(lista, 'pendientes')]).toEqual([h('10:40'), h('11:00')]);
    expect(dos(elAviso(lista))).toEqual(['Lo que hay que hacer hoy', '· Llamar al dentista\n· Pagar la luz']);
    expect(dos(elAviso(lista), EN)[0]).toBe('To do today');
  });

  it('hasta cuatro líneas y cuántos más; lo que ya tachaste no se dice', () => {
    const seis = ['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis'];
    expect(dice(elAviso(dia({ ajustes: conAnotar, pendientes: anotados(seis) })))).toBe('· Uno\n· Dos\n· Tres\n· Cuatro\ny 2 más');
    expect(dice(elAviso(dia({ ajustes: conAnotar, pendientes: anotados(seis, [0]) })))).toBe('· Dos\n· Tres\n· Cuatro\n· Cinco\ny 1 más');
    expect(dice(elAviso(dia({ ajustes: conAnotar, pendientes: anotados(seis, [0, 5]) })))).toBe('· Dos\n· Tres\n· Cuatro\n· Cinco');
    expect(dice(elAviso(dia({ ajustes: conAnotar, pendientes: anotados(seis) })), EN).split('\n')).toHaveLength(PENDIENTES_EN_EL_AVISO + 1);
  });

  it('solo con pendientes sin hacer y con el interruptor prendido, el mismo de anotar a la noche', () => {
    expect(elAviso(dia({ ajustes: conAnotar }))).toBeUndefined();
    expect(elAviso(dia({ ajustes: conAnotar, pendientes: anotados(['Uno'], [0]) }))).toBeUndefined();
    expect(elAviso(dia({ pendientes: anotados(['Uno']) }))).toBeUndefined();
    // Todo tachado: no suena, pero guarda su lugar, como lo demás que ya pasó.
    const op = { dia: VIERNES, ajustes: conAnotar, sueno: conDespertar(h('10:00')), horaDeComida: (c: Comida) => HORA[c], pendientes: anotados(['Uno'], [0]) };
    expect(avisosDelDespertar(op).find((a) => a.id === 'pendientes')).toMatchObject({ sobra: true });
    // El de la noche, con el mismo interruptor.
    expect(ids(dia({ ajustes: conAnotar }))).toContain('descarga');
  });

  it('espera a tu despertar, y sin la pregunta del desayuno va después de lo último de la mañana', () => {
    const pendientes = anotados(['Uno']);
    expect(elAviso(dia({ ajustes: conAnotar, pendientes, sueno: conDespertar(null) }))).toBeUndefined();
    const sinDesayuno = { ...conAnotar, horario: ['almuerzo', 'cena'] as Comida[] };
    expect(aLa(dia({ ajustes: sinDesayuno, pendientes }), 'pendientes')).toBe(h('10:40'));
    // Sin nada más de la mañana, al despertarte.
    expect(aLa(dia({ ajustes: { ...sinDesayuno, deuda: { encendido: false }, pesarse: undefined }, pendientes }), 'pendientes')).toBe(h('10:00'));
    // Si Moss se enteró tarde de tu despertar, igual: es para todo el día.
    const tarde: Sueno = { ...conDespertar(h('8:00')), despertarSabido: (d) => (d === VIERNES ? h('10:30') : null) };
    expect(aLa(dia({ ajustes: conAnotar, pendientes, sueno: tarde }), 'pendientes')).toBe(h('11:32'));
  });

  it('con los dos de lo pendiente son doce, y entran: el máximo de fábrica sube solo con ellos', () => {
    expect(conAnotar.maximoPorDia).toBe(12);
    const lista = dia({ desayuno: 'directo', ajustes: conAnotar, pendientes: anotados(['Uno']) });
    expect(lista).toHaveLength(12);
    // Con diez se quedaban afuera justo el de anotar y bajar el ritmo.
    expect(ids(lista)).toEqual(expect.arrayContaining(['pendientes', 'descarga', 'revoluciones']));
  });

  it('el máximo que elegiste a mano se respeta tal cual', () => {
    const conDiez = deFabrica({ ...ELEGIDO, maximoPorDia: 10 });
    const lista = ids(dia({ desayuno: 'directo', ajustes: conDiez, pendientes: anotados(['Uno']) }));
    expect(lista).toHaveLength(10);
    expect(lista).not.toContain('descarga');
    expect(lista).not.toContain('revoluciones');
  });
});

describe('las reglas de siempre', () => {
  it('lo de fábrica (25/11/2026): la deuda, tu periodo de melatonina una hora antes y las comidas sin anotar; el horario, acostarte, las luces y bajar el ritmo, apagados', () => {
    const f = deFabrica({});
    expect([f.deuda, f.melatonina].every((x) => x?.encendido)).toBe(true);
    // Comer antes de entrenar, prendido desde la parte 3 del vínculo: suena solo con sesión larga y 3 horas sin comer.
    expect(f.antesDeEntrenar).toEqual({ encendido: true });
    expect(deFabrica({ antesDeEntrenar: { encendido: false } }).antesDeEntrenar).toEqual({ encendido: false });
    // La hora de cada comida, acostarte, las luces y bajar el ritmo se prenden en Perfil › Avisos.
    expect(f.horario).toEqual([]);
    expect([f.dormir, f.luces, f.revoluciones]).toEqual([undefined, undefined, undefined]);
    expect([f.descarga, f.gafas, f.cafe, f.entrenarTarde, f.ultimaComida, f.pesarse]).toEqual([undefined, undefined, undefined, undefined, undefined, undefined]);
    // Las comidas avisan si no las anotaste: sin elegir, el desayuno, el almuerzo y la cena; apagadas, ninguna.
    expect(comidasSinAnotar(null)).toEqual(['desayuno', 'almuerzo', 'cena']);
    expect(comidasSinAnotar([])).toEqual([]);
    expect(f.maximoPorDia).toBe(MAXIMO_QUE_SIGUE_EL_DESPERTAR);
    // De la noche, solo tu periodo de melatonina, una hora antes de que empiece (23:30): a las 22:30, sin nada que lo corra.
    const conLoDeFabrica = dia({ ajustes: deFabrica({}) });
    expect(conLoDeFabrica.filter((x) => x.minutos >= h('18:00')).map((x) => [x.aviso.id, x.minutos])).toEqual([['melatonina', h('23:30') - ANTES_DEL_PERIODO]]);
    // Lo que prendiste en Perfil queda.
    expect(deFabrica({ horario: [...HORARIO_DE_FABRICA], ...LA_NOCHE })).toMatchObject({ horario: ['desayuno', 'almuerzo', 'cena'], ...LA_NOCHE });
    // El máximo de fábrica sube solo con lo que se prende aparte: dos por anotar y uno por las gafas, hasta 13.
    const maximo = (a: Avisos) => deFabrica(a).maximoPorDia;
    const si = { encendido: true };
    expect([maximo({ descarga: si }), maximo({ gafas: si }), maximo({ descarga: si, gafas: si }), maximo({ descarga: { encendido: false }, gafas: { encendido: false } })]).toEqual([12, 11, 13, 10]);
    expect(maximoDeFabrica({ descarga: si, gafas: si })).toBe(13);
    // El que elegiste, aunque sea menos, queda.
    expect([maximo({ descarga: si, gafas: si, maximoPorDia: 10 }), maximo({ descarga: si, maximoPorDia: 6 })]).toEqual([10, 6]);
    // Lo que elegiste no se toca.
    expect(deFabrica({ luces: { encendido: false }, maximoPorDia: 4 })).toMatchObject({ luces: { encendido: false }, maximoPorDia: 4 });
    expect([...DE_FABRICA, ...MAS]).toHaveLength(12);
  });

  it('con el café prendido, el máximo de fábrica sube uno: «Se acerca tu hora de acostarte» no se pierde', () => {
    const conCafe = deFabrica({ pesarse: { encendido: true, todos: true }, horario: HORARIO, cafe: { encendido: true }, ...LA_NOCHE });
    expect(conCafe.maximoPorDia).toBe(MAXIMO_QUE_SIGUE_EL_DESPERTAR + 1);
    expect(maximoDeFabrica({ descarga: { encendido: true }, gafas: { encendido: true }, cafe: { encendido: true } })).toBe(14);
    const lista = ids(dia({ desayuno: 'directo', ajustes: conCafe }));
    expect(lista).toHaveLength(11);
    expect(lista).toEqual(expect.arrayContaining(['cafe', 'revoluciones', 'dormir']));
    // Con diez, el café dejaba afuera bajar el ritmo.
    expect(ids(dia({ desayuno: 'directo', ajustes: { ...conCafe, maximoPorDia: 10 } }))).not.toContain('revoluciones');
  });

  it('una comida que en tu día dice «No suelo» no avisa a su hora, aunque esté elegida', () => {
    expect(deFabrica({ horario: [...HORARIO_DE_FABRICA] }, (c) => c === 'desayuno').horario).toEqual(['almuerzo', 'cena']);
    expect(deFabrica({ horario: HORARIO }, (c) => c === 'merienda').horario).toEqual(['desayuno', 'almuerzo', 'cena']);
    // Sin elegir, tampoco avisa si no la anotaste; ni elegida (apagar y volver a prender en Perfil elige las tres).
    expect(comidasSinAnotar(null, (c) => c === 'desayuno')).toEqual(['almuerzo', 'cena']);
    expect(comidasSinAnotar([...HORARIO_DE_FABRICA], (c) => c === 'desayuno')).toEqual(['almuerzo', 'cena']);
    // Lo elegido queda aunque hoy no avise: tocar la merienda guarda también el desayuno, que vuelve si vuelves a desayunar.
    expect(alternarSinAnotar([...HORARIO_DE_FABRICA], 'merienda')).toEqual(['desayuno', 'almuerzo', 'merienda', 'cena']);
    expect(alternarSinAnotar(null, 'merienda')).toEqual(['desayuno', 'almuerzo', 'merienda', 'cena']);
    expect(alternarSinAnotar([...HORARIO_DE_FABRICA], 'almuerzo')).toEqual(['desayuno', 'cena']);
    expect(alternarSinAnotar(['cena'], 'desayuno')).toEqual(['desayuno', 'cena']);
    const sinMerienda = dia({ ajustes: deFabrica({ horario: HORARIO }, (c) => c === 'merienda'), desayuno: 'si', anotadas: new Set(['desayuno']), eventos: { desayuno: h('10:45') }, ahora: h('10:46') });
    expect(ids(sinMerienda)).toContain('horario:almuerzo');
    expect(ids(sinMerienda)).not.toContain('horario:merienda');
  });

  it('el día entero entra en el máximo de fábrica; con 6, quedan primero la cama, la mañana y las comidas', () => {
    expect(dia({ desayuno: 'directo' })).toHaveLength(10);
    const seis = ids(dia({ desayuno: 'directo', ajustes: { ...AJUSTES, maximoPorDia: 6 } }));
    expect(seis).toHaveLength(6);
    expect(seis).toContain('dormir');
    expect(seis).not.toContain('luces');
  });

  it('nada de lo que ya pasó, y nunca dos a menos de SEPARACION', () => {
    const lista = dia({ ahora: h('11:00') });
    expect(lista.every((x) => x.minutos > h('11:00'))).toBe(true);
    const horas = dia().map((x) => x.minutos);
    horas.slice(1).forEach((m, i) => expect(m - horas[i]).toBeGreaterThanOrEqual(SEPARACION));
  });

  it('sin el día que sigue tu despertar, nada de esto', () => {
    expect(avisosDelDespertar({ dia: VIERNES, ajustes: AJUSTES, sueno: SUENO, horaDeComida: (c) => HORA[c] })).toEqual([]);
  });

  it('los textos, sin culpa y en los dos idiomas', () => {
    const todos = (o: Rama): string[] => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : todos(v)));
    for (const texto of todos((ES.recordatorios as Rama).despertar as Rama)) expect(texto).not.toMatch(/deber[ií]as|\bdebes\b|tienes que|\bvos\b|ten[ée]s|a la cama/i);
    for (const texto of todos((EN.recordatorios as Rama).despertar as Rama)) expect(texto).not.toMatch(/\bshould\b|\bmust\b|have to/i);
  });
});

describe('cuándo te despertaste de verdad', () => {
  const senales = (extra: Partial<SenalesDelDespertar>): SenalesDelDespertar =>
    ({ salud: null, anclas: [], aperturas: [], corte: h('4:00'), habitual: h('7:30'), ahora: h('11:00'), ...extra });
  const de = (extra: Partial<SenalesDelDespertar>) => despertarDelDia(senales(extra));

  it('si solo lo dice abrir Moss, nunca después de lo primero que anotaste, que es un tope y no una señal', () => {
    // Anotas el desayuno a las 8 desde el widget y abres Moss a las 9:30: a las 8, no a las 9:30.
    expect(de({ aperturas: [h('9:30')], comidas: [h('13:00'), h('8:00')] })).toBe(h('8:00'));
    // Una señal de verdad (Salud, el despertador, el atajo), lo anotado no la mueve.
    expect(de({ salud: h('10:00'), aperturas: [h('10:05')], comidas: [h('8:00')] })).toBe(h('10:00'));
    expect(de({ anclas: [h('10:00')], comidas: [h('8:00')] })).toBe(h('10:00'));
    // Sin otra señal no se sabe; lo de la madrugada (más de 3 h antes de lo de siempre) no pone tope.
    expect(de({ comidas: [h('8:00')] })).toBeNull();
    expect(de({ aperturas: [h('9:30')], comidas: [h('4:10')] })).toBe(h('9:30'));
  });

  it('si solo lo dice abrir Moss (aunque la comida lo adelante), se sabe; con Salud, el despertador o el atajo, no', () => {
    expect(soloAlAbrir(senales({ aperturas: [h('9:30')] }))).toBe(true);
    expect(soloAlAbrir(senales({ aperturas: [h('9:30')], comidas: [h('8:00')] }))).toBe(true);
    expect(soloAlAbrir(senales({ aperturas: [h('9:30')], salud: h('7:10') }))).toBe(false);
    expect(soloAlAbrir(senales({ anclas: [h('7:00')] }))).toBe(false);
    expect(soloAlAbrir(senales({}))).toBe(false);
  });

  it('lo primero que llegó: la noche de Salud, el despertador, el atajo o abrir Moss de mañana', () => {
    expect(de({})).toBeNull();
    expect(de({ aperturas: [h('8:10')] })).toBe(h('8:10'));
    expect(de({ aperturas: [h('8:10')], salud: h('7:40') })).toBe(h('7:40'));
    expect(de({ aperturas: [h('8:10')], anclas: [h('7:20')], salud: h('7:40') })).toBe(h('7:20'));
  });

  it('abrir Moss de madrugada o pasado el mediodía no es despertarse; nada de antes del corte ni del futuro', () => {
    // Tres horas antes de lo de siempre, a las 4:30, es mirar la hora y seguir durmiendo.
    expect(de({ aperturas: [h('4:20'), h('9:00')] })).toBe(h('9:00'));
    expect(de({ aperturas: [h('13:30')], ahora: h('14:00') })).toBeNull();
    // El despertador sí, aunque sea temprano: lo paraste.
    expect(de({ anclas: [h('3:50'), h('4:30')] })).toBe(h('4:30'));
    expect(de({ salud: h('11:30') })).toBeNull();
  });

  it('sin noches para saber lo de siempre, como si te despertaras a las 7:30: abrir Moss de madrugada tampoco es despertarse', () => {
    expect(de({ aperturas: [h('4:20'), h('6:10')], habitual: null })).toBe(h('6:10'));
    expect(de({ aperturas: [h('0:30')], corte: 0, habitual: null })).toBeNull();
    expect(de({ aperturas: [h('4:10')], habitual: null })).toBeNull();
    expect(de({ salud: h('3:00'), aperturas: [h('8:00')], corte: 0, habitual: null })).toBe(h('8:00'));
    // El despertador sí, desde el corte.
    expect(de({ anclas: [h('4:10')], habitual: null })).toBe(h('4:10'));
  });
});

describe('lo de la mañana, desde que Moss lo sabe', () => {
  const sabido = (cuando: number): Sueno => ({ ...conDespertar(h('8:00')), despertarSabido: (d) => (d === VIERNES ? cuando : null) });

  it('si Moss se enteró después (la noche de Salud llegó más tarde), la mañana empieza dos minutos después de saberlo', () => {
    // Te despiertas siempre a las 7:30: la deuda ya sonó a las 8:15, y lo demás sigue desde las 8:42.
    const lista = dia({ sueno: sabido(h('8:40')) });
    expect(aLa(lista, 'deuda')).toBe(h('8:15'));
    expect(aLa(lista, 'pesarse')).toBe(h('9:02'));
    // Si lo supo antes de tu hora de siempre, la deuda es lo primero, dos minutos después de saberlo.
    const temprano = dia({ sueno: { ...conDespertar(h('6:00')), despertarSabido: (d) => (d === VIERNES ? h('6:40') : null) } });
    expect([aLa(temprano, 'deuda'), aLa(temprano, 'pesarse')]).toEqual([h('6:42'), h('7:02')]);
    // Saberlo no corre la noche: sale de la hora en que te despertaste.
    expect(horasDeSueno(VIERNES, sabido(h('8:40'))).acostarse).toBe(horasDeSueno(VIERNES, conDespertar(h('8:00'))).acostarse);
  });

  it('enterarse al momento no cambia nada; más de dos horas tarde, pesarse ya no suena (la deuda sonó con la de ayer), pero sí la pregunta', () => {
    expect(aLa(dia({ sueno: sabido(h('7:00')) }), 'pesarse')).toBe(h('8:20'));
    const tarde = dia({ sueno: sabido(h('10:30')) });
    expect(aLa(tarde, 'deuda')).toBe(h('8:15'));
    expect(ids(tarde)).not.toContain('pesarse');
    // Después de sus lugares, que guardan aunque no suenen.
    expect(aLa(tarde, 'desayuno')).toBe(h('11:12'));
  });

  it('«¿Desayunas hoy?» no suena pasada la hora del almuerzo, aunque Moss se entere tarde', () => {
    // Te despertaste a las 7 y Moss se enteró a las 16: ni la pregunta ni la hora del desayuno.
    const lista = dia({ sueno: sabido(h('16:00')), ahora: h('16:00') });
    expect(ids(lista)).not.toContain('desayuno');
    expect(ids(lista)).not.toContain('horario:desayuno');
    // Si se enteró antes del almuerzo, sí pregunta.
    expect(aLa(dia({ sueno: sabido(h('11:30')), ahora: h('11:30') }), 'desayuno')).toBeLessThan(h('13:00'));
  });

  it('si después llega un despertar más temprano (la noche del anillo), lo que ya sonó sigue contando y la pregunta no se pierde', () => {
    // Abriste Moss a las 9:30: la deuda ya había sonado a las 8:15, y guarda su lugar: pesarse a las 9:52 y la pregunta a
    // las 10:12. Con ocho como máximo, las luces y bajar el ritmo no entran.
    const abriste = (despertar: string): Sueno => ({ ...conDespertar(h(despertar)), despertarSabido: (d) => (d === VIERNES ? h('9:30') : null) });
    const ocho = { ...AJUSTES, maximoPorDia: 8 };
    const antes = dia({ ajustes: ocho, sueno: abriste('9:30'), ahora: h('9:31'), deudaPendiente: null });
    expect([aLa(antes, 'deuda'), aLa(antes, 'pesarse'), aLa(antes, 'desayuno')]).toEqual([undefined, h('9:52'), h('10:12')]);
    expect(ids(antes)).not.toContain('luces');
    // A las 10 llega la noche del anillo: te despertaste a las 5:30. La pregunta sigue a las 10:12, y lo que ya sonó
    // sigue ocupando su lugar en el máximo.
    const despues = dia({ ajustes: ocho, sueno: abriste('5:30'), ahora: h('10:00'), deudaPendiente: null });
    expect(aLa(despues, 'desayuno')).toBe(h('10:12'));
    expect(ids(despues)).not.toContain('luces');
    expect(ids(despues)).not.toContain('revoluciones');
    // Sin la deuda, pesarse cuenta desde que Moss lo supo: el despertar más temprano tampoco lo adelanta.
    const sinDeuda = { ...AJUSTES, deuda: { encendido: false } };
    expect([aLa(dia({ ajustes: sinDeuda, sueno: abriste('9:30'), ahora: h('9:31') }), 'pesarse'), aLa(dia({ ajustes: sinDeuda, sueno: abriste('9:30'), ahora: h('9:31') }), 'desayuno')]).toEqual([h('9:40'), h('10:00')]);
    expect(aLa(dia({ ajustes: sinDeuda, sueno: abriste('8:30'), ahora: h('9:55') }), 'desayuno')).toBe(h('10:00'));
  });

  it('lo de un hábito «al despertarte» tampoco suena antes de saberlo', () => {
    const lista = dia({ sueno: sabido(h('8:40')), ajustes: { ...AJUSTES, habitos: [{ habito: 'meditar', cuando: { tipo: 'despertar', despues: 15 }, dias: [] }] }, habitos: [MEDITAR] });
    expect(aLa(lista, 'habito:meditar:0')).toBeGreaterThanOrEqual(h('8:42'));
  });
});
