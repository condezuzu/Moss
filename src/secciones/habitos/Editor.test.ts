// El editor de un hábito: la meta propia del agua y el nombre que sigue a la meta.

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { Fuente } from '@/dominio/habitos';
import { esElPropuesto, loEscritoDe, metaDeLoEscrito, textoDeMeta } from './Editor';

let mockSistema: 'metrico' | 'imperial' = 'metrico';
jest.mock('@/almacen', () => ({ elAlmacen: () => ({ estado: () => ({ sistema: mockSistema }) }) }));
jest.mock('@/almacen/ascent', () => ({ useAscent: () => ({}) }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'es-UY', regionCode: 'UY' }] }));
jest.mock('expo-haptics', () => ({}));
jest.mock('@/recordatorios/programar', () => ({}));
jest.mock('../anuncio', () => ({}));
jest.mock('../comida/comunes', () => ({}));
jest.mock('../comida/registro', () => ({}));
jest.mock('../HojaModal', () => ({}));
jest.mock('../paso', () => ({}));
jest.mock('../tarjetas', () => ({}));
jest.mock('../teclado', () => ({}));

beforeEach(() => {
  mockSistema = 'metrico';
});

describe('otra meta de agua', () => {
  it('con el sistema imperial se escribe en fl oz, como las opciones: 64 eran 64 L', () => {
    mockSistema = 'imperial';
    const meta = metaDeLoEscrito('64', 'agua', true)!;
    expect(textoDeMeta('agua', meta)).toBe('Agua 64 fl oz');
    expect(loEscritoDe(meta, 'agua', true)).toBe('64');
  });

  it('con el métrico, en litros como antes', () => {
    expect(metaDeLoEscrito('2,5', 'agua', false)).toBe(2500);
    expect(loEscritoDe(2200, 'agua', false)).toBe('2,2');
    expect(metaDeLoEscrito('', 'agua', true)).toBe(2500);
  });
});

describe('el nombre que sigue a la meta', () => {
  const agua: Fuente = { tipo: 'salud', dato: 'agua', meta: 2000 };

  it('el agua de antes, en litros con el sistema imperial, también es el propuesto', () => {
    mockSistema = 'imperial';
    expect(esElPropuesto('Agua 2 L', agua)).toBe(true);
    expect(esElPropuesto('Agua 68 fl oz', agua)).toBe(true);
    expect(esElPropuesto('Mi agua', agua)).toBe(false);
  });

  it('los demás, solo el de ahora', () => {
    expect(esElPropuesto('8.000 pasos', { tipo: 'salud', dato: 'pasos', meta: 8000 })).toBe(true);
    expect(esElPropuesto('Caminar', { tipo: 'salud', dato: 'pasos', meta: 8000 })).toBe(false);
  });
});
