import { describe, expect, it } from '@jest/globals';

import { ATRASO_MAXIMO, avisosDelDia } from './avisos';
import { apagaLoQueFalta, metaDeAgua, reglasDe } from './cuidados';
import { AGUA_META_ML, bajoAlFinal, CALORIAS_BAJAS, ESPERA_DE_LA_TARDE, horaDeLaTarde, loQueFaltaHoy, PARTE_PARA_EL_SNACK, PROTEINA_BAJA, SNACK_KCAL, snackDeLaTarde, type DeHoy } from './loQueFalta';
import { sumarDias } from './fechas';
import type { Comida } from './comidas';
import type { Habito } from './habitos';

const h = (texto: string) => {
  const [hora, minuto] = texto.split(':').map(Number);
  return hora * 60 + minuto;
};
const META = { kcal: 2200, proteina: 150, carbohidratos: 250, grasas: 70 };
const macros = (kcal: number, proteina: number) => ({ kcal, proteina, carbohidratos: 0, grasas: 0 });
// Un día par, contando desde el 5 de enero de 2026, y su siguiente, impar.
const PAR = '2026-10-22';
const IMPAR = sumarDias(PAR, 1);
const base = (extra: Partial<DeHoy> = {}): DeHoy => ({
  dia: PAR, ahora: h('12:00'), meta: META, comido: macros(900, 50), anotadas: { desayuno: h('8:00'), almuerzo: h('12:00') },
  horaDeCena: h('21:00'), acostarse: h('23:30'), comidasHabituales: 3, ...extra,
});
const deNoche = (extra: Partial<DeHoy> = {}) => base({
  ahora: h('21:30'), comido: macros(1700, 110), comidoALaTarde: macros(1100, 90), anotadas: { desayuno: h('8:00'), almuerzo: h('12:00'), cena: h('21:10') }, ...extra,
});

describe('a la tarde', () => {
  it('si va a faltar mucha proteína aun con la cena, dos horas antes de cenar, con todo lo que falta', () => {
    const [uno, ...resto] = loQueFaltaHoy(base());
    expect(resto).toEqual([]);
    expect(uno.minutos).toBe(h('19:00'));
    expect(uno.falta).toMatchObject({ que: 'proteina', cuanto: 100 });
    expect(uno.falta.ideas.length).toBeGreaterThan(0);
  });

  it('si la cena alcanza, no hay nada que avisar', () => {
    expect(loQueFaltaHoy(base({ comido: macros(1200, 90) }))).toEqual([]);
  });

  it('nunca antes de las 16:30, aunque se cene temprano', () => {
    expect(loQueFaltaHoy(base({ horaDeCena: h('18:00') }))[0].minutos).toBe(h('16:30'));
  });

  it('con merienda, una comida más que todavía puede dar lo suyo', () => {
    expect(loQueFaltaHoy(base({ comidasHabituales: 4, comido: macros(900, 60) }))).toEqual([]);
  });

  it('lo planificado cuenta: si la cena planeada lo resuelve, nada', () => {
    expect(loQueFaltaHoy(base({ comido: macros(1600, 130), planeadas: new Set(['cena']) }))).toEqual([]);
  });

  it('sin lugar en las calorías, no pide comer más', () => {
    expect(loQueFaltaHoy(base({ comido: macros(2150, 50) }))).toEqual([]);
  });

  it('la hora de la tarde es la misma para todos: dos horas antes de la cena, no antes de las 16:30', () => {
    expect([horaDeLaTarde(h('21:00')), horaDeLaTarde(h('20:30')), horaDeLaTarde(h('18:00'))]).toEqual([h('19:00'), h('18:30'), h('16:30')]);
  });

  it('pasada su hora sigue un rato, porque otro aviso pudo correrlo: lo que ya sonó lo saca avisosDelDia', () => {
    expect(ESPERA_DE_LA_TARDE).toBe(ATRASO_MAXIMO);
    expect(loQueFaltaHoy(base({ ahora: h('19:05') }))[0].minutos).toBe(h('19:00'));
    expect(loQueFaltaHoy(base({ ahora: h('19:00') + ESPERA_DE_LA_TARDE }))).toEqual([]);
    // Cena a las 20, así que a las 18; los pasos avisan a las 18 y lo que falta espera a las 18:20.
    const pasos: Habito = { id: 'pasos', nombre: 'Pasos', icono: 'star', dias: [0, 1, 2, 3, 4, 5, 6], fuente: { tipo: 'manual' }, orden: 0, desde: '2026-01-01' };
    const suena = (ahora: string) => avisosDelDia({
      dia: PAR, ahora: h(ahora), ajustes: { habitos: [{ habito: 'pasos', cuando: { tipo: 'hora', minutos: h('18:00') }, dias: [] }] }, habitos: [pasos], sueno: null,
      horaDeComida: () => h('20:00'), faltas: loQueFaltaHoy(base({ ahora: h(ahora), horaDeCena: h('20:00') })),
    }).map((n) => [n.minutos, n.aviso.id]);
    expect(suena('17:00')).toEqual([[h('18:00'), 'habito:pasos:0'], [h('18:20'), 'falta:proteina']]);
    // A las 18:05 se reprograma: todavía no sonó, y sigue a las 18:20.
    expect(suena('18:05')).toEqual([[h('18:20'), 'falta:proteina']]);
    expect(suena('18:25')).toEqual([]);
  });
});

