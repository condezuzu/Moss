import { describe, expect, it } from '@jest/globals';

import {
  actividadEquivalente, ajusteDeRecomposicion, avisoDeRecomposicion, habitualDicho, SUENO_DE_FABRICA, deportesDe, deportesDePerfil, diasConDosSesiones, eleccionDe, entrenaFuerza, entrenoConCambios, entrenoParaGuardar, FACTORES_DE_VIDA, FIGURAS, gastoEnReposo, gastoEstimado, grasaDeFigura,
  horarioDeLosAvisos, katchMcArdle, kcalDelDia, kcalDelEntreno, masaMagra, MET_DEL_DEPORTE, metaDelCuestionario, movimientoPorPasos, NIVELES_DE_PROTEINA, promedioDePasos,
  objetivoGuardado, objetivoUsado, partesRedondas, pctDelPlan, pesoMetaSugerido, preguntasDelEntreno, PROTEINA_POR_NIVEL, proteinaDelNivel, rangoDelPesoMeta,
  claveDeEtapa, etapaDelPlan, llegadaDe, llegadaDeHoy, loQueSigue, loQueToca, opcionesDeLoQueSigue, PIDEN_PESAS, respuestasDe, ritmoSugerido, sesionesDeUnDia, tipoDeSesion, usaGrasa, VIAJES,
  type Deporte, type EntradaDeLaLlegada, type EntrenoDicho, type Llegada, type GrasaDicha, type ObjetivoDicho, type Respuestas, type RespuestasGuardadas, type SesionDicha,
} from './cuestionario';
import type { Entreno } from './alrededorDelEntreno';
import { KCAL_POR_KILO_Y_HORA } from './entrenamiento';
import { sumarDias } from './fechas';
import { ajusteDiario, gastoBasal, macrosPara, NIVELES, pesoMinimoSano, pisoDe } from './metas';
import { bordeDe, kcalPorDia, plazoConFecha, plazoConRitmo } from './progreso';

// La persona del ejemplo de la galería: 29 años, 172 cm y 74,5 kg, sentada casi todo el día y con pesas
// tres veces por semana, una hora.
const sesion = (tipo: Deporte, dias: SesionDicha['dias'], hora = 18 * 60, minutos = 60): SesionDicha => ({ tipo, dias, hora, minutos });
const entreno = (...sesiones: SesionDicha[]): EntrenoDicho => ({ tipos: [...new Set(sesiones.map((x) => x.tipo))], sesiones, viaje: 15 });
const PESAS = entreno(sesion('fuerza', [1, 3, 5]));
const BASE: Respuestas = { edad: 29, sexo: 'm', alturaCm: 172, pesoKg: 74.5, movimiento: 'sentado', entreno: PESAS, objetivo: 'mantener', ritmo: 'recomendado' };
const grasa = (pct: number, como: GrasaDicha['como'] = 'dicha'): GrasaDicha => ({ como, pct });

describe('lo de siempre que dijiste, para las primeras noches', () => {
  const dicho = (acostarse: number, despertar: number, finDeSemana: 'igual' | 'tarde' | null = 'igual') => ({ acostarse: acostarse * 60, despertar: despertar * 60, finDeSemana });
  const MIERCOLES = '2026-10-21', SABADO = '2026-10-24', DOMINGO = '2026-10-25';

  it('en minutos desde las 18, con media hora de acostarte a dormirte y sin noches atrás', () => {
    expect(habitualDicho(dicho(21, 5.5), MIERCOLES)).toEqual({ dormirse: 3 * 60 + 30, despertar: 11.5 * 60, noches: 0 });
    // Pasada la medianoche.
    expect(habitualDicho(dicho(2, 10), SABADO)).toEqual({ dormirse: 8.5 * 60, despertar: 16 * 60, noches: 0 });
    // Lo que vino de Salud (sin el fin de semana) ya es la hora de dormirse, también de 23 a 7.
    expect(habitualDicho(dicho(2, 10, null), SABADO)).toEqual({ dormirse: 8 * 60, despertar: 16 * 60, noches: 0 });
    expect(habitualDicho(dicho(23, 7, null), MIERCOLES)).toEqual({ dormirse: 5 * 60, despertar: 13 * 60, noches: 0 });
  });

  it('con «más tarde», el sábado y el domingo una hora después', () => {
    expect([MIERCOLES, SABADO, DOMINGO].map((c) => habitualDicho(dicho(22, 6, 'tarde'), c)?.dormirse)).toEqual([270, 330, 330]);
    expect(habitualDicho(dicho(22, 6, 'tarde'), SABADO)?.despertar).toBe(13 * 60);
  });

  it('la respuesta de fábrica, la falta de respuesta o unas horas que no pueden ser no dicen nada', () => {
    expect(habitualDicho(null, MIERCOLES)).toBeNull();
    expect(habitualDicho(SUENO_DE_FABRICA, MIERCOLES)).toBeNull();
    expect(habitualDicho({ ...SUENO_DE_FABRICA, finDeSemana: 'tarde' }, SABADO)).toBeNull();
    expect(habitualDicho(dicho(3, 4), MIERCOLES)).toBeNull();
    // Cambiar una de las dos ya es una respuesta.
    expect(habitualDicho({ ...SUENO_DE_FABRICA, despertar: 6 * 60 }, MIERCOLES)).toEqual({ dormirse: 330, despertar: 720, noches: 0 });
  });
});

describe('el gasto en reposo', () => {
  it('sin la grasa, Mifflin-St Jeor; con la grasa, Katch-McArdle por la masa magra', () => {
    expect(gastoEnReposo(BASE)).toBe(gastoBasal(BASE));
    expect(gastoEnReposo(BASE)).toBe(1680);
    expect(masaMagra(74.5, 20)).toBeCloseTo(59.6, 6);
    expect(gastoEnReposo({ ...BASE, grasa: grasa(20, 'imagen') })).toBeCloseTo(370 + 21.6 * 59.6, 6);
    expect(katchMcArdle(60)).toBeCloseTo(1666, 6);
  });

  it('la grasa no se usa antes de los 18, con un cuidado ni fuera de lo posible', () => {
    expect(usaGrasa({ ...BASE, grasa: grasa(18) })).toBe(true);
    expect(usaGrasa({ ...BASE, edad: 17, grasa: grasa(18) })).toBe(false);
    expect(usaGrasa({ ...BASE, sinDeficit: true, grasa: grasa(18) })).toBe(false);
    expect(usaGrasa({ ...BASE, grasa: grasa(2) })).toBe(false);
    expect(usaGrasa({ ...BASE, grasa: grasa(70) })).toBe(false);
    expect(usaGrasa({ ...BASE, sexo: 'f', grasa: grasa(6) })).toBe(false);
    expect(usaGrasa({ ...BASE, grasa: null })).toBe(false);
    expect(gastoEnReposo({ ...BASE, edad: 17, grasa: grasa(18) })).toBe(gastoBasal({ ...BASE, edad: 17 }));
  });
});

