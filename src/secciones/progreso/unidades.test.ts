// El peso meta y los hitos del plan en la unidad de cada uno. En español (es-UY).

import { describe, expect, it, jest } from '@jest/globals';

import { KG_POR_LIBRA } from '@/dominio/cantidades';
import { unidades } from './unidades';

jest.mock('@/almacen', () => ({ elAlmacen: () => ({ estado: () => ({}) }) }));
jest.mock('@/almacen/ascent', () => ({ metaConAscent: (m: unknown) => m, estadoConAscent: () => null, suscribirConAscent: () => () => {} }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'es-UY', regionCode: 'UY' }] }));

describe('el peso meta y los hitos', () => {
  it('en libras, la meta guardada de a 0,1 kg vuelve a la libra que se eligió, igual en el título, la fila y la línea', () => {
    const u = unidades('imperial');
    const guardada = Math.round(171 * KG_POR_LIBRA * 10) / 10;
    expect(u.meta(guardada)).toBe('171');
    expect(u.hito(guardada)).toBe('171,0');
  });

  it('en libras, los hitos van de a libra', () => {
    expect(unidades('imperial').hito(82)).toBe('181,0');
  });

  it('en kilos, como siempre, también con la meta que llega con la coma flotante', () => {
    const u = unidades('metrico');
    expect(u.meta(77.6)).toBe('77,6');
    expect(u.meta(72)).toBe('72');
    expect(u.meta(72 - 1e-12)).toBe('72');
    expect(u.hito(80.5)).toBe('80,5');
  });
});
