// Lo puro de la hoja de registro: el día cuando no es hoy, lo que ya está y cambiar lo guardado. En español (es-UY).

import { describe, expect, it, jest } from '@jest/globals';

import type { AlimentoPropio, Item, Receta, Registro } from '@/dominio/registros';
import { agregarADe, cambioLaEdicion, conLoEditado, edicionDe, etiquetaDelDia, porcionDePropio, rangoDeLaSemana, sinLoAnotado, sinLoQueYaEsta, sufijoDelDia, tuComidaDe, type Guardada } from './hoja';

let mockIdioma = 'es-UY';
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: mockIdioma, regionCode: 'UY' }] }));

// El 9/11/2026 es lunes.
const HOY = '2026-11-09';

describe('el día de la hoja', () => {
  it('hoy no dice nada', () => {
    expect(etiquetaDelDia(HOY, HOY)).toBeNull();
    expect(sufijoDelDia(HOY, HOY)).toBe('');
    expect(tuComidaDe('cena', HOY, HOY)).toBe('Tu cena');
    expect(agregarADe('cena', HOY, HOY)).toBe('Agregar a la cena');
  });

  it('ayer y mañana, con su nombre', () => {
    expect(etiquetaDelDia('2026-11-08', HOY)).toBe('Ayer');
    expect(etiquetaDelDia('2026-11-10', HOY)).toBe('Mañana');
    expect(tuComidaDe('cena', '2026-11-08', HOY)).toBe('Tu cena · ayer');
    expect(agregarADe('cena', '2026-11-08', HOY)).toBe('Agregar a la cena de ayer');
    expect(agregarADe('almuerzo', '2026-11-10', HOY)).toBe('Agregar al almuerzo de mañana');
  });

  it('otro día, con el día de la semana y el número', () => {
    expect(etiquetaDelDia('2026-11-06', HOY)).toBe('Vie 6');
    expect(sufijoDelDia('2026-11-06', HOY)).toBe(' · viernes 6');
    expect(agregarADe('merienda', '2026-11-06', HOY)).toBe('Agregar a la merienda del viernes 6');
  });
});

describe('las fechas de una semana en Comida', () => {
  it('en un mes, el mes una vez; entre dos, cada día con el suyo', () => {
    expect(rangoDeLaSemana(HOY)).toBe('9 – 15 nov');
    expect(rangoDeLaSemana('2026-10-26')).toBe('26 oct – 1 nov');
    expect(rangoDeLaSemana('2026-12-28')).toBe('28 dic – 3 ene');
  });

  it('en inglés, también', () => {
    // El idioma se lee una vez: con los módulos de nuevo, y de vuelta al español al terminar.
    mockIdioma = 'en-US';
    try {
      jest.isolateModules(() => {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const enIngles = (require('./hoja') as typeof import('./hoja')).rangoDeLaSemana;
        expect(enIngles(HOY)).toBe('Nov 9 – 15');
        expect(enIngles('2026-10-26')).toBe('Oct 26 – Nov 1');
      });
    } finally {
      mockIdioma = 'es-UY';
    }
  });
});

const item = (nombre: string, kcal: number): Item => ({ fuente: 'base', ref: nombre, nombre, cantidad: { gramos: 100 }, valores: { kcal, proteina: 1, carbohidratos: 2, grasas: 3 } });

const receta: Receta = {
  id: 'r1', tipo: 'receta', nombre: 'Arroz con pollo', items: [item('Arroz', 774), item('Pollo', 792)], porciones: 4, pesoFinal: 1200, actualizado: '2026-11-01T12:00:00.000Z',
};

const barrita: AlimentoPropio = {
  id: 'a1', nombre: 'Barrita de avena', marca: 'Casera', codigo: '7790001', origen: 'etiqueta', actualizado: '2026-11-01T12:00:00.000Z',
  por100g: { kcal: 400, proteina: 8, carbohidratos: 60, grasas: 15, fibra: 5, sodio: 120 }, porciones: [{ nombre: '1 barrita', gramos: 30 }],
};

