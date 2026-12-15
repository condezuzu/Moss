// Lo que comparten las pantallas de la comida: la comida de ahora con tus horas de comer y cómo se dice una duración.
// El almacén va de mentira. En español (es-UY).

import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { comidaDeAhora, duracion, fechaDiaMes, fechaLarga, momentoDe } from './datos';

const mockEstado = { hoy: '2026-11-25', corte: 240, registros: new Map(), respuestas: null, horasDeComer: { cena: 19 * 60 } as Record<string, number> };
jest.mock('@/almacen', () => ({ elAlmacen: () => ({ estado: () => mockEstado }) }));
jest.mock('@/almacen/ascent', () => ({ metaConAscent: (m: unknown) => m, estadoConAscent: () => null, suscribirConAscent: () => () => {} }));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'es-UY', regionCode: 'UY' }] }));

describe('la comida de ahora', () => {
  afterEach(() => {
    jest.useRealTimers();
  });
  const a = (h: number, m: number) => {
    jest.useFakeTimers({ now: new Date(2026, 10, 25, h, m) });
    return comidaDeAhora();
  };

  it('con la cena puesta a las 19, a las 18:50 ya es la cena; lejos de tus horas, la franja', () => {
    expect(a(18, 50)).toBe('cena');
    expect(a(16, 0)).toBe('merienda');
    expect(a(11, 0)).toBe('snack');
  });
});

describe('la hora de lo anotado desde el aviso de una comida', () => {
  afterEach(() => {
    jest.useRealTimers();
  });
  const hora = (iso: string | undefined) => (iso ? new Date(iso).getHours() * 60 + new Date(iso).getMinutes() : null);

  it('va a la hora de esa comida, no a la del aviso, que llega después; nunca después de ahora', () => {
    jest.useFakeTimers({ now: new Date(2026, 10, 25, 20, 0) });
    const aviso = { dia: '2026-11-25', comida: 'cena' as const, minutos: 19 * 60 };
    // El aviso de la cena llegó a las 19:45 y anotas a las 20: la cena, a las 19.
    expect(hora(momentoDe(mockEstado as never, '2026-11-25', 'cena', aviso))).toBe(19 * 60);
    // Otra comida, sin el aviso: como siempre.
    expect(momentoDe(mockEstado as never, '2026-11-25', 'merienda', aviso)).not.toBe(momentoDe(mockEstado as never, '2026-11-25', 'cena', aviso));
    // Si su hora todavía no llegó, ahora.
    expect(hora(momentoDe(mockEstado as never, '2026-11-25', 'cena', { ...aviso, minutos: 21 * 60 }))).toBe(20 * 60);
  });
});

describe('duracion', () => {
  it('«7 h 5 min», sin el cero adelante; «8 h» sin minutos; «45 min»', () => {
    expect(duracion(425)).toBe('7 h 5 min');
    expect(duracion(452)).toBe('7 h 32 min');
    expect(duracion(480)).toBe('8 h');
    expect(duracion(479.6)).toBe('8 h');
    expect(duracion(45)).toBe('45 min');
  });
});

describe('las fechas con el año', () => {
  it('con `hoy`, el año solo cuando no es el de hoy; sin `hoy`, como siempre', () => {
    expect(fechaDiaMes('2028-06-03', '2026-12-14')).toBe('3 jun 2028');
    expect(fechaDiaMes('2026-12-20', '2026-12-14')).toBe('20 dic');
    expect(fechaDiaMes('2028-06-03')).toBe('3 jun');
    expect(fechaLarga('2028-06-03', '2026-12-14')).toBe('sábado 3 de junio de 2028');
    expect(fechaLarga('2026-12-19', '2026-12-14')).toBe('sábado 19 de diciembre');
  });
});
