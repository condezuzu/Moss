import { describe, expect, it } from '@jest/globals';

import {
  bloquesDeLaRutina, cargaAntesDe, cuentaComoEntreno, diasDeLaRutina, entrenadoSegunAscent, entrenoEl, estancamiento, finoDe, grupoDe, gruposDelDia, gruposDeLaSesion, horasSinComer, leerAjustesDeAscent, leerRutinaDeAscent, metaConAscentDe, metaDelDiaConAscent, pesoUnico, SEMANAS_SIN_SUBIR, semanaDesde, semanasParaComparar, sesionesConBloques, type MarcaDeAscent, type SesionDeAscent,
} from './conAscent';
import { grupoDelAnio } from './progresoCompartido';
import { musculosDe } from './musculos';
import type { Peso } from './control';
import { sumarDias } from './fechas';
import type { Macros } from './metas';

const LUNES = '2026-10-19';
const META: Macros = { kcal: 2590, proteina: 150, carbohidratos: 322, grasas: 78 };
const sesion = (fecha: string, series = 16, kilos = 1000, minutos = 55, ejercicios: SesionDeAscent['ejercicios'] = []): SesionDeAscent => ({ fecha, series, kilos, minutos, ejercicios });
const marca = (ejercicio: string, fecha: string, kilos: number, reps = 5): MarcaDeAscent => ({ ejercicio, fecha, kilos, reps });

describe('la meta del día con Ascent', () => {
  // Entrena lunes, miércoles y viernes desde hace un mes.
  const historia = Array.from({ length: 28 }, (_, i) => sumarDias(LUNES, -28 + i)).filter((_, i) => i % 7 === 0 || i % 7 === 2 || i % 7 === 4).map((f) => sesion(f));
  const semana = (hoy: number, sesiones: SesionDeAscent[]) =>
    metaDelDiaConAscent({ meta: META, inicio: LUNES, dia: sumarDias(LUNES, hoy), hoy: sumarDias(LUNES, hoy), sesiones, pesoKg: 80, sexo: 'm' })!;

  it('la semana suma lo del control y el día de gimnasio sube la proteína, que sale de los carbohidratos', () => {
    const r = semana(2, [...historia, sesion(LUNES), sesion(sumarDias(LUNES, 2), 24, 1500)]);
    expect(r.total).toBe(7 * META.kcal);
    expect(r.dia.entrena).toBe(true);
    expect(r.extra).toBeGreaterThan(0);
    expect(r.meta.proteina).toBe(r.dia.meta.proteina + r.extra);
    expect(r.meta.kcal).toBe(r.dia.meta.kcal);
    expect(r.gimnasio).toBeGreaterThan(r.descanso);
  });

  it('un día anotado sin cronómetro cuenta como de gimnasio, con una sesión de las de siempre', () => {
    const r = semana(2, [...historia, sesion(sumarDias(LUNES, 2), 0, 0, 0)]);
    expect(r.dia.entrena).toBe(true);
    expect(r.tamano).toBe(1);
  });

  it('un día fuera de la semana del control no tiene meta con Ascent', () => {
    expect(metaDelDiaConAscent({ meta: META, inicio: LUNES, dia: sumarDias(LUNES, 7), hoy: LUNES, sesiones: historia, pesoKg: 80, sexo: 'm' })).toBeNull();
  });
});