describe('el gasto de un día, por partes', () => {
  it('la vida diaria va sin el entrenamiento: sentado es el «poco» de siempre', () => {
    expect(FACTORES_DE_VIDA.sentado).toBe(NIVELES.poco);
    expect(FACTORES_DE_VIDA.sentado).toBeLessThan(FACTORES_DE_VIDA.dePie);
    expect(FACTORES_DE_VIDA.dePie).toBeLessThan(FACTORES_DE_VIDA.fisico);
    expect(gastoEstimado({ ...BASE, entreno: null }).total).toBeCloseTo(gastoBasal(BASE) * NIVELES.poco, 6);
  });

  it('el entrenamiento suma lo neto de sus MET: las pesas, lo mismo por hora que una sesión de Ascent', () => {
    expect(kcalDelEntreno(entreno(sesion('fuerza', [1])), 75) * 7).toBeCloseTo(KCAL_POR_KILO_Y_HORA * 75, 6);
    const de = (tipo: Deporte) => kcalDelEntreno(entreno(sesion(tipo, [1, 3, 5])), 74.5);
    expect(de('resistencia')).toBeGreaterThan(de('contacto'));
    expect(de('contacto')).toBeGreaterThan(de('equipo'));
    expect(de('equipo')).toBeGreaterThan(de('fuerza'));
    expect(MET_DEL_DEPORTE.fuerza).toBe(5);
    expect(kcalDelEntreno(null, 74.5)).toBe(0);
    expect(kcalDelEntreno(entreno(), 74.5)).toBe(0);
    // Un día repetido en una sesión cuenta una vez.
    expect(kcalDelEntreno(entreno(sesion('fuerza', [1, 1, 3, 5])), 74.5)).toBeCloseTo(kcalDelEntreno(PESAS, 74.5), 6);
  });

  it('cada día suma lo que se hace ese día, también con dos sesiones; nada de promediar los MET de todos los deportes', () => {
    // Pesas lunes, miércoles y viernes una hora, y correr el lunes a la mañana 45 minutos: el lunes tiene dos sesiones.
    const e = entreno(sesion('fuerza', [1, 3, 5], 19 * 60), sesion('resistencia', [1], 7 * 60, 45));
    const pesas = (MET_DEL_DEPORTE.fuerza - 1) * 70;
    const correr = (MET_DEL_DEPORTE.resistencia - 1) * 70 * 0.75;
    expect(kcalDelDia(e, 1, 70)).toBeCloseTo(pesas + correr, 6);
    expect(kcalDelDia(e, 3, 70)).toBeCloseTo(pesas, 6);
    expect(kcalDelDia(e, 2, 70)).toBe(0);
    expect(kcalDelEntreno(e, 70)).toBeCloseTo((3 * pesas + correr) / 7, 6);
    // Con el promedio de los MET en todos los días daría otra cosa: correr no es lo de los cuatro días.
    const promediado = (((MET_DEL_DEPORTE.fuerza + MET_DEL_DEPORTE.resistencia) / 2 - 1) * 70 * 4) / 7;
    expect(Math.abs(kcalDelEntreno(e, 70) - promediado)).toBeGreaterThan(20);
    expect(sesionesDeUnDia(e, 1).map((x) => x.tipo)).toEqual(['resistencia', 'fuerza']);
    expect(diasConDosSesiones(e)).toEqual([1]);
    expect(diasConDosSesiones(PESAS)).toEqual([]);
  });

  it('el tipo reducido es solo para el horario de los avisos: solo pesas o solo correr son eso; lo demás, mixto', () => {
    expect(tipoDeSesion(['fuerza'])).toBe('fuerza');
    expect(tipoDeSesion(['resistencia'])).toBe('resistencia');
    expect(tipoDeSesion(['equipo'])).toBe('mixta');
    expect(tipoDeSesion(['contacto'])).toBe('mixta');
    expect(tipoDeSesion(['fuerza', 'equipo'])).toBe('mixta');
    expect(tipoDeSesion(['fuerza', 'fuerza'])).toBe('fuerza');
    expect(tipoDeSesion([])).toBeNull();
    // El horario: los días de todas, la hora y la duración de la principal (la de más días).
    const e = entreno(sesion('fuerza', [1, 3, 5], 19 * 60, 60), sesion('equipo', [6], 10 * 60, 90));
    expect(horarioDeLosAvisos(e)).toEqual({ tipo: 'mixta', dias: [1, 3, 5, 6], hora: 19 * 60, minutos: 60 });
    expect(horarioDeLosAvisos(PESAS)).toEqual({ tipo: 'fuerza', dias: [1, 3, 5], hora: 18 * 60, minutos: 60 });
    expect(horarioDeLosAvisos(entreno())).toBeNull();
  });

  it('los partidos, con partidos o choques; la categoría de peso, solo con combate', () => {
    expect(preguntasDelEntreno(['fuerza'])).toEqual({ partidos: false, categoriaDePeso: false });
    expect(preguntasDelEntreno(['fuerza', 'equipo'])).toEqual({ partidos: true, categoriaDePeso: false });
    expect(preguntasDelEntreno(['contacto'])).toEqual({ partidos: true, categoriaDePeso: true });
    expect(preguntasDelEntreno(['resistencia'])).toEqual({ partidos: false, categoriaDePeso: false });
  });

  it('el ejemplo de la galería: 1.680 en reposo, 590 de la vida diaria y 130 de entrenar', () => {
    expect(partesRedondas(gastoEstimado(BASE))).toEqual({ reposo: 1680, vida: 590, entreno: 130, total: 2400 });
  });

  it('las partes de a 10 suman justo el total', () => {
    for (const movimiento of ['sentado', 'dePie', 'fisico'] as const) {
      for (const e of [null, PESAS, entreno(sesion('resistencia', [0, 2], 7 * 60, 45), sesion('equipo', [4, 6], 20 * 60, 90))]) {
        const p = partesRedondas(gastoEstimado({ ...BASE, pesoKg: 81.3, movimiento, entreno: e }));
        expect(p.reposo + p.vida + p.entreno).toBe(p.total);
        expect(p.total % 10).toBe(0);
      }
    }
  });

  it('el nivel de actividad de siempre que más se parece, para la base de hoy', () => {
    expect(actividadEquivalente(gastoEstimado({ ...BASE, entreno: null }))).toBe('poco');
    expect(actividadEquivalente(gastoEstimado({ ...BASE, movimiento: 'dePie', entreno: entreno(sesion('fuerza', [1, 2, 4, 5])) }))).toBe('activo');
    expect(actividadEquivalente(gastoEstimado({ ...BASE, movimiento: 'fisico', entreno: entreno(sesion('resistencia', [1, 2, 3, 4, 5])) }))).toBe('muy');
  });

  it('los pasos de Salud sugieren cuánto se mueve', () => {
    expect(movimientoPorPasos(3800)).toBe('sentado');
    expect(movimientoPorPasos(7400)).toBe('dePie');
    expect(movimientoPorPasos(10000)).toBe('dePie');
    expect(movimientoPorPasos(12500)).toBe('fisico');
    expect(movimientoPorPasos(null)).toBeNull();
    expect(movimientoPorPasos(0)).toBeNull();
  });

  it('con correr o partidos, los pasos del entrenamiento no cuentan dos veces: no pasa de «de pie»', () => {
    // 14.000 pasos por día corriendo cuatro veces por semana: el entrenamiento ya suma esos pasos.
    expect(movimientoPorPasos(14000, ['resistencia'])).toBe('dePie');
    expect(movimientoPorPasos(14000, ['fuerza', 'equipo'])).toBe('dePie');
    expect(movimientoPorPasos(14000, ['fuerza'])).toBe('fisico');
    expect(movimientoPorPasos(3800, ['resistencia'])).toBe('sentado');
  });

  it('el viaje se guarda con el borde de arriba de cada tramo, y entrena con pesas si eligió el gimnasio', () => {
    expect(VIAJES).toEqual([0, 15, 30, 45]);
    expect(entrenaFuerza(PESAS)).toBe(true);
    expect(entrenaFuerza({ tipos: ['equipo', 'fuerza'] })).toBe(true);
    expect(entrenaFuerza({ tipos: ['contacto'] })).toBe(false);
    expect(entrenaFuerza({ tipos: ['resistencia'] })).toBe(false);
    expect(entrenaFuerza(null)).toBe(false);
  });
});