describe('a la noche', () => {
  it('después de anotar la cena, con lo que falta', () => {
    const lista = loQueFaltaHoy(deNoche());
    expect(lista).toHaveLength(1);
    expect(lista[0].minutos).toBe(h('22:15'));
    expect(lista[0].falta).toMatchObject({ que: 'proteina', cuanto: 40 });
  });

  it('sin la cena anotada, no se sabe: nada', () => {
    expect(loQueFaltaHoy(deNoche({ anotadas: { desayuno: h('8:00') } }))).toEqual([]);
  });

  it('nunca a menos de media hora de ir a la cama', () => {
    expect(loQueFaltaHoy(deNoche({ acostarse: h('22:30') }))).toEqual([]);
    // Sin hora de la cama, hasta las 23:30.
    expect(loQueFaltaHoy(deNoche({ acostarse: null }))).toHaveLength(1);
    expect(loQueFaltaHoy(deNoche({ acostarse: null, horaDeCena: h('23:00') }))).toEqual([]);
  });

  it('un rato después de anotar, si cenó tarde', () => {
    expect(loQueFaltaHoy(deNoche({ anotadas: { cena: h('21:50') } }))[0].minutos).toBe(h('22:35'));
  });

  it('no repite lo que ya dijo a la tarde; si están bajas las calorías, dice eso', () => {
    // A las 19 ya faltaba proteína aun con la cena, así que a esa hora avisó.
    const dijo = { comidoALaTarde: macros(500, 40) };
    expect(loQueFaltaHoy(deNoche({ ...dijo, comido: macros(1900, 110) }))).toEqual([]);
    const lista = loQueFaltaHoy(deNoche({ ...dijo, comido: macros(1500, 100) }));
    expect(lista).toHaveLength(1);
    expect(lista[0].falta).toMatchObject({ que: 'calorias', cuanto: 700 });
  });

  it('a menos de 2 horas de la cama (3 con reflujo), las calorías no proponen una comida grande: una sola idea liviana, que acerca', () => {
    const MILANESA = { nombre: 'Milanesa con puré', proteina: 40, kcal: 650 };
    // Cenó a las 21:10 y se acuesta a las 23:30: suena a las 22:15, a hora y cuarto de la cama.
    const bajas = { comidoALaTarde: macros(500, 40), comido: macros(1500, 100), propios: [MILANESA] };
    for (let i = 0; i < 7; i++) {
      const f = loQueFaltaHoy(deNoche({ ...bajas, dia: sumarDias(PAR, i) }))[0].falta;
      expect(f).toMatchObject({ que: 'calorias', cuanto: 700, alcanza: false });
      expect(f.ideas).toHaveLength(1);
      expect(JSON.stringify(f.ideas)).not.toMatch(/pasta|arrozConHuevo|sandwich|avena|panConHuevo|Milanesa/);
    }
    // Sin hora de la cama, la de siempre: la medianoche.
    expect(loQueFaltaHoy(deNoche({ ...bajas, acostarse: null }))[0].falta.ideas).toHaveLength(1);
    // Con la cena temprano, más de 2 horas antes de la cama, como siempre: la milanesa lo resuelve.
    const temprano = loQueFaltaHoy(deNoche({ ...bajas, horaDeCena: h('18:30'), anotadas: { desayuno: h('8:00'), almuerzo: h('12:00'), cena: h('18:30') } }));
    expect(temprano[0]).toMatchObject({ minutos: h('19:45'), falta: { que: 'calorias', ideas: [{ nombre: 'Milanesa con puré' }], alcanza: true } });
    // A dos horas y media de la cama todavía cabe una comida; con reflujo, ya no: una sola idea liviana.
    const aLas = { horaDeCena: h('19:45'), anotadas: { desayuno: h('8:00'), almuerzo: h('12:00'), cena: h('19:45') } };
    expect(loQueFaltaHoy(deNoche({ ...bajas, ...aLas }))[0]).toMatchObject({ minutos: h('21:00'), falta: { ideas: [{ nombre: 'Milanesa con puré' }] } });
    const conReflujo = loQueFaltaHoy(deNoche({ ...bajas, ...aLas, reflujo: true }))[0].falta;
    expect(conReflujo.ideas).toHaveLength(1);
    expect(JSON.stringify(conReflujo.ideas)).not.toMatch(/Milanesa/);
  });

  it('como mucho dos por día, y cada uno de algo distinto', () => {
    const lista = loQueFaltaHoy(base({ anotadas: { desayuno: h('8:00'), cena: h('15:00') }, comido: macros(900, 50), agua: null }));
    expect(lista.length).toBeLessThanOrEqual(2);
    expect(new Set(lista.map((x) => x.falta.que)).size).toBe(lista.length);
    expect(lista.map((x) => x.falta.que)).toEqual(['proteina', 'calorias']);
  });
});

