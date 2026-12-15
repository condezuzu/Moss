// El deslizador de la entrada: dónde va la perilla, también con un solo valor posible (el peso meta sin lugar).

import { describe, expect, it, jest } from '@jest/globals';

import { alTocarElPaso, fraccionDe } from './piezas';

// Lo de animar y tocar no hace falta: cualquier cosa que se pida de esos módulos se puede encadenar.
jest.mock('react-native-reanimated', () => {
  const cadena: object = new Proxy(() => cadena, { get: () => cadena });
  return cadena;
});
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-worklets', () => ({}));
jest.mock('expo-haptics', () => ({}));
jest.mock('../anuncio', () => ({}));
jest.mock('../comida/comunes', () => ({}));
jest.mock('../paso', () => ({}));
jest.mock('@/textos', () => ({ t: (clave: string) => clave, lista: () => [] }));

describe('la perilla del deslizador', () => {
  it('va de 0 a 1 entre el mínimo y el máximo, y no sale de ahí', () => {
    expect(fraccionDe(60, 50, 70)).toBe(0.5);
    expect(fraccionDe(40, 50, 70)).toBe(0);
    expect(fraccionDe(80, 50, 70)).toBe(1);
  });

  it('con un solo valor posible queda al principio, sin NaN', () => {
    expect(fraccionDe(155, 155, 155)).toBe(0);
    expect(fraccionDe(155, 155, 154)).toBe(0);
  });
});

describe('el «−» y el «+»', () => {
  it('se ven apagados solo si tocarlo no hace nada', () => {
    expect(alTocarElPaso(7, 7, 728, 7, -1)).toBeNull();
    expect(alTocarElPaso(728, 7, 728, 7, 1)).toBeNull();
    expect(alTocarElPaso(70, 7, 728, 7, -1)).toBe(63);
  });

  it('con lo guardado debajo del mínimo (una fecha que ya pasó), el «−» lo lleva al mínimo: no está apagado', () => {
    expect(alTocarElPaso(-3, 7, 728, 7, -1)).toBe(7);
    expect(alTocarElPaso(-3, 7, 728, 7, 1)).toBe(7);
  });
});