describe('la grasa por figuras', () => {
  it('nueve por sexo, seguidas y de menos a más; se usa el medio de cada una', () => {
    for (const sexo of ['m', 'f'] as const) {
      expect(FIGURAS[sexo]).toHaveLength(9);
      FIGURAS[sexo].forEach(([desde, hasta], i) => {
        expect(hasta).toBeGreaterThan(desde);
        if (i) expect(desde).toBe(FIGURAS[sexo][i - 1][1] + 1);
      });
    }
    expect(grasaDeFigura('m', 3)).toBe(19.5);
    expect(grasaDeFigura('f', 0)).toBe(13.5);
    expect(grasaDeFigura('m', 12)).toBe(42.5);
  });
});

describe('la proteína por nivel', () => {
  const objetivos: ObjetivoDicho[] = ['bajar', 'mantener', 'subir', 'recomponer'];

  it('la recomendada es la de siempre', () => {
    for (const objetivo of ['bajar', 'mantener', 'subir'] as const) {
      expect(Math.round(proteinaDelNivel({ ...BASE, objetivo }))).toBe(macrosPara(2400, 74.5, objetivo).proteina);
    }
  });

  it('de menos a más, y siempre entre 1,2 y 2,2 g por kilo', () => {
    for (const objetivo of objetivos) {
      const g = NIVELES_DE_PROTEINA.map((proteina) => proteinaDelNivel({ ...BASE, objetivo, proteina }));
      expect(g[0]).toBeLessThan(g[1]);
      expect(g[1]).toBeLessThan(g[2]);
      for (const nivel of NIVELES_DE_PROTEINA) {
        expect(PROTEINA_POR_NIVEL[objetivo][nivel]).toBeGreaterThanOrEqual(1.2);
        expect(PROTEINA_POR_NIVEL[objetivo][nivel]).toBeLessThanOrEqual(2.2);
      }
    }
    // Con muy poca grasa, la cuenta por masa magra pasaría el techo: queda en 2,2 g por kilo.
    expect(proteinaDelNivel({ ...BASE, objetivo: 'bajar', proteina: 'alta', grasa: grasa(6) })).toBeCloseTo(2.2 * 74.5, 6);
  });

  it('la recomposición pide más que mantener', () => {
    expect(proteinaDelNivel({ ...BASE, objetivo: 'recomponer' })).toBeGreaterThan(proteinaDelNivel({ ...BASE, objetivo: 'mantener' }));
  });

  it('con la grasa, por la masa magra: más si es muy magro, menos con mucha grasa', () => {
    const sin = proteinaDelNivel({ ...BASE, objetivo: 'mantener' });
    expect(proteinaDelNivel({ ...BASE, objetivo: 'mantener', grasa: grasa(15) })).toBeCloseTo(sin, 6);
    expect(proteinaDelNivel({ ...BASE, objetivo: 'mantener', grasa: grasa(10) })).toBeGreaterThan(sin);
    expect(proteinaDelNivel({ ...BASE, objetivo: 'mantener', grasa: grasa(30) })).toBeLessThan(sin);
    expect(proteinaDelNivel({ ...BASE, sexo: 'f', objetivo: 'mantener', grasa: grasa(25) })).toBeCloseTo(1.6 * 74.5, 6);
  });

  it('sin déficit, bajar y recomponer usan la de mantener', () => {
    expect(objetivoUsado({ objetivo: 'recomponer', sinDeficit: true })).toBe('mantener');
    expect(objetivoUsado({ objetivo: 'bajar', sinDeficit: true })).toBe('mantener');
    expect(objetivoUsado({ objetivo: 'subir', sinDeficit: true })).toBe('subir');
    expect(proteinaDelNivel({ ...BASE, objetivo: 'bajar', sinDeficit: true })).toBe(proteinaDelNivel({ ...BASE, objetivo: 'mantener' }));
  });
});

