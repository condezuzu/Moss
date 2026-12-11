import { describe, expect, it } from '@jest/globals';

import type { Estado } from '@/almacen/almacen';
import type { Origen } from '@/dominio/dias';
import { claveDeMarca } from '@/dominio/dias';
import { noComeHoy, sesionesDeHoy } from './sesiones';

const HOY = '2026-12-10';
const h = (texto: string) => {
  const [hora, minuto] = texto.split(':').map(Number);
  return hora * 60 + minuto;
};
const aLas = (texto: string) => new Date(`${HOY}T${texto.padStart(5, '0')}:00`);
const ENTRENAR = { id: 'entrenar', nombre: 'Entrenar', icono: 'dumbbell', dias: [0, 1, 2, 3, 4, 5, 6], fuente: { tipo: 'manual' }, orden: 0, desde: '2026-01-01' };

/** Pesas de 60 minutos a las 20 todos los días; el hábito de entrenar, marcado a esa hora y desde ahí. */
const estado = (o: { marca?: string; origen?: Origen; corrida?: string; viaje?: number } = {}) => ({
  hoy: HOY,
  entreno: { dias: [0, 1, 2, 3, 4, 5, 6], hora: h('20:00'), minutos: 60, tipo: 'fuerza', ...(o.viaje ? { viaje: o.viaje } : {}) },
  gimnasio: null,
  salud: o.corrida ? { entrenamientos: [{ dia: HOY, tipo: 37, desde: aLas(o.corrida).getTime(), hasta: aLas(o.corrida).getTime() + 45 * 60_000, minutos: 45, kcal: null }] } : null,
  habitos: [ENTRENAR],
  marcas: new Map(o.marca ? [[claveDeMarca('entrenar', HOY), { habito: 'entrenar', dia: HOY, hecho: true, momento: aLas(o.marca).toISOString(), origen: o.origen ?? 'toque' }]] : []),
  respuestas: null,
  desayunos: {},
}) as unknown as Estado;
const como = (e: Estado) => sesionesDeHoy(e).map((s) => [s.inicio, !!s.hecha]);

describe('las sesiones de hoy con el hábito de entrenar', () => {
  it('marcado al llegar o al salir, es esa sesión; antes de todas, fuiste antes y terminó al marcarlo', () => {
    expect(como(estado())).toEqual([[h('20:00'), false]]);
    expect(como(estado({ marca: '19:40' }))).toEqual([[h('20:00'), true]]);
    expect(como(estado({ marca: '21:05' }))).toEqual([[h('20:00'), true]]);
    expect(como(estado({ marca: '10:00' }))).toEqual([[h('9:00'), true]]);
    // Si tardas una hora en llegar, marcar al salir también es esa.
    expect(como(estado({ marca: '19:05' }))).toEqual([[h('18:05'), true]]);
    expect(como(estado({ marca: '19:05', viaje: 60 }))).toEqual([[h('20:00'), true]]);
  });

  it('la marca de Salud o de Ascent ya está en sus sesiones: no mueve la de la noche', () => {
    expect(como(estado({ marca: '8:00', origen: 'salud' }))).toEqual([[h('20:00'), false]]);
    expect(como(estado({ marca: '9:15', origen: 'ascent' }))).toEqual([[h('20:00'), false]]);
  });

  it('marcado después de algo que Salud ya anotó, es de eso: la de la noche sigue prevista', () => {
    expect(como(estado({ corrida: '7:00', marca: '8:00' }))).toEqual([[h('7:00'), true], [h('20:00'), false]]);
    // Y al llegar a la de la noche, esa.
    expect(como(estado({ corrida: '7:00', marca: '19:45' }))).toEqual([[h('7:00'), true], [h('20:00'), true]]);
    // Horas después de la corrida ya no es de ella: fuiste al gimnasio antes de tu hora.
    expect(como(estado({ corrida: '7:00', marca: '13:10' }))).toEqual([[h('7:00'), true], [h('12:10'), true]]);
  });
});

describe('lo que hoy no se come', () => {
  it('lo que no sueles comer y el desayuno de «Voy directo al almuerzo»', () => {
    const e = (horarios: Record<string, number | null> | null, desayuno?: 'si' | 'directo') =>
      ({ hoy: HOY, respuestas: horarios ? { horarios } : null, desayunos: desayuno ? { [HOY]: desayuno } : {} }) as unknown as Estado;
    expect(noComeHoy(e(null))).toEqual([]);
    expect(noComeHoy(e({ desayuno: null, almuerzo: h('13:00'), merienda: null, cena: h('21:00') }))).toEqual(['desayuno', 'merienda']);
    expect(noComeHoy(e(null, 'directo'))).toEqual(['desayuno']);
  });
});