describe('la meta que se ve con Ascent vinculada, la misma para Inicio y para las estrellas de la comida', () => {
  const historia = Array.from({ length: 28 }, (_, i) => sumarDias(LUNES, -28 + i)).filter((_, i) => i % 7 === 0 || i % 7 === 2 || i % 7 === 4).map((f) => sesion(f));
  const MIERCOLES = sumarDias(LUNES, 2);
  const gimnasio = { desde: '2026-09-01', sesiones: [...historia, sesion(LUNES), sesion(MIERCOLES)] };
  // La meta desde el lunes, con el control los lunes; la base es la del reparto de la semana a mano.
  const e = { metas: [{ ...META, desde: LUNES }], perfil: { diaDelControl: 1 as const, sexo: 'm' as const }, pesos: [{ kg: 80 }], hoy: MIERCOLES };
  const base: Macros = { ...META, kcal: 2400 };

  it('con Ascent, la del día según el gimnasio en lugar del reparto de la semana', () => {
    const conAscent = metaDelDiaConAscent({ meta: META, inicio: LUNES, dia: MIERCOLES, hoy: MIERCOLES, sesiones: gimnasio.sesiones, pesoKg: 80, sexo: 'm' })!.meta;
    expect(metaConAscentDe(base, e, MIERCOLES, gimnasio)).toEqual(conAscent);
    expect(conAscent.kcal).toBeGreaterThan(META.kcal);
  });

  it('sin el día del control elegido, la semana empieza el día de la primera meta', () => {
    const desdeElMartes = { ...e, metas: [{ ...META, desde: sumarDias(LUNES, 1) }], perfil: { sexo: 'm' as const } };
    const conAscent = metaDelDiaConAscent({ meta: META, inicio: sumarDias(LUNES, 1), dia: MIERCOLES, hoy: MIERCOLES, sesiones: gimnasio.sesiones, pesoKg: 80, sexo: 'm' })!.meta;
    expect(metaConAscentDe(base, desdeElMartes, MIERCOLES, gimnasio)).toEqual(conAscent);
  });

  it('sin vínculo, sin sesiones en las 4 semanas de antes, con las de Ascent desde después o sin peso ni meta, la de siempre', () => {
    expect(metaConAscentDe(base, e, MIERCOLES, null)).toBe(base);
    expect(metaConAscentDe(base, e, MIERCOLES, { desde: '2026-08-01', sesiones: [sesion('2026-08-03')] })).toBe(base);
    expect(metaConAscentDe(base, e, MIERCOLES, { ...gimnasio, desde: sumarDias(LUNES, 1) })).toBe(base);
    expect(metaConAscentDe(base, { ...e, pesos: [] }, MIERCOLES, gimnasio)).toBe(base);
    expect(metaConAscentDe(base, { ...e, metas: [] }, MIERCOLES, gimnasio)).toBe(base);
    expect(metaConAscentDe(base, { ...e, perfil: null }, MIERCOLES, gimnasio)).toBe(base);
  });
});

describe('la carga para la recuperación', () => {
  it('suma los kilos de los tres días anteriores y cuenta los seguidos desde ayer', () => {
    const hoy = '2026-10-26';
    const c = cargaAntesDe([sesion('2026-10-25', 10, 900), sesion('2026-10-24', 10, 800), sesion('2026-10-22', 10, 700)], hoy);
    expect(c.kilos3).toBe(1700);
    expect(c.seguidos).toBe(2);
  });
});

describe('por qué no subes', () => {
  const hoy = '2026-10-26';
  const banca = [marca('Press banca', '2026-08-31', 70), marca('Press banca', '2026-09-14', 75), marca('Press banca', '2026-09-28', 80), marca('Press banca', '2026-10-12', 77.5), marca('Press banca', '2026-10-24', 80)];

  it('la marca quieta: la mejor tiene el umbral de Ascent (6 semanas de fábrica) o más y se siguió intentando', () => {
    expect(SEMANAS_SIN_SUBIR).toBe(6);
    // La mejor es de hace 4 semanas y hubo otra después: con 6, todavía no; con 3 (si se eligió en Ascent), sí.
    expect(estancamiento(banca, hoy)).toBeNull();
    expect(estancamiento(banca, hoy, 3)).toMatchObject({ ejercicio: 'Press banca', semanas: 4, mejor: { fecha: '2026-09-28' } });
    expect(estancamiento(banca, '2026-11-12')).toMatchObject({ semanas: 6 });
  });

  it('con menos de 3 marcas, o si se dejó de anotar, no está estancado', () => {
    expect(estancamiento(banca.slice(0, 2), hoy)).toBeNull();
    expect(estancamiento(banca.slice(0, 3), '2026-11-30')).toBeNull();
  });

  it('las semanas: las que subía antes de la mejor y las del estancamiento hasta esta', () => {
    const e = estancamiento(banca, hoy, 3)!;
    const s = semanasParaComparar([...banca, marca('Sentadilla', '2026-09-02', 100), marca('Sentadilla', '2026-09-09', 105)], e, hoy, '2026-08-01');
    expect(s.con).toEqual(['2026-09-07', '2026-09-14', '2026-09-28']);
    expect(s.sin).toEqual(['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26']);
  });

  it('lo de Moss de una semana sale de lo dormido y lo comido de esos días', () => {
    const noches = new Map([['2026-10-19', 420], ['2026-10-20', 480], ['2026-10-30', 300]]);
    const comidas = new Map([['2026-10-19', { kcal: 2000, proteina: 120 }]]);
    expect(semanaDesde('2026-10-19', noches, comidas, 2500)).toMatchObject({ sueno: 450, proteina: 120, balance: -500, nochesConSueno: 2, diasConComida: 1 });
  });
});

