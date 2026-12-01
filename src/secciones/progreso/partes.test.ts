import { describe, expect, it } from '@jest/globals';

import { aQuienLeToca, CUERPO, FUERZA, limitesDe, parteAlAsomar } from './partes';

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

describe('hasta dónde llega el dedo', () => {
  const de = (x: Partial<Parameters<typeof limitesDe>[0]>) => limitesDe({ quien: 'seccion', enPartes: true, adelante: true, diapositivas: 3, progreso: 2, ultima: 5, ...x });

  it('si salió de Progreso y vuelve sin levantarse, no pasa de largo por la otra parte', () => {
    expect(de({ adelante: false })).toEqual([0, 2]); // de Cuerpo hacia Comida: volviendo, hasta Progreso y no hasta Sueño
    expect(de({ adelante: true })).toEqual([2, 5]); // de Fuerza hacia Sueño: volviendo, hasta Progreso y no hasta Comida
    expect(de({ enPartes: false })).toEqual([0, 5]);
  });

  it('las partes y las diapositivas, entre la primera y la última; sin diapositivas, nunca menos que 0', () => {
    expect(de({ quien: 'parte' })).toEqual([CUERPO, FUERZA]);
    expect(de({ quien: 'diapositiva' })).toEqual([0, 2]);
    expect(de({ quien: 'diapositiva', diapositivas: 0 })).toEqual([0, 0]);
  });
});

describe('la parte que se ve cuando Progreso asoma con el dedo', () => {
  it('desde Comida, Cuerpo; desde Sueño, Fuerza; también si el dedo fue primero para el otro lado', () => {
    expect(parteAlAsomar(1, 1.01, 2)).toBe(CUERPO);
    expect(parteAlAsomar(0.9, 1.05, 2)).toBe(CUERPO);
    expect(parteAlAsomar(3, 2.99, 2)).toBe(FUERZA);
    expect(parteAlAsomar(3.1, 2.95, 2)).toBe(FUERZA);
  });

  it('si ya se veía, o si no llega a verse, no cambia', () => {
    expect(parteAlAsomar(1.2, 1.4, 2)).toBeNull();
    expect(parteAlAsomar(2, 2.3, 2)).toBeNull();
    expect(parteAlAsomar(2.6, 2.4, 2)).toBeNull();
    expect(parteAlAsomar(0, 0.7, 2)).toBeNull();
    expect(parteAlAsomar(4, 3.4, 2)).toBeNull();
  });
});