describe('cambiar lo guardado', () => {
  it('abre con lo que tiene; un alimento tuyo, por porción', () => {
    expect(edicionDe({ tipo: 'receta', x: receta })).toMatchObject({ nombre: 'Arroz con pollo', porciones: '4', pesoFinal: '1200' });
    expect(edicionDe({ tipo: 'propio', x: barrita })).toMatchObject({ marca: 'Casera', porcion: '30', kcal: '120', proteina: '2,4', carbohidratos: '18', grasas: '4,5' });
  });

  it('sin cambios no hay nada que descartar; sacar algo o escribir, sí', () => {
    const g: Guardada = { tipo: 'receta', x: receta };
    const e = edicionDe(g);
    expect(cambioLaEdicion(g, e)).toBe(false);
    expect(cambioLaEdicion(g, { ...e, items: e.items.slice(1) })).toBe(true);
    expect(cambioLaEdicion(g, { ...e, nombre: 'Arroz con pollo y arvejas' })).toBe(true);
  });

  it('guardar sin tocar los números deja los valores como estaban, sin redondear', () => {
    const tercio: AlimentoPropio = { ...barrita, por100g: { ...barrita.por100g, proteina: 13.333 } };
    const g: Guardada = { tipo: 'propio', x: tercio };
    const editado = conLoEditado(g, { ...edicionDe(g), nombre: 'Barrita de avena y miel' });
    expect(editado?.x.nombre).toBe('Barrita de avena y miel');
    expect((editado?.x as AlimentoPropio).por100g).toEqual(tercio.por100g);
  });

  it('una porción que pesa otra cosa: lo de la porción sigue igual, también lo que no se ve', () => {
    const g: Guardada = { tipo: 'propio', x: barrita };
    const a = conLoEditado(g, { ...edicionDe(g), porcion: '40' })?.x as AlimentoPropio;
    expect(a.porciones).toEqual([{ nombre: '1 barrita', gramos: 40 }]);
    expect(a.por100g.kcal).toBeCloseTo(300);
    expect(a.por100g.fibra).toBeCloseTo(3.75);
    expect(a.codigo).toBe('7790001');
    expect(porcionDePropio(a)).toEqual({ porcion: '1 barrita', gramosPorcion: 40, veces: 1 });
  });

  it('una porción que se llama por lo que pesa («30 g», como la de Open Food Facts) cambia de nombre con los gramos', () => {
    const conPeso = (nombre: string, gramos: number, porcion: string) => {
      const g: Guardada = { tipo: 'propio', x: { ...barrita, porciones: [{ nombre, gramos }] } };
      return (conLoEditado(g, { ...edicionDe(g), porcion })?.x as AlimentoPropio).porciones;
    };
    expect(conPeso('30 g', 30, '40')).toEqual([{ nombre: '40 g', gramos: 40 }]);
    expect(conPeso('30g', 30, '12,5')).toEqual([{ nombre: '12,5 g', gramos: 12.5 }]);
    expect(conPeso('200 ml', 200, '250')).toEqual([{ nombre: '250 ml', gramos: 250 }]);
  });

  it('las kcal vacías salen de los macros', () => {
    const g: Guardada = { tipo: 'propio', x: barrita };
    const a = conLoEditado(g, { ...edicionDe(g), kcal: '', proteina: '3', carbohidratos: '18', grasas: '4' })?.x as AlimentoPropio;
    expect(a.por100g.kcal).toBeCloseTo(((3 * 4 + 18 * 4 + 4 * 9) * 100) / 30);
  });

  it('sin nombre, sin lo que lleva o sin lo que rinde no se guarda', () => {
    const g: Guardada = { tipo: 'receta', x: receta };
    const e = edicionDe(g);
    expect(conLoEditado(g, { ...e, nombre: '  ' })).toBeNull();
    expect(conLoEditado(g, { ...e, items: [] })).toBeNull();
    expect(conLoEditado(g, { ...e, porciones: '0' })).toBeNull();
    expect(conLoEditado(g, { ...e, porciones: '6', pesoFinal: '' })?.x).toMatchObject({ id: 'r1', porciones: 6, pesoFinal: null });
  });

  it('una comida guardada guarda lo que quedó, con su id', () => {
    const comida: Receta = { ...receta, id: 'c1', tipo: 'comida', porciones: 1, pesoFinal: null };
    const g: Guardada = { tipo: 'comida', x: comida };
    const editado = conLoEditado(g, { ...edicionDe(g), items: [comida.items[1]] });
    expect(editado?.x).toMatchObject({ id: 'c1', tipo: 'comida', items: [comida.items[1]] });
  });

  it('un alimento tuyo sin porción la gana si deja de pesar 100 g', () => {
    const sinPorcion: AlimentoPropio = { ...barrita, porciones: [] };
    const g: Guardada = { tipo: 'propio', x: sinPorcion };
    expect(edicionDe(g).porcion).toBe('100');
    expect((conLoEditado(g, edicionDe(g))?.x as AlimentoPropio).porciones).toEqual([]);
    expect((conLoEditado(g, { ...edicionDe(g), porcion: '25' })?.x as AlimentoPropio).porciones).toEqual([{ nombre: '25 g', gramos: 25 }]);
  });
});