describe('la recomposición', () => {
  it('se guarda como mantener, con su marca', () => {
    expect(objetivoGuardado('recomponer')).toBe('mantener');
    expect(objetivoGuardado('bajar')).toBe('bajar');
    expect(metaDelCuestionario({ ...BASE, objetivo: 'recomponer' })).toMatchObject({ objetivo: 'mantener', recomponer: true });
    expect(metaDelCuestionario({ ...BASE, objetivo: 'recomponer', sinDeficit: true })).toMatchObject({ objetivo: 'mantener', recomponer: false });
  });

  it('en mantenimiento, salvo con mucha grasa: ahí baja muy despacio', () => {
    const mantener = metaDelCuestionario(BASE).metas.kcal;
    expect(metaDelCuestionario({ ...BASE, objetivo: 'recomponer' }).metas.kcal).toBe(mantener);
    expect(ajusteDeRecomposicion({ ...BASE, grasa: grasa(20) })).toBe(0);
    expect(ajusteDeRecomposicion({ ...BASE, grasa: grasa(28) })).toBeCloseTo(ajusteDiario('bajar', 'suave', 74.5), 6);
    expect(ajusteDeRecomposicion({ ...BASE, sexo: 'f', grasa: grasa(28) })).toBe(0);
    const conGrasa = { ...BASE, objetivo: 'recomponer' as const, grasa: grasa(28) };
    expect(metaDelCuestionario(conGrasa).metas.kcal).toBeLessThan(metaDelCuestionario({ ...conGrasa, objetivo: 'mantener' }).metas.kcal);
  });

  it('sin déficit, nada de bajar, tampoco con mucha grasa', () => {
    expect(ajusteDeRecomposicion({ ...BASE, sinDeficit: true, grasa: grasa(30) })).toBe(0);
  });

  it('recomponer sin pesas trae el aviso: el músculo no crece sin estímulo', () => {
    expect(avisoDeRecomposicion({ ...BASE, objetivo: 'recomponer', entreno: null })).toBe('sinFuerza');
    expect(avisoDeRecomposicion({ ...BASE, objetivo: 'recomponer', entreno: entreno(sesion('resistencia', [1, 3])) })).toBe('sinFuerza');
    expect(avisoDeRecomposicion({ ...BASE, objetivo: 'recomponer' })).toBeNull();
    expect(avisoDeRecomposicion({ ...BASE, objetivo: 'mantener', entreno: null })).toBeNull();
    // Sin déficit no hay recomposición: tampoco aviso.
    expect(avisoDeRecomposicion({ ...BASE, objetivo: 'recomponer', entreno: null, sinDeficit: true })).toBeNull();
  });

  it('lo que el control tiene que seguir: la proteína del nivel y el −0,25 % con mucha grasa', () => {
    expect(eleccionDe({ ...BASE, objetivo: 'recomponer', proteina: 'alta', grasa: grasa(28) })).toEqual({ proteinaPorKg: proteinaDelNivel({ ...BASE, objetivo: 'recomponer', proteina: 'alta', grasa: grasa(28) }) / 74.5, pct: -0.25 });
    expect(eleccionDe({ ...BASE, objetivo: 'recomponer' }).pct).toBeNull();
    expect(eleccionDe({ ...BASE, objetivo: 'bajar', pct: 0.62 }).pct).toBeCloseTo(-0.62, 9);
    expect(eleccionDe({ ...BASE, objetivo: 'subir', pct: 0.3 }).pct).toBeCloseTo(0.3, 9);
    expect(eleccionDe({ ...BASE, objetivo: 'bajar' })).toEqual({ proteinaPorKg: 2, pct: null });
  });
});

