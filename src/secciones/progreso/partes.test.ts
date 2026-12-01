import { describe, expect, it } from '@jest/globals';

import { aQuienLeToca } from './partes';

const base = { enPartes: true, parte: 0, diapositiva: 0, diapositivas: 0, adelante: true };

describe('a quién le toca deslizar', () => {
  it('fuera de Progreso, siempre a la sección', () => {
    for (const parte of [0, 1]) for (const adelante of [true, false]) expect(aQuienLeToca({ ...base, enPartes: false, parte, adelante })).toBe('seccion');
  });
  it('en Cuerpo: hacia adelante, Fuerza; hacia atrás, Comida', () => {
    expect(aQuienLeToca(base)).toBe('parte');
    expect(aQuienLeToca({ ...base, adelante: false })).toBe('seccion');
  });
  it('en Fuerza vinculada: hacia atrás, Cuerpo; hacia adelante, Sueño', () => {
    expect(aQuienLeToca({ ...base, parte: 1, adelante: false })).toBe('parte');
    expect(aQuienLeToca({ ...base, parte: 1 })).toBe('seccion');
  });
  it('sin vincular, las diapositivas van primero, y en las puntas sigue Cuerpo o Sueño', () => {
    const en = (diapositiva: number, adelante: boolean) => aQuienLeToca({ ...base, parte: 1, diapositivas: 3, diapositiva, adelante });
    expect([en(0, false), en(1, false), en(2, false)]).toEqual(['parte', 'diapositiva', 'diapositiva']);
    expect([en(0, true), en(1, true), en(2, true)]).toEqual(['diapositiva', 'diapositiva', 'seccion']);
  });
  it('en Cuerpo, la diapositiva que quedó no cuenta', () => {
    expect(aQuienLeToca({ ...base, diapositivas: 3, diapositiva: 2, adelante: true })).toBe('parte');
  });
  it('si se agarra a mitad de un viaje, cuenta a lo que está más cerca', () => {
    expect(aQuienLeToca({ ...base, parte: 0.6, adelante: false })).toBe('parte');
    expect(aQuienLeToca({ ...base, parte: 1, diapositivas: 3, diapositiva: 0.4, adelante: false })).toBe('parte');
  });
});