describe('lo que ya está', () => {
  const huevo: Item = { fuente: 'base', ref: '1', nombre: 'Huevo', cantidad: { porcion: 'unidad', gramosPorcion: 50, veces: 2 }, valores: { kcal: 143, proteina: 12.6, carbohidratos: 0.7, grasas: 9.5 } };
  const pan: Item = { fuente: 'base', ref: '2', nombre: 'Pan de molde', cantidad: { porcion: 'rebanada', gramosPorcion: 25, veces: 2 }, valores: { kcal: 133, proteina: 4.5, carbohidratos: 24, grasas: 1.6 } };
  const anotado = (item: Item, comida: Registro['comida'], extra: Partial<Registro> = {}): Registro => ({
    ...item, id: `${comida}-${item.nombre}`, dia: HOY, comida, momento: `${HOY}T11:15:00.000Z`, planificado: false, actualizado: '', ...extra,
  });

  it('cada cosa cuenta una vez: lo que ya está no se vuelve a sumar', () => {
    expect(sinLoQueYaEsta([huevo, pan], [pan])).toEqual([huevo]);
    expect(sinLoQueYaEsta([huevo, huevo], [huevo])).toEqual([huevo]);
    // Otra cantidad es otra cosa; el orden de las claves, no.
    expect(sinLoQueYaEsta([huevo], [{ ...huevo, cantidad: { porcion: 'unidad', gramosPorcion: 50, veces: 1 } }])).toEqual([huevo]);
    expect(sinLoQueYaEsta([huevo], [{ ...huevo, cantidad: { veces: 2, porcion: 'unidad', gramosPorcion: 50 } }])).toEqual([]);
  });

  it('tu desayuno de siempre ya anotado hoy no se ofrece; lo planificado, lo de otra comida, de otro día o borrado no cuenta', () => {
    expect(sinLoAnotado([huevo, pan], [anotado(huevo, 'desayuno'), anotado(pan, 'desayuno')], HOY, 'desayuno', HOY)).toEqual([]);
    expect(sinLoAnotado([huevo, pan], [anotado(huevo, 'desayuno')], HOY, 'desayuno', HOY)).toEqual([pan]);
    const otros = [anotado(huevo, 'desayuno', { planificado: true }), anotado(pan, 'merienda'), anotado(huevo, 'desayuno', { id: 'ayer', dia: '2026-11-08' }), anotado(pan, 'desayuno', { borrado: true })];
    expect(sinLoAnotado([huevo, pan], otros, HOY, 'desayuno', HOY)).toEqual([huevo, pan]);
  });

  it('el mismo alimento ya anotado cuenta aunque sea otra cantidad, la base haya cambiado o lleguen las claves en otro orden', () => {
    const unHuevo = anotado({ ...huevo, cantidad: { porcion: 'unidad', gramosPorcion: 50, veces: 1 }, valores: { ...huevo.valores, kcal: 72 } }, 'desayuno');
    expect(sinLoAnotado([huevo, pan], [unHuevo], HOY, 'desayuno', HOY)).toEqual([pan]);
    expect(sinLoAnotado([huevo, pan], [anotado({ ...pan, valores: { ...pan.valores, kcal: 130 } }, 'desayuno')], HOY, 'desayuno', HOY)).toEqual([huevo]);
    expect(sinLoAnotado([huevo], [anotado({ ...huevo, cantidad: { veces: 2, porcion: 'unidad', gramosPorcion: 50 } }, 'desayuno')], HOY, 'desayuno', HOY)).toEqual([]);
    // Dos cargas rápidas no son la misma.
    const rapida = (nombre: string): Item => ({ fuente: 'rapida', ref: null, nombre, cantidad: null, valores: { kcal: 200, proteina: 10, carbohidratos: 20, grasas: 8 } });
    expect(sinLoAnotado([rapida('Café con leche')], [anotado(rapida('Tostada'), 'desayuno')], HOY, 'desayuno', HOY)).toEqual([rapida('Café con leche')]);
    expect(sinLoAnotado([rapida('Café con leche')], [anotado(rapida('Café con leche'), 'desayuno')], HOY, 'desayuno', HOY)).toEqual([]);
  });

  it('para mañana cuenta lo planificado: todo lo de un día que no llegó lo es', () => {
    const MANANA = '2026-11-10';
    expect(sinLoAnotado([huevo, pan], [anotado(huevo, 'desayuno', { dia: MANANA, planificado: true })], MANANA, 'desayuno', HOY)).toEqual([pan]);
  });
});