describe('sin molestar', () => {
  it('sin nada anotado hoy, nada: no reta a quien no anota', () => {
    expect(loQueFaltaHoy(base({ anotadas: {}, comido: macros(0, 0) }))).toEqual([]);
  });

  it('con «sin déficit», nunca', () => {
    expect(loQueFaltaHoy(base({ sinDeficit: true }))).toEqual([]);
    expect(loQueFaltaHoy(deNoche({ sinDeficit: true }))).toEqual([]);
  });

  it('si ayer quedó igual de bajo, día por medio', () => {
    expect(loQueFaltaHoy(base({ bajoAyer: ['proteina'] }))).toHaveLength(1);
    expect(loQueFaltaHoy(base({ dia: IMPAR, bajoAyer: ['proteina'] }))).toEqual([]);
    expect(loQueFaltaHoy(base({ dia: IMPAR, bajoAyer: ['calorias'] }))).toHaveLength(1);
  });

  it('lo que falta se redondea: 5 g, 50 kcal', () => {
    expect(loQueFaltaHoy(deNoche({ comido: macros(1700, 113) }))[0].falta.cuanto).toBe(35);
    expect(loQueFaltaHoy(deNoche({ comidoALaTarde: macros(500, 40), comido: macros(1490, 100) }))[0].falta.cuanto).toBe(700);
  });

  it('sin números, lo marca para que el texto no los diga', () => {
    expect(loQueFaltaHoy(base({ sinNumeros: true }))[0].falta.sinNumeros).toBe(true);
  });
});

