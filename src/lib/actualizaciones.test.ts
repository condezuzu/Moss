// Cuándo una actualización por aire puede recargar Moss: nunca en la entrada, con el pago a la vista ni con una hoja abierta.

import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { sePuedeRecargar } from './actualizaciones';

let mockEstado: { perfil: object | null; entradaHecha: boolean };
let mockPago = false;
let mockHojas = false;

jest.mock('expo-updates', () => ({ isEnabled: false }));
jest.mock('@/almacen', () => ({ elAlmacen: () => ({ estado: () => mockEstado }) }));
jest.mock('@/secciones/premium/Premium', () => ({ pagoALaVista: () => mockPago }));
jest.mock('@/secciones/HojaModal', () => ({ hayHojasAbiertas: () => mockHojas }));

describe('sePuedeRecargar', () => {
  beforeEach(() => {
    mockEstado = { perfil: {}, entradaHecha: true };
    mockPago = false;
    mockHojas = false;
  });

  it('con la entrada hecha y nada abierto, sí', () => {
    expect(sePuedeRecargar()).toBe(true);
  });

  it('en la entrada, no: tampoco mientras el almacén no cargó ni con el perfil guardado antes del pago del final', () => {
    mockEstado = { perfil: null, entradaHecha: false };
    expect(sePuedeRecargar()).toBe(false);
    mockEstado = { perfil: {}, entradaHecha: false };
    expect(sePuedeRecargar()).toBe(false);
    mockEstado = { perfil: null, entradaHecha: true };
    expect(sePuedeRecargar()).toBe(false);
  });

  it('con la pantalla de pago a la vista, no', () => {
    mockPago = true;
    expect(sePuedeRecargar()).toBe(false);
  });

  it('con una hoja abierta, no', () => {
    mockHojas = true;
    expect(sePuedeRecargar()).toBe(false);
  });
});
