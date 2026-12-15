import { describe, expect, it, jest } from '@jest/globals';

import { crearAlmacen } from '../almacen/almacen';
import { repositorioEnMemoria } from '../almacen/repositorio';
import type { Constelacion } from '../datos/catalogo';
import datos from '../datos/constelaciones.json';
import type { Senal } from '../dominio/sinReloj';
import { buscarDespertar } from './despertar';

let mockSenales: Senal[] = [];
jest.mock('./anclas', () => ({ leerSenales: async () => mockSenales }));

const armar = async (instante: () => Date) => {
  const a = crearAlmacen({
    abrir: async () => repositorioEnMemoria(), catalogo: datos.constelaciones as unknown as Constelacion[], ahora: instante, zona: () => 'America/Montevideo', sembrar: () => [], nuevaSemilla: () => 's',
  });
  await a.iniciar();
  return a;
};

describe('el despertar real de hoy', () => {
  it('abrir Moss de mañana dice que te despertaste, y el despertador que llega después lo corre más temprano', async () => {
    let instante = new Date(2026, 10, 16, 3, 0);
    const a = await armar(() => instante);
    // Abrirla a las 3 es de la noche de ayer (antes del corte de las 4): no cuenta para hoy.
    a.anotarUso('abrir', instante.getTime());
    instante = new Date(2026, 10, 16, 8, 15);
    a.revisarDia();
    a.anotarUso('abrir', instante.getTime());
    mockSenales = [];
    await buscarDespertar(a, instante);
    // Solo lo dice abrir Moss: no corre el almuerzo ni la cena.
    expect(a.estado().despertares['2026-11-16']).toEqual({ despertar: 8 * 60 + 15, sabido: 8 * 60 + 15, soloAlAbrir: true });
    // Llega el «Me desperté» del atajo de las 7:50: el despertar se corre, cuándo se supo no.
    mockSenales = [{ id: 'x', que: 'meDesperte', en: new Date(2026, 10, 16, 7, 50).getTime() }];
    instante = new Date(2026, 10, 16, 8, 30);
    await buscarDespertar(a, instante);
    expect(a.estado().despertares['2026-11-16']).toEqual({ despertar: 7 * 60 + 50, sabido: 8 * 60 + 15 });
  });

  const cafe = [{ fuente: 'rapida' as const, ref: null, nombre: 'Café', cantidad: null, valores: { kcal: 100, proteina: 3, carbohidratos: 10, grasas: 4 } }];
  const alas = (h: number, m = 0) => new Date(2026, 10, 16, h, m);

  it('si solo lo dice abrir Moss, nunca después de cuando anotaste algo (desde el widget o el otro teléfono)', async () => {
    let instante = alas(8);
    const a = await armar(() => instante);
    // A las 8 se anota el desayuno sin abrir Moss; a las 9:30 se abre.
    a.registrar(cafe, { comida: 'desayuno' });
    instante = alas(9, 30);
    a.anotarUso('abrir', instante.getTime());
    mockSenales = [];
    await buscarDespertar(a, instante);
    expect(a.estado().despertares['2026-11-16']).toEqual({ despertar: 8 * 60, sabido: 9 * 60 + 30, soloAlAbrir: true });
  });

  it('la hora que Moss le pone a lo anotado tarde (la de siempre de esa comida) no dice que estabas despierto', async () => {
    const instante = alas(9, 30);
    const a = await armar(() => instante);
    a.anotarUso('abrir', instante.getTime());
    // Anotado a las 9:30, a las 8 (momentoDe, o «Anotar en otra comida»).
    a.registrar(cafe, { comida: 'desayuno', momento: alas(8).toISOString() });
    mockSenales = [];
    await buscarDespertar(a, instante);
    expect(a.estado().despertares['2026-11-16']).toEqual({ despertar: 9 * 60 + 30, sabido: 9 * 60 + 30, soloAlAbrir: true });
  });

  it('una señal de verdad no se mueve por lo anotado: el despertador de las 10, con el desayuno anotado a las 11:45 a las 8', async () => {
    let instante = alas(10, 5);
    const a = await armar(() => instante);
    mockSenales = [{ id: 'd', que: 'despertadorParado', en: alas(10).getTime() }];
    a.anotarUso('abrir', instante.getTime());
    await buscarDespertar(a, instante);
    expect(a.estado().despertares['2026-11-16']).toEqual({ despertar: 10 * 60, sabido: 10 * 60 + 5 });
    instante = alas(11, 45);
    a.registrar(cafe, { comida: 'desayuno', momento: alas(8).toISOString() });
    await buscarDespertar(a, instante);
    expect(a.estado().despertares['2026-11-16']).toEqual({ despertar: 10 * 60, sabido: 10 * 60 + 5 });
  });

  it('sin nada de mañana, todavía no se sabe', async () => {
    const instante = new Date(2026, 10, 16, 6, 0);
    const a = await armar(() => instante);
    mockSenales = [{ id: 'y', que: 'meVoyADormir', en: new Date(2026, 10, 15, 23, 0).getTime() }];
    await buscarDespertar(a, instante);
    expect(a.estado().despertares).toEqual({});
  });
});