describe('las ideas', () => {
  const POLLO = { nombre: 'Pechuga de pollo', proteina: 45, kcal: 240 };
  const YOGUR = { nombre: 'Yogur griego', proteina: 15, kcal: 130 };
  const ALFAJOR = { nombre: 'Alfajor', proteina: 3, kcal: 200, azucares: 25 };
  const CERVEZA = { nombre: 'Cerveza', proteina: 1, kcal: 150, alcohol: 15 };

  it('primero lo que comes, con una sola si alcanza', () => {
    expect(loQueFaltaHoy(deNoche({ propios: [POLLO] }))[0].falta).toMatchObject({ ideas: [{ nombre: 'Pechuga de pollo' }], alcanza: true });
  });

  it('si no alcanza, otra que complete, y entonces lo resuelven', () => {
    const f = loQueFaltaHoy(deNoche({ propios: [YOGUR, { nombre: 'Atún al natural', proteina: 25, kcal: 120 }] }))[0].falta;
    expect(f.ideas).toHaveLength(2);
    expect(f.alcanza).toBe(true);
  });

  it('nada de lo dulce o con alcohol: con esos, la lista', () => {
    const f = loQueFaltaHoy(deNoche({ propios: [ALFAJOR, CERVEZA] }))[0].falta;
    expect(f.ideas.every((i) => 'id' in i)).toBe(true);
  });

  it('cada día, otra', () => {
    const ideas = new Set(Array.from({ length: 6 }, (_, i) => JSON.stringify(loQueFaltaHoy(deNoche({ dia: sumarDias(PAR, i) }))[0]?.falta.ideas)));
    expect(ideas.size).toBeGreaterThan(2);
    const formas = new Set(Array.from({ length: 6 }, (_, i) => loQueFaltaHoy(deNoche({ dia: sumarDias(PAR, i) }))[0]?.falta.forma));
    expect(formas.size).toBeGreaterThan(2);
  });

  it('la lista respeta tu dieta y tus alergias', () => {
    for (let i = 0; i < 8; i++) {
      const dia = sumarDias(PAR, i);
      const vegana = JSON.stringify(loQueFaltaHoy(deNoche({ dia, dieta: 'vegana' }))[0]?.falta.ideas);
      expect(vegana).not.toMatch(/pollo|atun|huevos|leche|yogur/i);
      const carnivora = JSON.stringify(loQueFaltaHoy(deNoche({ dia, dieta: 'carnivora' }))[0]?.falta.ideas);
      expect(carnivora).not.toMatch(/lentejas|tofu/i);
      const sinHuevo = JSON.stringify(loQueFaltaHoy(deNoche({ dia, alergias: ['huevo', 'pescado'] }))[0]?.falta.ideas);
      expect(sinHuevo).not.toMatch(/huevos|atun/i);
    }
  });

  it('a quien es carnívoro, nada vegetal: para las calorías, solo lo que come', () => {
    const bajas = { comidoALaTarde: macros(500, 40), comido: macros(1500, 100), dieta: 'carnivora' as const };
    expect(loQueFaltaHoy(deNoche(bajas))).toEqual([]);
    const SALAME = { nombre: 'Salame', proteina: 10, kcal: 200 };
    expect(loQueFaltaHoy(deNoche({ ...bajas, propios: [SALAME] }))[0].falta).toMatchObject({ que: 'calorias', ideas: [{ nombre: 'Salame' }] });
  });

  it('lo propuesto tiene que entrar en las calorías que quedan', () => {
    const f = loQueFaltaHoy(deNoche({ propios: [POLLO, YOGUR], comido: macros(2050, 110) }))[0].falta;
    expect(f.ideas).toEqual([{ nombre: 'Yogur griego' }]);
    expect(f.alcanza).toBe(false);
  });
});