describe('lo demás', () => {
  it('el peso único: el de Moss gana el mismo día y los de Ascent llenan los otros', () => {
    const propios: Peso[] = [{ fecha: '2026-10-20', kg: 80, origen: 'manual', momento: '2026-10-20T10:00:00.000Z' }];
    const r = pesoUnico(propios, [{ fecha: '2026-10-20', kg: 81, de: 'ascent' }, { fecha: '2026-10-21', kg: 79.6, de: 'ascent' }, { fecha: '2026-10-22', kg: 79, de: 'moss' }]);
    expect(r.map((p) => [p.fecha, p.kg, p.origen])).toEqual([['2026-10-20', 80, 'manual'], ['2026-10-21', 79.6, 'ascent']]);
  });

  it('el gimnasio de hoy, el nombre de la sesión y las series de cada ejercicio', () => {
    const s = sesion('2026-10-26', 7, 1000, 50, [
      { nombre: 'Sentadilla', musculos: ['piernas'], series: [{ kilos: 100, reps: 5 }, { kilos: 100, reps: 5 }, { kilos: 100, reps: 5 }] },
      // Sin grupo, por el catálogo: el press militar es de hombros.
      { nombre: 'Press militar', id: 'press_militar', musculos: [], series: [{ kilos: 40, reps: 8 }, { kilos: null, reps: 8 }] },
    ]);
    expect(entrenoEl([s], '2026-10-26')).toBe(true);
    expect(gruposDeLaSesion(s)).toEqual(['piernas', 'hombros']);
    const [b] = sesionesConBloques([s], () => 0);
    expect(b.bloques[1].series[1]).toEqual({ peso: 0, reps: 8 });
  });

  it('«Entrenar» con Ascent: el día que entrenas y hasta dos de descanso quedan encendidos; el tercero, no', () => {
    // Tres días de gimnasio y dos de descanso, como el 27/11 al 2/12: el 29 descansó.
    const sesiones = ['2026-11-27', '2026-11-28', '2026-11-30', '2026-12-01', '2026-12-02'].map((fecha) => ({ fecha }));
    expect(['2026-11-29', '2026-12-03', '2026-12-04'].map((d) => cuentaComoEntreno(sesiones, d))).toEqual([true, true, true]);
    expect(cuentaComoEntreno(sesiones, '2026-12-05')).toBe(false);
    expect(cuentaComoEntreno(sesiones, '2026-11-26')).toBe(false);
  });

  it('el grupo y los músculos salen del catálogo de Ascent por el id; el propio, del grupo que trae', () => {
    const s = sesion('2026-10-26', 6, 900, 40, [
      { nombre: 'Peso muerto', id: 'peso_muerto', musculos: [], series: [{ kilos: 130, reps: 5 }] },
      { nombre: 'Mi remo raro', id: 'propio_9a8b7c6d5e4f', musculos: ['espalda'], series: [{ kilos: 50, reps: 10 }] },
    ]);
    const [b] = sesionesConBloques([s], () => 0);
    expect(b.bloques.map((x) => [x.id, x.grupo])).toEqual([['peso_muerto', 'espalda'], ['propio_9a8b7c6d5e4f', 'espalda']]);
  });

  it('entrenado: la primera sesión o la marca más vieja, de hace 26 semanas o más', () => {
    const hoy = '2026-10-21';
    expect(entrenadoSegunAscent([sesion('2026-09-01')], [], hoy)).toBe(false);
    expect(entrenadoSegunAscent([sesion('2026-09-01')], [marca('Sentadilla', '2026-03-10', 100)], hoy)).toBe(true);
    expect(entrenadoSegunAscent([sesion('2026-04-20')], [], hoy)).toBe(true);
    expect(entrenadoSegunAscent([], [], hoy)).toBe(false);
  });

  it('las horas sin comer antes de la sesión, con lo anotado en las 24 horas de antes; sin nada, no se sabe', () => {
    const en = Date.parse('2026-10-21T21:40:00Z');
    expect(horasSinComer(['2026-10-21T16:00:00Z', '2026-10-21T11:00:00Z'], en)).toBeCloseTo(5.67, 2);
    expect(horasSinComer(['2026-10-21T11:00:00Z', '2026-10-21T23:00:00Z'], en)).toBeCloseTo(10.67, 2);
    expect(horasSinComer(['2026-10-19T11:00:00Z'], en)).toBeNull();
    expect(horasSinComer([], en)).toBeNull();
  });

  it('el color de un día de tu año: lo que más trabajó, el empuje con el pecho; los brazos solos no cuentan', () => {
    expect(grupoDelAnio(['piernas', 'core'])).toBe('piernas');
    expect(grupoDelAnio(['hombros', 'brazos'])).toBe('pecho');
    expect(grupoDelAnio(['brazos', 'espalda'])).toBe('brazos');
    expect(grupoDelAnio(['core', 'cardio'])).toBeNull();
    expect(grupoDelAnio([])).toBeNull();
  });
});