describe('la meta de arranque', () => {
  it('el ejemplo de la galería: 2.400 kcal, 119 g de proteína, 319 de carbohidratos y 72 de grasas', () => {
    expect(metaDelCuestionario(BASE)).toMatchObject({ metas: { kcal: 2400, proteina: 119, carbohidratos: 319, grasas: 72 }, objetivo: 'mantener', recomponer: false });
  });

  it('bajar al ritmo recomendado es medio por ciento del peso por semana', () => {
    expect(metaDelCuestionario({ ...BASE, objetivo: 'bajar' }).metas.kcal).toBe(1990);
    expect(metaDelCuestionario({ ...BASE, objetivo: 'bajar' }).metas.proteina).toBe(149);
  });

  it('con una fecha, el ritmo que pide; antes de los 18, bajando, nunca más que el recomendado', () => {
    expect(metaDelCuestionario({ ...BASE, objetivo: 'bajar', pct: 0.75 }).metas.kcal).toBe(1780);
    const menor = { ...BASE, edad: 17, objetivo: 'bajar' as const };
    expect(metaDelCuestionario({ ...menor, pct: 0.9 }).metas.kcal).toBe(metaDelCuestionario(menor).metas.kcal);
    expect(metaDelCuestionario({ ...menor, ritmo: 'rapido' }).metas.kcal).toBe(metaDelCuestionario(menor).metas.kcal);
    expect(metaDelCuestionario({ ...BASE, objetivo: 'subir', pct: 0.25 }).metas.kcal).toBe(metaDelCuestionario({ ...BASE, objetivo: 'subir' }).metas.kcal);
  });

  it('el ritmo de la fecha que usa la meta: el plan que se muestra es el mismo', () => {
    // 17 años, de 80 a 72 kg en 70 días: la fecha pide el 1 % por semana y la meta usa el 0,5 % (0,4 kg).
    const menor: Respuestas = { edad: 17, sexo: 'f', alturaCm: 168, pesoKg: 80, movimiento: 'sentado', entreno: null, objetivo: 'bajar', ritmo: 'recomendado', pct: 1 };
    expect(pctDelPlan(menor)).toBe(0.5);
    const deficit = gastoEstimado(menor).total - metaDelCuestionario(menor).metas.kcal;
    expect(Math.abs(deficit - kcalPorDia(0.4))).toBeLessThanOrEqual(5);
    expect(pctDelPlan({ ...menor, edad: 18 })).toBe(1);
    expect(pctDelPlan({ ...menor, objetivo: 'subir', pct: 0.4 })).toBe(0.4);
    expect(pctDelPlan({ ...menor, pct: null })).toBeNull();
    expect(pctDelPlan({ ...menor, sinDeficit: true })).toBeNull();
  });

  it('subiendo, una fecha tampoco pide más que el borde de lo exigente (el 0,5 %)', () => {
    // De 60 a 78 kg en una semana: la fecha pide un 30 % por semana, unas 22.000 kcal por día.
    const apurado: Respuestas = { edad: 30, sexo: 'm', alturaCm: 175, pesoKg: 60, movimiento: 'sentado', entreno: null, objetivo: 'subir', ritmo: 'recomendado', pct: 30 };
    expect(pctDelPlan(apurado)).toBe(bordeDe('subir', 'exigente', 60));
    const superavit = metaDelCuestionario(apurado).metas.kcal - gastoEstimado(apurado).total;
    expect(Math.abs(superavit - kcalPorDia(0.3))).toBeLessThanOrEqual(5);
  });

  it('una fecha que pide el 2 % por semana: la meta usa el borde de lo exigente y el plan llega más tarde', () => {
    const conFecha: Respuestas = { ...BASE, objetivo: 'bajar', pct: 2 };
    expect(pctDelPlan(conFecha)).toBe(1);
    const deficit = gastoEstimado(conFecha).total - metaDelCuestionario(conFecha).metas.kcal;
    expect(Math.abs(deficit - kcalPorDia(0.745))).toBeLessThanOrEqual(5);
    // El plan: la fecha pedida (de 74,5 a 66,5 kg en cuatro semanas, el 2,7 %) se corre a la del 1 %.
    const e = { hoy: '2026-10-29', pesoKg: 74.5, pesoMeta: 66.5, sexo: 'm' as const, edad: 29, gasto: 2400, entrenaFuerza: true };
    const pedida = plazoConFecha(e, sumarDias(e.hoy, 28))!;
    const usado = pctDelPlan({ ...conFecha, pct: pedida.pct })!;
    expect(usado).toBe(1);
    expect(plazoConRitmo(e, usado)!.fecha > pedida.fecha).toBe(true);
    // Con 150 kg, el borde es el de las 1.000 kcal por día: un 0,61 %.
    expect(pctDelPlan({ ...conFecha, pesoKg: 150 })).toBeCloseTo(bordeDe('bajar', 'exigente', 150), 9);
    expect(pctDelPlan({ ...conFecha, pesoKg: 150 })).toBeCloseTo(((1000 * 7) / 7700 / 150) * 100, 9);
  });

  it('sin déficit, bajar queda en mantener', () => {
    expect(metaDelCuestionario({ ...BASE, objetivo: 'bajar', sinDeficit: true }).metas.kcal).toBe(metaDelCuestionario(BASE).metas.kcal);
  });

  it('sin déficit, keto no: queda la equilibrada', () => {
    const sin = { ...BASE, sinDeficit: true };
    expect(metaDelCuestionario({ ...sin, estilo: 'keto' }).metas.carbohidratos).toBeGreaterThan(30);
    expect(metaDelCuestionario({ ...sin, estilo: 'keto' }).metas).toEqual(metaDelCuestionario(sin).metas);
  });

  it('nunca baja del piso de calorías', () => {
    const chica: Respuestas = { ...BASE, sexo: 'f', edad: 60, alturaCm: 150, pesoKg: 48, entreno: null, objetivo: 'bajar', ritmo: 'rapido' };
    expect(metaDelCuestionario(chica).metas.kcal).toBe(pisoDe('f'));
  });

  it('el estilo reparte como siempre, y la grasa cambia el gasto', () => {
    expect(metaDelCuestionario({ ...BASE, estilo: 'keto' }).metas.carbohidratos).toBe(30);
    expect(metaDelCuestionario({ ...BASE, grasa: grasa(12) }).gasto.conGrasa).toBe(true);
    expect(metaDelCuestionario({ ...BASE, grasa: grasa(12) }).gasto.reposo).toBeGreaterThan(gastoBasal(BASE));
  });

  it('subiendo, el ritmo que se propone baja con los años de pesas', () => {
    expect(ritmoSugerido('subir', 'principiante')).toBe('recomendado');
    expect(ritmoSugerido('subir', 'intermedio')).toBe('recomendado');
    expect(ritmoSugerido('subir', 'avanzado')).toBe('suave');
    expect(ritmoSugerido('bajar', 'avanzado')).toBe('recomendado');
    expect(ritmoSugerido('subir', null)).toBe('recomendado');
  });
});

describe('el peso meta', () => {
  it('un 5 % menos o más, de a medio kilo', () => {
    expect(pesoMetaSugerido(78.4, 176, 'bajar')).toBe(74.5);
    expect(pesoMetaSugerido(78.4, 176, 'subir')).toBe(82.5);
    expect(rangoDelPesoMeta(78.4, 176, 'bajar')).toEqual([57.5, 77]);
    expect(rangoDelPesoMeta(78.4, 176, 'subir')).toEqual([79.5, 101.5]);
  });

  it('nunca debajo de un IMC de 18,5; sin lugar para bajar, no hay peso meta', () => {
    expect(pesoMetaSugerido(56.5, 172, 'bajar')).toBeGreaterThanOrEqual(pesoMinimoSano(172));
    expect(pesoMetaSugerido(56.5, 172, 'bajar')).toBe(55);
    expect(rangoDelPesoMeta(55.5, 172, 'bajar')).toBeNull();
    expect(pesoMetaSugerido(55.5, 172, 'bajar')).toBeNull();
  });
});

describe('los pasos de Salud', () => {
  it('el promedio es de los días con pasos, y con menos de tres no se sugiere nada', () => {
    expect(promedioDePasos([8000, null, 6000, 0, 7000, undefined])).toBe(7000);
    expect(promedioDePasos([8000, 6000])).toBeNull();
    expect(promedioDePasos([])).toBeNull();
    expect(movimientoPorPasos(promedioDePasos([4000, 4500, 3900]))).toBe('sentado');
    expect(movimientoPorPasos(promedioDePasos([12000, 11000, 13000]), ['resistencia'])).toBe('dePie');
  });
});