describe('el agua', () => {
  it('solo para quien la anota, a la tarde y si no hay proteína que avisar', () => {
    const conProteina = base({ comido: macros(1200, 90), agua: { ml: 500 } });
    expect(loQueFaltaHoy(conProteina)[0].falta).toMatchObject({ que: 'agua', cuanto: 6, ideas: [] });
    expect(loQueFaltaHoy(base({ comido: macros(1200, 90), agua: null }))).toEqual([]);
    expect(loQueFaltaHoy(base({ comido: macros(1200, 90), agua: { ml: AGUA_META_ML * 0.5 } }))).toEqual([]);
    expect(loQueFaltaHoy(base({ agua: { ml: 500 } }))[0].falta.que).toBe('proteina');
  });
});

describe('con cuidados de salud marcados, cada cosa según lo que apagan', () => {
  it('con cálculos: la proteína no se pide, y el agua va con su meta de 2,5 L', () => {
    const r = reglasDe(['calculos'], {}, { sexo: 'f', edad: 30, alturaCm: 165, pesoKg: 62, actividad: 'algo' }, PAR);
    const conCuidados = { apagado: (['proteina', 'calorias', 'agua'] as const).filter((q) => apagaLoQueFalta(q, r)), metaDeAgua: metaDeAgua(r, AGUA_META_ML) };
    expect(conCuidados).toEqual({ apagado: ['proteina'], metaDeAgua: 2500 });
    // Faltan 100 g de proteína, pero no se dice; con 900 ml, debajo del 40 % de 2,5 L: siete vasos (con 2 L, no avisaba).
    expect(loQueFaltaHoy(base({ agua: { ml: 900 } })).map((f) => f.falta.que)).toEqual(['proteina']);
    expect(loQueFaltaHoy(base({ ...conCuidados, agua: { ml: 900 } })).map((f) => [f.falta.que, f.falta.cuanto])).toEqual([['agua', 7]]);
    // A la noche tampoco la proteína: quedan las calorías.
    expect(loQueFaltaHoy(deNoche({ ...conCuidados, comido: macros(1500, 100), comidoALaTarde: macros(1100, 90) })).map((f) => f.falta.que)).toEqual(['calorias']);
  });

  it('con el riñón, nada: ni comer más ni tomar más agua; con un trastorno de la alimentación, solo el agua', () => {
    const persona = { sexo: 'f' as const, edad: 30, alturaCm: 165, pesoKg: 62, actividad: 'algo' as const };
    const de = (r: ReturnType<typeof reglasDe>) => ({ apagado: (['proteina', 'calorias', 'agua'] as const).filter((q) => apagaLoQueFalta(q, r)), metaDeAgua: metaDeAgua(r, AGUA_META_ML) });
    const renal = de(reglasDe(['renal'], {}, persona, PAR));
    expect(renal).toEqual({ apagado: ['proteina', 'calorias', 'agua'], metaDeAgua: null });
    expect(loQueFaltaHoy(base({ ...renal, agua: { ml: 250 } }))).toEqual([]);
    expect(loQueFaltaHoy(deNoche({ ...renal, comido: macros(1200, 60), agua: { ml: 250 } }))).toEqual([]);
    const tca = de(reglasDe(['tca'], {}, persona, PAR));
    expect(loQueFaltaHoy(base({ ...tca, agua: { ml: 250 } })).map((f) => f.falta.que)).toEqual(['agua']);
    // Sin meta de agua no hay vasos que contar, aunque no esté apagada.
    expect(loQueFaltaHoy(base({ comido: macros(1200, 90), metaDeAgua: null, agua: { ml: 250 } }))).toEqual([]);
  });
});

describe('cómo quedó un día', () => {
  it('muy bajo en lo que falta, y sin anotar nada, nada', () => {
    expect(bajoAlFinal(META, macros(META.kcal - CALORIAS_BAJAS - 50, META.proteina - PROTEINA_BAJA))).toEqual(['proteina', 'calorias']);
    expect(bajoAlFinal(META, macros(META.kcal, META.proteina))).toEqual([]);
    expect(bajoAlFinal(META, macros(0, 0))).toEqual([]);
  });
});

