import { describe, expect, it } from '@jest/globals';

import { alIrAFuerza, alReabrirLaMeta, olvidarLaMetaPedida, reabrirLaMeta } from './abrir';

const BORRADOR = { ejercicio: 'press_mancuernas', peso: '32,5', reps: '8' };

describe('«Reintentar»: la hoja de la meta con lo escrito, aunque Fuerza no esté armada', () => {
  it('va a Fuerza, donde están las metas, y la hoja espera a que se armen', () => {
    const abiertas: string[] = [];
    const dejarDeAbrir = alIrAFuerza(() => abiertas.push('fuerza'));
    reabrirLaMeta(BORRADOR);
    expect(abiertas).toEqual(['fuerza']);
    // Se arman las metas: la hoja se abre una vez, con lo escrito.
    const hojas: unknown[] = [];
    const dejar = alReabrirLaMeta((b) => hojas.push(b));
    expect(hojas).toEqual([BORRADOR]);
    dejar();
    alReabrirLaMeta((b) => hojas.push(b))();
    expect(hojas).toEqual([BORRADOR]);
    dejarDeAbrir();
  });

  it('con las metas armadas, la hoja se abre enseguida', () => {
    const hojas: unknown[] = [];
    const dejar = alReabrirLaMeta((b) => hojas.push(b));
    reabrirLaMeta(BORRADOR);
    expect(hojas).toEqual([BORRADOR]);
    dejar();
  });

  it('desvinculada, lo pedido ya no va', () => {
    reabrirLaMeta(BORRADOR);
    olvidarLaMetaPedida();
    const hojas: unknown[] = [];
    alReabrirLaMeta((b) => hojas.push(b))();
    expect(hojas).toEqual([]);
  });
});