describe('Perfil › Entrenamiento, con un cambio', () => {
  // Pesas lunes y miércoles a las 18:00 y el partido el sábado a las 16:00, como sale del cuestionario.
  const DICHO: EntrenoDicho = {
    tipos: ['fuerza', 'equipo'], viaje: 15, partidos: { dia: 6, hora: 960 },
    sesiones: [{ tipo: 'fuerza', dias: [1, 3], hora: 1080, minutos: 60 }, { tipo: 'equipo', dias: [6], hora: 960, minutos: 90 }],
  };
  const guardado = entrenoParaGuardar(DICHO)!;
  const DE_ANTES: Entreno = { dias: [1, 3, 5], hora: 1140, minutos: 60, tipo: 'fuerza' };

  it('los deportes que se ven: los del cuestionario o el del tipo de antes', () => {
    expect(deportesDePerfil(guardado)).toEqual(['fuerza', 'equipo']);
    expect(deportesDePerfil({ tipo: 'fuerza' })).toEqual(['fuerza']);
    expect(deportesDePerfil({ tipo: 'resistencia' })).toEqual(['resistencia']);
    expect(deportesDePerfil({ tipo: 'mixta' })).toEqual(['equipo']);
  });

  it('las sesiones acompañan al horario, y los consejos del deporte siguen valiendo', () => {
    // Un día más va a la sesión principal (las pesas); la hora y la duración son las suyas.
    const conViernes = entrenoConCambios(guardado, { dias: [1, 3, 5, 6] });
    expect(conViernes).toMatchObject({ dias: [1, 3, 5, 6], hora: 1080, minutos: 60, tipo: 'mixta' });
    expect(conViernes.sesiones).toEqual([{ tipo: 'fuerza', dias: [1, 3, 5], hora: 1080, minutos: 60 }, { tipo: 'equipo', dias: [6], hora: 960, minutos: 90 }]);
    expect(deportesDe(conViernes)?.sesiones).toEqual(conViernes.sesiones);
    // Sacar el sábado lo saca de la sesión que lo tenía.
    const sinSabado = entrenoConCambios(guardado, { dias: [1, 3] });
    expect(sinSabado.dias).toEqual([1, 3]);
    expect(sinSabado.sesiones?.[1]).toEqual({ tipo: 'equipo', dias: [], hora: 960, minutos: 90 });
    const otraHora = entrenoConCambios(guardado, { hora: 1110, minutos: 90 });
    expect(otraHora).toMatchObject({ hora: 1110, minutos: 90, dias: [1, 3, 6] });
    expect(otraHora.sesiones?.[0]).toEqual({ tipo: 'fuerza', dias: [1, 3], hora: 1110, minutos: 90 });
    expect(deportesDe(otraHora)).not.toBeNull();
    // Sin días se guarda igual: al elegir otro vuelve con su hora.
    const sinDias = entrenoConCambios(guardado, { dias: [] });
    expect(sinDias).toMatchObject({ dias: [], hora: 1080, tipos: ['fuerza', 'equipo'] });
    expect(entrenoConCambios(sinDias, { dias: [2] })).toMatchObject({ dias: [2], hora: 1080, minutos: 60 });
  });

  it('un deporte nuevo entra con el horario que se ve; el que se saca se lleva su sesión y lo que era solo suyo', () => {
    const conCorrer = entrenoConCambios(guardado, { tipos: ['resistencia', 'fuerza', 'equipo'] });
    expect(conCorrer.tipos).toEqual(['fuerza', 'equipo', 'resistencia']);
    expect(conCorrer.sesiones?.[2]).toEqual({ tipo: 'resistencia', dias: [1, 3, 6], hora: 1080, minutos: 60 });
    expect(conCorrer).toMatchObject({ dias: [1, 3, 6], hora: 1080, minutos: 60, tipo: 'mixta', partidos: { dia: 6, hora: 960 } });
    const soloPesas = entrenoConCambios(guardado, { tipos: ['fuerza'] });
    expect(soloPesas).toMatchObject({ tipos: ['fuerza'], tipo: 'fuerza', dias: [1, 3], partidos: null, categoriaDePeso: null, viaje: 15 });
    expect(soloPesas.sesiones).toEqual([{ tipo: 'fuerza', dias: [1, 3], hora: 1080, minutos: 60 }]);
    // Sin ninguno no cambia: al menos un deporte.
    expect(entrenoConCambios(guardado, { tipos: [] }).tipos).toEqual(['fuerza', 'equipo']);
  });

  it('el horario de antes (un tipo, sin deportes) pasa a tener su deporte y su sesión', () => {
    const e = entrenoConCambios(DE_ANTES, { viaje: 30 });
    expect(e).toEqual({ dias: [1, 3, 5], hora: 1140, minutos: 60, tipo: 'fuerza', viaje: 30, tipos: ['fuerza'], sesiones: [{ tipo: 'fuerza', dias: [1, 3, 5], hora: 1140, minutos: 60 }], partidos: null, categoriaDePeso: null });
    expect(entrenoConCambios(DE_ANTES, { tipos: ['fuerza', 'contacto'] })).toMatchObject({ tipo: 'mixta', tipos: ['fuerza', 'contacto'], dias: [1, 3, 5] });
  });

  it('el partido, la carrera y la categoría de peso quedan solo con su deporte', () => {
    const carrera = { fecha: '2026-11-28', minutos: 120 };
    // Sin correr, bici o nadar, la carrera no se guarda.
    expect(entrenoConCambios(guardado, { carrera }).carrera).toBeUndefined();
    const corre = entrenoConCambios(entrenoConCambios(guardado, { tipos: ['fuerza', 'equipo', 'resistencia'] }), { carrera });
    expect(corre.carrera).toEqual(carrera);
    expect(entrenoConCambios(corre, { carrera: null }).carrera).toBeUndefined();
    expect(entrenoConCambios(corre, { tipos: ['fuerza', 'equipo'] }).carrera).toBeUndefined();
    // El partido se puede apagar y cambiar; la categoría de peso es de combate.
    expect(entrenoConCambios(guardado, { partidos: null }).partidos).toBeNull();
    expect(entrenoConCambios(guardado, { partidos: { dia: 0, hora: null } }).partidos).toEqual({ dia: 0, hora: null });
    expect(entrenoConCambios(guardado, { categoriaDePeso: true }).categoriaDePeso).toBeNull();
    const pelea = entrenoConCambios(guardado, { tipos: ['fuerza', 'contacto'] });
    expect(entrenoConCambios(pelea, { categoriaDePeso: true }).categoriaDePeso).toBe(true);
  });
});