describe('la rutina y los ajustes de Ascent', () => {
  const RUTINA = {
    nombre: 'Entrenamiento 1',
    dias: [
      { dia: 1, descanso: false, ejercicios: [{ id: 'sentadilla', nombre: 'Sentadilla', musculos: ['piernas'], series: 4, reps: 5 }, { id: 'press_banca', nombre: 'Press de banca', musculos: ['pecho'], series: 2 }, { id: 'cinta', nombre: 'Cinta', musculos: ['cardio'], series: 0, minutos: 20 }] },
      { dia: 2, descanso: true, ejercicios: [] },
      { dia: 4, descanso: false, ejercicios: [] },
    ],
  };

  it('se lee lo que se entiende: un día fuera de 0 a 6, un ejercicio sin id o sin series no están; un descanso no tiene ejercicios', () => {
    expect(leerRutinaDeAscent(RUTINA)).toEqual(RUTINA);
    const r = leerRutinaDeAscent({ nombre: 'x', dias: [{ dia: 7 }, { dia: 0, descanso: true, ejercicios: [{ id: 'a', series: 3 }] }, { dia: 3, ejercicios: [{ id: '', series: 3 }, { id: 'b', series: '3' }, { id: 'c', series: 2.4, reps: 0 }, 5] }] });
    expect(r).toEqual({ nombre: 'x', dias: [{ dia: 0, descanso: true, ejercicios: [] }, { dia: 3, descanso: false, ejercicios: [{ id: 'c', nombre: 'c', musculos: [], series: 2 }] }] });
    expect(leerRutinaDeAscent(null)).toBeNull();
    expect(leerRutinaDeAscent({ nombre: 'x', dias: 'no' })).toBeNull();
  });

  it('los ajustes: solo un umbral de los que ofrece Ascent (2, 3, 6 u 8) y una racha', () => {
    expect(leerAjustesDeAscent({ umbral: 3, racha: 37 })).toEqual({ umbral: 3, racha: 37 });
    expect(leerAjustesDeAscent({ umbral: 5, racha: 37 })).toBeNull();
    expect(leerAjustesDeAscent({ umbral: 6, racha: -1 })).toBeNull();
    expect(leerAjustesDeAscent(null)).toBeNull();
  });

  it('los días que entrena, el nombre de cada uno por sus grupos y la sesión con el peso de la última vez', () => {
    const r = leerRutinaDeAscent(RUTINA)!;
    expect(diasDeLaRutina(r)).toEqual([1]);
    expect(gruposDelDia(r.dias[0])).toEqual(['piernas', 'pecho', 'cardio']);
    const previas = sesionesConBloques([sesion('2026-10-12', 6, 600, 50, [
      { id: 'sentadilla', nombre: 'Sentadilla', musculos: ['piernas'], series: [{ kilos: 100, reps: 5 }, { kilos: 105, reps: 3 }] },
    ])], () => 0);
    const bloques = bloquesDeLaRutina(r.dias[0], previas);
    // La cinta (en minutos) no lleva series; la sentadilla, las 4 de la rutina con el peso de la última vez y sus repeticiones objetivo.
    expect(bloques.map((b) => b.id)).toEqual(['sentadilla', 'press_banca']);
    expect(bloques[0].series).toEqual([{ peso: 100, reps: 5 }, { peso: 105, reps: 5 }, { peso: 105, reps: 5 }, { peso: 105, reps: 5 }]);
    // El press de banca nunca se hizo: sin peso.
    expect(bloques[1].series).toEqual([{ peso: 0, reps: null }, { peso: 0, reps: null }]);
    expect(bloques[0].grupo).toBe('piernas');
  });
});

