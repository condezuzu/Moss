// El plan de una meta de fuerza en la unidad de cada uno. Lo que dibuja la hoja va de mentira.

import { describe, expect, it, jest } from '@jest/globals';

import { KG_POR_LIBRA } from '@/dominio/cantidades';
import { planDe } from './HojaDelPlan';
import { pesoEn, siguienteEn } from './palabras';
import type { MetaConProyeccion } from './vista';

jest.mock('@/almacen', () => ({ elAlmacen: () => ({ estado: () => ({}) }) }));
jest.mock('@/almacen/ascent', () => ({ metaConAscent: (m: unknown) => m, estadoConAscent: () => null, suscribirConAscent: () => () => {} }));
jest.mock('../HojaModal', () => ({ HojaModal: () => null }));
jest.mock('./piezas', () => ({ Etiqueta: () => null }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'es-UY', regionCode: 'UY' }] }));

describe('el plan de una meta de fuerza', () => {
  // Curl con mancuernas de 15 kg (33 lb) cada una, 10 repeticiones dos veces: la próxima sube.
  const curl = {
    meta: { id: 'm', ejercicio: 'curl_mancuernas', kilos: 40, reps: 8 }, e: { id: 'curl_mancuernas', ejercicio: 'Curl' }, nivel: null, objetivo: 0,
    proyeccion: { estado: 'noSeSabe' }, falta: null, alcanzada: false, carga: 'par', ultima: { kilos: 30, reps: 10, dias: 2, confirmada: true }, tope: 10,
  } as unknown as MetaConProyeccion;

  it('en libras sube con el mismo paso que «Próxima vez», no de a 5', () => {
    const [uno] = planDe(curl, 'imperial')!.semanas;
    expect(pesoEn(uno.kilos, 'imperial')).toBe(siguienteEn(15, 'imperial'));
    expect(pesoEn(uno.kilos, 'imperial')).toBe(35.5);
    expect(planDe(curl, 'metrico')!.semanas[0].kilos).toBe(16);
  });

  it('en la barra, de a 5 lb', () => {
    const banca = { ...curl, meta: { ...curl.meta, ejercicio: 'press_banca', kilos: 120 }, carga: undefined, ultima: { ...curl.ultima!, kilos: 225 * KG_POR_LIBRA } } as MetaConProyeccion;
    expect(pesoEn(planDe(banca, 'imperial')!.semanas[0].kilos, 'imperial')).toBe(230);
  });
});