describe('lo que queda guardado', () => {
  const pesasYFutbol: EntrenoDicho = {
    tipos: ['fuerza', 'equipo'],
    sesiones: [{ tipo: 'fuerza', dias: [1, 3, 5], hora: 18 * 60, minutos: 60 }, { tipo: 'equipo', dias: [6], hora: 16 * 60, minutos: 90 }],
    viaje: 15,
    partidos: { dia: 6, hora: 16 * 60 },
    categoriaDePeso: null,
  };

  it('el entreno guarda el horario de los avisos y, al lado, los deportes; los consejos los leen igual', () => {
    const g = entrenoParaGuardar(pesasYFutbol)!;
    expect(g).toMatchObject({ tipo: 'mixta', dias: [1, 3, 5, 6], hora: 18 * 60, minutos: 60, viaje: 15, tipos: ['fuerza', 'equipo'] });
    expect(deportesDe(g)).toEqual({ tipos: ['fuerza', 'equipo'], sesiones: pesasYFutbol.sesiones, partidos: { dia: 6, hora: 16 * 60 } });
    expect(entrenoParaGuardar(null)).toBeNull();
  });

  it('si el horario se cambió a mano en Perfil, vale el de Perfil; «mixta» sola no dice qué deporte es', () => {
    const g = entrenoParaGuardar(pesasYFutbol)!;
    expect(deportesDe({ ...g, hora: 7 * 60 })).toBeNull();
    const soloPesas = entrenoParaGuardar({ ...pesasYFutbol, tipos: ['fuerza'], sesiones: [pesasYFutbol.sesiones[0]], partidos: null })!;
    expect(deportesDe({ ...soloPesas, dias: [2, 4] })).toEqual({ tipos: ['fuerza'], sesiones: [{ tipo: 'fuerza', dias: [2, 4], hora: 18 * 60, minutos: 60 }], partidos: null });
    expect(deportesDe({ dias: [1], hora: 600, minutos: 60, tipo: 'resistencia' })?.tipos).toEqual(['resistencia']);
    expect(deportesDe({ dias: [], hora: 600, minutos: 60, tipo: 'fuerza' })).toBeNull();
  });

  it('las respuestas se leen como se guardaron, y lo que no se entiende queda afuera', () => {
    const r: RespuestasGuardadas = {
      movimiento: 'dePie', grasa: { como: 'cinta', pct: 21.5 }, experiencia: 'intermedio', despues: 'musculo', proteina: 'alta', recomponer: false,
      fecha: '2027-01-04', eleccion: { proteinaPorKg: 2.2, pct: -0.6 }, horarios: { desayuno: 450, almuerzo: 780, merienda: null, cena: 1260 },
      sueno: { despertar: 420, acostarse: 1380, finDeSemana: 'tarde' }, salud: true,
    };
    expect(respuestasDe(JSON.parse(JSON.stringify(r)))).toEqual(r);
    for (const despues of ['grasa', 'recomponer'] as const) expect(respuestasDe({ ...r, despues })?.despues).toBe(despues);
    expect(respuestasDe({ ...r, despues: 'volar' })?.despues).toBeNull();
    expect(respuestasDe({ movimiento: 'volar' })).toBeNull();
    expect(respuestasDe(null)).toBeNull();
    expect(respuestasDe({ movimiento: 'sentado', grasa: { como: 'adivinada', pct: 20 }, proteina: 'muchisima', horarios: { cena: 3000 }, sueno: { despertar: 400 } })).toEqual({
      movimiento: 'sentado', grasa: null, experiencia: null, despues: null, proteina: 'recomendada', recomponer: false, fecha: null,
      eleccion: { proteinaPorKg: null, pct: null }, horarios: { desayuno: null, almuerzo: null, merienda: null, cena: null }, sueno: null, salud: false,
    });
  });
});

describe('cuando llegues, ¿qué sigue?', () => {
  // 178 cm: el peso sano mínimo es 58,7 kg.
  const bajando = { objetivo: 'bajar' as const, pesoMeta: 76, alturaCm: 178 };

  it('bajando o subiendo, las cinco', () => {
    expect(opcionesDeLoQueSigue(bajando)).toEqual(['mantener', 'grasa', 'recomponer', 'musculo', 'despues']);
    expect(opcionesDeLoQueSigue({ ...bajando, objetivo: 'subir', pesoMeta: 86 })).toEqual(['mantener', 'grasa', 'recomponer', 'musculo', 'despues']);
  });

  it('sin déficit, ni perder grasa ni recomponer', () => {
    expect(opcionesDeLoQueSigue({ ...bajando, objetivo: 'subir', sinDeficit: true })).toEqual(['mantener', 'musculo', 'despues']);
  });

  it('bajando, perder grasa solo si la meta queda a 2 kg o más del peso sano mínimo', () => {
    const minimo = pesoMinimoSano(178);
    expect(opcionesDeLoQueSigue({ ...bajando, pesoMeta: minimo + 1.5 })).not.toContain('grasa');
    expect(opcionesDeLoQueSigue({ ...bajando, pesoMeta: minimo + 2 })).toContain('grasa');
    // Subiendo, la meta está lejos del mínimo: se puede.
    expect(opcionesDeLoQueSigue({ ...bajando, objetivo: 'subir', pesoMeta: minimo + 1 })).toContain('grasa');
  });

  it('si lo elegido ya no se puede, mantener; lo que necesita pesas', () => {
    expect(loQueSigue(bajando, 'recomponer')).toBe('recomponer');
    expect(loQueSigue({ ...bajando, sinDeficit: true }, 'recomponer')).toBe('mantener');
    expect(loQueSigue({ ...bajando, pesoMeta: 59 }, 'grasa')).toBe('mantener');
    expect(PIDEN_PESAS).toEqual(['grasa', 'recomponer', 'musculo']);
  });
});