describe('los grupos finos de Ascent (su tanda B, 8/12/2026)', () => {
  const ej = (musculos: string[], id = 'nuevo_de_ascent') => ({ nombre: 'Algo', id, musculos, series: [{ kilos: 20, reps: 10 }] });
  it('cada uno cuenta como su grupo de siempre, y los de siempre siguen igual', () => {
    expect(grupoDe(ej(['biceps']))).toBe('brazos');
    expect(grupoDe(ej(['Triceps']))).toBe('brazos');
    for (const g of ['cuadriceps', 'isquiotibiales', 'gluteos', 'aductores', 'gemelos']) expect(grupoDe(ej([g]))).toBe('piernas');
    expect(grupoDe(ej(['piernas']))).toBe('piernas');
    expect(grupoDe(ej(['pecho']))).toBe('pecho');
    expect(grupoDe(ej(['constructor']))).toBeUndefined();
    expect(gruposDeLaSesion({ ejercicios: [ej(['biceps']), ej(['triceps']), ej(['gemelos'])] })).toEqual(['brazos', 'piernas']);
  });
  it('sin el ejercicio en el catálogo, el grupo fino dice su músculo', () => {
    expect(finoDe(ej(['gemelos']))).toEqual({ fino: 'gemelos' });
    expect(finoDe(ej(['piernas']))).toEqual({});
    const [{ bloques }] = sesionesConBloques([sesion(LUNES, 1, 20, 40, [ej(['gemelos'])])], () => 0);
    expect(musculosDe(bloques[0])?.principal).toEqual(['pantorrillas']);
    expect(musculosDe({ id: 'propio_x', grupo: 'brazos', fino: 'triceps' })?.principal).toEqual(['triceps']);
    expect(musculosDe({ id: 'propio_x', grupo: 'piernas' })?.principal).toEqual(['cuadriceps', 'gluteos', 'isquios']);
  });
  it('lo del catálogo de Moss sigue mandando sobre el grupo', () => {
    expect(musculosDe({ id: 'sentadilla', grupo: 'piernas', fino: 'cuadriceps' })?.principal).toEqual(['cuadriceps', 'gluteos']);
  });
});