describe('el snack de la tarde', () => {
  const tarde = (extra: Partial<DeHoy & { antes: Comida[] }> = {}) => snackDeLaTarde({ ...base(), antes: ['desayuno', 'almuerzo'], ...extra });

  it('a la hora de lo de la tarde, si falta más de la mitad del día: un snack, no otra comida', () => {
    // 900 de 2200: faltan 1300, más de la mitad.
    const snack = tarde();
    expect(snack?.minutos).toBe(h('19:00'));
    expect(snack?.falta).toMatchObject({ que: 'calorias', snack: true, cuanto: SNACK_KCAL });
    expect(snack?.falta.ideas).toHaveLength(1);
    expect(PARTE_PARA_EL_SNACK).toBe(0.5);
  });

  it('si la cena alcanza (lo planificado cuenta), nada', () => {
    expect(tarde({ comido: macros(1150, 50) })).toBeNull();
    expect(tarde({ comido: macros(1300, 80), planeadas: new Set(['cena']) })).toBeNull();
  });

  it('solo con las comidas de antes anotadas: lo que no se anotó no quiere decir que no comiste', () => {
    expect(tarde({ anotadas: { almuerzo: h('12:00') } })).toBeNull();
    // Sin desayuno de costumbre, alcanza con el almuerzo.
    expect(tarde({ anotadas: { almuerzo: h('12:00') }, antes: ['almuerzo'] })).not.toBeNull();
    expect(tarde({ antes: [] })).toBeNull();
  });

  it('con un snack o la cena ya anotados, nada', () => {
    expect(tarde({ anotadas: { desayuno: h('8:00'), almuerzo: h('12:00'), snack: h('14:50') } })).toBeNull();
    expect(tarde({ anotadas: { desayuno: h('8:00'), almuerzo: h('12:00'), cena: h('18:30') } })).toBeNull();
  });

  it('nunca con «sin déficit» ni con las calorías apagadas por un cuidado, ni pasada su hora', () => {
    expect(tarde({ sinDeficit: true })).toBeNull();
    expect(tarde({ apagado: ['calorias'] })).toBeNull();
    expect(tarde({ ahora: h('19:00') + ESPERA_DE_LA_TARDE })).toBeNull();
  });

  it('el día del snack, la proteína de la tarde no va aparte, y a la noche se dice la proteína y no otra vez las calorías', () => {
    const antes = ['desayuno', 'almuerzo'] as const;
    const ques = (l: ReturnType<typeof loQueFaltaHoy>) => l.map((x) => [x.minutos, x.falta.que]);
    // A las 12, con 900 kcal y 50 g: sin el snack (las comidas no avisan), la proteína a las 19; con él, nada aparte.
    expect(ques(loQueFaltaHoy(base()))).toEqual([[h('19:00'), 'proteina']]);
    expect(ques(loQueFaltaHoy({ ...base(), antes }))).toEqual([]);
    // A las 21:30, con la cena anotada: lo que se sabía a las 19 (900 kcal) daba para el snack, así que va la proteína.
    const noche = deNoche({ comidoALaTarde: macros(900, 50) });
    expect(ques(loQueFaltaHoy(noche))).toEqual([[h('22:15'), 'calorias']]);
    expect(ques(loQueFaltaHoy({ ...noche, antes }))).toEqual([[h('22:15'), 'proteina']]);
  });

  it('va aparte del máximo, como lo que falta, y no choca con lo de la noche', () => {
    const snack = tarde()!;
    const lista = avisosDelDia({
      dia: PAR, ajustes: { maximoPorDia: 0 }, habitos: [], sueno: null, horaDeComida: () => h('12:00'), ahora: h('12:00'),
      faltas: [snack, { minutos: h('22:00'), falta: { que: 'calorias', cuanto: 300, ideas: [], alcanza: false, forma: 0 } }],
    });
    expect(lista.map((x) => x.aviso.id)).toEqual(['falta:snack', 'falta:calorias']);
  });
});