describe('al llegar al peso meta', () => {
  // Bajando de 82 a 76 kg con 178 cm: el peso sano mínimo es 58,7 kg.
  const plan: EntradaDeLaLlegada = { hoy: '2026-11-18', guardada: null, objetivo: 'bajar', pesoMeta: 76, nivel: 77, pesoInicial: 82, despues: 'grasa', alturaCm: 178 };
  const llegada = (x: Partial<Llegada> = {}): Llegada => ({ objetivo: 'bajar', pesoMeta: 76, fecha: '2026-11-18', despues: 'grasa', piso: null, aplicada: null, soltada: false, ...x });

  it('llega a medio kilo de la meta o pasándola, con la tendencia sin atraso; el día queda fijo', () => {
    expect(llegadaDeHoy(plan)).toBeNull();
    expect(llegadaDeHoy({ ...plan, nivel: 76.5 })).toEqual(llegada());
    expect(llegadaDeHoy({ ...plan, nivel: 75 })).toEqual(llegada());
    expect(llegadaDeHoy({ ...plan, objetivo: 'subir', pesoMeta: 86, pesoInicial: 80, nivel: 85.6 })).toEqual(llegada({ objetivo: 'subir', pesoMeta: 86 }));
    // Si el peso rebota, no vuelve atrás: vale la de ese día.
    const guardada = llegada({ fecha: '2026-11-10' });
    expect(llegadaDeHoy({ ...plan, guardada, nivel: 77.5 })).toBe(guardada);
  });

  it('no llega si la meta ya estaba pasada al empezar, sin peso meta, manteniendo ni sin peso', () => {
    expect(llegadaDeHoy({ ...plan, nivel: 75, pesoInicial: 75.5 })).toBeNull();
    expect(llegadaDeHoy({ ...plan, nivel: 75, pesoMeta: null })).toBeNull();
    expect(llegadaDeHoy({ ...plan, nivel: 75, objetivo: 'mantener' })).toBeNull();
    expect(llegadaDeHoy({ ...plan, nivel: null })).toBeNull();
  });

  it('lo que sigue es lo dicho, si se puede; sin decirlo, Moss pregunta', () => {
    expect(llegadaDeHoy({ ...plan, nivel: 76, despues: null })?.despues).toBe('despues');
    expect(llegadaDeHoy({ ...plan, nivel: 76, despues: 'recomponer', sinDeficit: true })?.despues).toBe('mantener');
    expect(llegadaDeHoy({ ...plan, nivel: 60, pesoMeta: 60, despues: 'grasa' })?.despues).toBe('mantener');
  });

  it('soltada (cambió el plan a mano): con el mismo plan no vuelve a llegar; con otro, sí', () => {
    const soltada = llegada({ fecha: '2026-11-01', soltada: true });
    expect(llegadaDeHoy({ ...plan, guardada: soltada, nivel: 75 })).toBe(soltada);
    expect(llegadaDeHoy({ ...plan, guardada: soltada, pesoMeta: 75.5, nivel: 75 })).toEqual(llegada({ pesoMeta: 75.5 }));
    expect(etapaDelPlan(soltada, '2026-11-18')).toEqual({ cual: 'haciaLaMeta' });
  });

  it('las etapas: dos semanas de mantenimiento y lo que sigue, o la pregunta', () => {
    const l = llegada({ fecha: '2026-11-01' });
    expect(etapaDelPlan(null, '2026-11-18')).toEqual({ cual: 'haciaLaMeta' });
    expect(etapaDelPlan(l, '2026-11-01')).toEqual({ cual: 'mantenimiento', hasta: '2026-11-15', luego: 'grasa' });
    expect(etapaDelPlan(l, '2026-11-14')).toMatchObject({ cual: 'mantenimiento' });
    expect(etapaDelPlan(l, '2026-11-15')).toEqual({ cual: 'sigue', que: 'grasa', piso: false });
    expect(etapaDelPlan({ ...l, despues: 'despues' }, '2026-11-15')).toEqual({ cual: 'pregunta' });
    expect(claveDeEtapa(etapaDelPlan(l, '2026-11-01'))).toBe('mantenimiento');
    expect(claveDeEtapa(etapaDelPlan(l, '2026-11-20'))).toBe('grasa');
    expect(claveDeEtapa({ cual: 'haciaLaMeta' })).toBeNull();
  });

  it('perdiendo grasa, al llegar al peso sano mínimo queda en mantener, y ese día también queda fijo', () => {
    const l = llegada({ fecha: '2026-10-01', pesoMeta: 61 });
    const minimo = pesoMinimoSano(178);
    // En el mantenimiento todavía no cuenta.
    expect(llegadaDeHoy({ ...plan, hoy: '2026-10-05', guardada: l, nivel: minimo })).toBe(l);
    expect(llegadaDeHoy({ ...plan, guardada: l, nivel: minimo + 1 })).toBe(l);
    const conPiso = llegadaDeHoy({ ...plan, guardada: l, nivel: minimo + 0.4 })!;
    expect(conPiso.piso).toBe('2026-11-18');
    expect(etapaDelPlan(conPiso, '2026-11-18')).toEqual({ cual: 'sigue', que: 'mantener', piso: true });
    expect(llegadaDeHoy({ ...plan, hoy: '2026-11-25', guardada: conPiso, nivel: minimo + 2 })).toBe(conPiso);
  });

  it('lo que toca en cada etapa', () => {
    const r = { proteina: 'recomendada' as const, experiencia: 'avanzado' as const, pesas: true };
    const mantener = { objetivo: 'mantener', ritmo: null, recomponer: false, eleccion: { pct: null, proteinaPorKg: PROTEINA_POR_NIVEL.mantener.recomendada }, sinPesoMeta: false };
    expect(loQueToca({ cual: 'haciaLaMeta' }, r)).toBeNull();
    expect(loQueToca({ cual: 'mantenimiento', hasta: '2026-11-15', luego: 'musculo' }, r)).toEqual(mantener);
    expect(loQueToca({ cual: 'pregunta' }, r)).toEqual(mantener);
    expect(loQueToca({ cual: 'sigue', que: 'mantener', piso: false }, r)).toEqual(mantener);
    expect(loQueToca({ cual: 'sigue', que: 'mantener', piso: true }, r)).toEqual(mantener);
    // Perder grasa: el ritmo suave, 0,25 % por semana, con la proteína alta.
    expect(loQueToca({ cual: 'sigue', que: 'grasa', piso: false }, r)).toEqual({ objetivo: 'bajar', ritmo: 'suave', recomponer: false, eleccion: { pct: -0.25, proteinaPorKg: 2.2 }, sinPesoMeta: true });
    expect(loQueToca({ cual: 'sigue', que: 'recomponer', piso: false }, r)).toEqual({ ...mantener, recomponer: true, eleccion: { pct: null, proteinaPorKg: PROTEINA_POR_NIVEL.recomponer.recomendada } });
    // Ganar músculo: el ritmo sugerido, más lento con años de pesas; sin pesas, el de fábrica.
    expect(loQueToca({ cual: 'sigue', que: 'musculo', piso: false }, r)).toEqual({ objetivo: 'subir', ritmo: 'suave', recomponer: false, eleccion: { pct: 0.1, proteinaPorKg: PROTEINA_POR_NIVEL.subir.recomendada }, sinPesoMeta: true });
    expect(loQueToca({ cual: 'sigue', que: 'musculo', piso: false }, { ...r, pesas: false })).toMatchObject({ ritmo: 'recomendado', eleccion: { pct: 0.25 } });
    expect(loQueToca({ cual: 'pregunta' }, { pesas: false, proteina: 'alta' })?.eleccion.proteinaPorKg).toBe(PROTEINA_POR_NIVEL.mantener.alta);
  });

  it('lo guardado, si tiene forma', () => {
    expect(llegadaDe(JSON.parse(JSON.stringify(llegada({ aplicada: 'grasa', piso: '2026-12-01' }))))).toEqual(llegada({ aplicada: 'grasa', piso: '2026-12-01' }));
    expect(llegadaDe({ ...llegada(), objetivo: 'mantener' })).toBeNull();
    expect(llegadaDe({ ...llegada(), fecha: 'ayer' })).toBeNull();
    expect(llegadaDe({ ...llegada(), aplicada: 'otra' })?.aplicada).toBeNull();
    expect(llegadaDe(null)).toBeNull();
  });
});
