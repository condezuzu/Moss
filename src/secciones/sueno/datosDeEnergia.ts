// Tu energía de ahora con lo del almacén (spec/entreno.md 5.13): arma lo que piden energiaDeEstosDias y
// energiaDeAhora (src/dominio/energia.ts) con el sueño, lo anotado estos días y hoy, y la hora. Sin Ascent
// es la de tu día: sin la sesión ni los músculos. Con Ascent vinculada, la capa del gimnasio: el titular de hoy
// de su sección (los músculos) y su sesión. La usan Sueño (la tarjeta) e Inicio (el botón).

import { reglasDeCuidados, type Estado } from '@/almacen/almacen';
import { comidasHabituales, cuenta, horasParaComerAntes, ideaParaAntes, type Principal } from '@/dominio/alrededorDelEntreno';
import { horaDeReloj, horasDeSueno } from '@/dominio/avisos';
import type { Comida } from '@/dominio/comidas';
import { apagaLinea } from '@/dominio/cuidados';
import { DESPUES_DE_ENTRENAR, energiaDeAhora, energiaDeEstosDias, type EnergiaDeAhora } from '@/dominio/energia';
import { minutosEnElDia, sumarDias } from '@/dominio/fechas';
import { comidasDelPlan, REPARTO } from '@/dominio/plan';
import { diaCompleto, vigentes } from '@/dominio/registros';
import { DESPERTO_ANTES, estadoDeLaNoche, NOCHE_CORTA, nochesCortasSeguidas } from '@/dominio/rendimiento';
import { habitualDe } from '@/dominio/sinReloj';
import { cuentaParaLaDeuda, deudaDeSueno, juicioDeLaDeuda, redondearDeuda, ultimasNoches } from '@/dominio/sueno';
import { horasDeComida, suenoDelDia } from '@/recordatorios/programar';
import type { TitularParaAfuera } from '../ascent/titularDeHoy';
import { metaDelDia } from '../comida/datos';
import { noComeHoy, sesionesDeHoy } from '../comida/sesiones';
import type { Sueno } from '../persona';
import { entrenoDelDia } from './entrenoDelDia';

export type ComidaDelDia = { comida: Comida; hora: number; anotada: boolean };
/** Cómo se dicen los músculos: cargados o listos, o, sin sesión por delante, si ya entrenaste o descansas. */
export type ComoMusculos = 'cargados' | 'listos' | 'entrenaste' | 'descanso';

export type DatosDeEnergia = {
  /** Con Ascent vinculada, el titular de hoy de su sección; sin vincular, null. */
  ascent: TitularParaAfuera | null;
  comoMusculos: ComoMusculos | null;
  /** La energía de ahora; sin el sueño ni la comida de estos días, null («Tu energía» con cómo verla). */
  dia: EnergiaDeAhora | null;
  /** Ahora, despertarte y la cama de esta noche, en minutos desde la medianoche del día de Moss. */
  ahora: number;
  despertar: number | null;
  cama: number | null;
  /** Las comidas de siempre, con su hora y si ya se anotaron hoy: para la tira del día. */
  comidas: ComidaDelDia[];
  /** Esta noche, como la dicen los avisos: la hora de ir a la cama y la de despertarte. */
  noche: { hora: string; despertar: string; cama: string } | null;
  /** Lo dormido anoche, lo que necesitas y la deuda como se dice (a la media hora), para explicar el sueño. */
  dormido: number | null;
  necesidad: number;
  deuda: number | null;
  /** Con comer antes de entrenar: algo que sueles comer (ideaParaAntes); sin eso, null. */
  idea: string | null;
};

/** Tu energía de ahora; sin cuestionario, null (no hay con qué). `grasaPct`: la de la cinta, como en «Entrenamiento intenso». */
export function energiaDeHoy(e: Estado, s: Sueno, ahora: Date, ascent: TitularParaAfuera | null = null, grasaPct: number | null = null): DatosDeEnergia | null {
  if (!e.perfil) return null;
  const hoy = e.hoy;
  // Con Ascent, entrenas hoy solo si queda una sesión por hacer: no el día de descanso ni después de entrenar.
  const entrenaHoy = !!ascent && ascent.que !== 'hecha' && ascent.que !== 'descanso' && ascent.que !== 'sinHorario';
  const pesoKg = e.pesos[e.pesos.length - 1]?.kg ?? null;
  // Las noches de ejemplo no son tuyas: no cuentan. Las que no cuentan para la deuda tampoco (la de un aparato poco segura).
  const noches = s.deEjemplo ? [] : s.noches.filter(cuentaParaLaDeuda);
  const anoche = noches.find((n) => n.clave === hoy) ?? null;
  // Despertarte una hora antes de lo de siempre también es una noche corta, como en Ascent (vista.ts).
  const habitual = anoche ? habitualDe(noches, hoy) : null;
  const despertoAntes = anoche && habitual && anoche.despertar < habitual.despertar ? habitual.despertar - anoche.despertar : null;
  const dos = ultimasNoches(noches, hoy, 14);
  const d = deudaDeSueno(dos, s.necesidad);
  const tres = dos.slice(-3).flatMap((n) => (n ? [n.dormido] : []));
  const sueno = noches.length
    ? {
        anoche: anoche ? estadoDeLaNoche({ dormido: anoche.dormido, necesidad: s.necesidad, despertoAntes }) : null,
        // Como «temprano» en Ascent (palabras.ts): corta por despertarte antes, no por las horas.
        temprano: !!anoche && anoche.dormido > NOCHE_CORTA && (despertoAntes ?? 0) >= DESPERTO_ANTES,
        seguidas: nochesCortasSeguidas(tres),
        deuda: d ? juicioDeLaDeuda(d) : null,
      }
    : null;

  const registros = vigentes(e.registros.values()).filter((r) => !r.planificado);
  const completo = diaCompleto(e.registros.values(), hoy, e.desayunos);
  const dias = Array.from({ length: 7 }, (_, i) => {
    const dia = sumarDias(hoy, -(i + 1));
    const delDia = registros.filter((r) => r.dia === dia);
    return {
      dia,
      kcal: delDia.reduce((t, r) => t + r.valores.kcal, 0),
      entreno: pesoKg ? entrenoDelDia(e, dia, pesoKg) : 0,
      completo: completo(dia),
      meta: metaDelDia(e, dia)?.kcal,
    };
  });
  const deEstosDias = pesoKg
    ? energiaDeEstosDias({
        hoy, sexo: e.perfil.sexo, objetivo: e.perfil.objetivo, pesoKg, alturaCm: e.perfil.alturaCm, grasaPct, dias, entrenaHoy,
      })
    : null;

  const ahoraMin = minutosEnElDia(ahora, hoy);
  // La noche como la dicen los avisos, con el despertar real de hoy: despertarte tarde la corre.
  const avisos = suenoDelDia(e);
  const horas = avisos ? horasDeSueno(hoy, avisos) : null;
  // Con la noche de anoche, la hora en que te despertaste de verdad; si no, la que supo Moss o, mientras no la sabe,
  // la de siempre (con el despertar real sin saber, horasDeSueno no da ninguna).
  const despertar = anoche ? anoche.despertar - 6 * 60
    : (horas?.despertar ?? (avisos ? horasDeSueno(hoy, { ...avisos, despertarReal: undefined }).despertar : null));
  const cama = horas?.acostarse ?? null;
  const n = comidasHabituales(e.registros.values(), hoy, e.respuestas?.horarios);
  const deSiempre = horasDeComida(e);
  const deHoy = registros.filter((r) => r.dia === hoy);
  const comidas = comidasDelPlan(n).map((c) => ({ comida: c, hora: deSiempre(c), parte: REPARTO[n][c] ?? 0, anotada: deHoy.some((r) => r.comida === c) }));
  const meta = metaDelDia(e, hoy)?.kcal ?? 0;
  const ultima = deHoy.length ? Math.max(...deHoy.map((r) => minutosEnElDia(new Date(r.momento), hoy))) : null;
  // Comer antes, con la regla de Comida y del aviso: cada comida anotada a su hora y las que faltan, a la de siempre.
  const anotado: Partial<Record<Comida, { hora: number }>> = {};
  for (const r of deHoy) {
    const hora = minutosEnElDia(new Date(r.momento), hoy);
    const antes = anotado[r.comida]?.hora;
    anotado[r.comida] = { hora: antes === undefined ? hora : r.comida === 'snack' ? Math.max(antes, hora) : Math.min(antes, hora) };
  }
  const principales: Principal[] = ['desayuno', 'almuerzo', 'merienda', 'cena'];
  // Comer antes, como en Comida: no con lo de entrenar apagado, «sin déficit» o un cuidado que lo apaga.
  const reglas = reglasDeCuidados(e);
  const sinComerAntes = !e.verEntreno || (reglas?.cuidados.length ? apagaLinea('comerAntes', reglas) : !!e.perfil.sinDeficit);
  const paraComerAntes = sinComerAntes ? undefined : horasParaComerAntes({ anotado, horaDeComida: Object.fromEntries(principales.map((c) => [c, deSiempre(c)])) as Record<Principal, number>, comidasHabituales: n, despertar, noCome: noComeHoy(e) });
  // Las sesiones de hoy, las mismas de Comida (sesionesDeHoy): la hecha (Salud, Ascent o el hábito marcado) da las 2 h
  // de después, «Ya entrenaste: ahora toca recuperar»; la que viene da lo de antes, como en Comida. `entrenaHoy` sigue en
  // no después de entrenar: sus frases son de antes («todo a favor para entrenar»).
  const deHoySesiones = sesionesDeHoy(e).filter(cuenta);
  const hecha = deHoySesiones.filter((x) => x.hecha && x.inicio <= ahoraMin).at(-1)
    ?? (ascent?.que === 'hecha' && ascent.sesion ? { ...ascent.sesion, tipo: 'fuerza' as const } : undefined);
  const proxima = deHoySesiones.find((x) => !x.hecha && ahoraMin < x.inicio);
  const elegida = hecha && (!proxima || ahoraMin < hecha.inicio + hecha.minutos + DESPUES_DE_ENTRENAR) ? hecha : proxima;
  const sesion = elegida ? { inicio: elegida.inicio, minutos: elegida.minutos, tipo: elegida.tipo } : null;
  // Los músculos de Ascent, como en la galería: lo que no está cargado cuenta como listo, también si ya entrenaste o
  // hoy descansas.
  const musculos = ascent ? (ascent.que === 'cargado' ? 'cargados' : 'listos') : null;
  const comoMusculos: ComoMusculos | null = !ascent ? null
    : ascent.que === 'cargado' ? 'cargados' : ascent.que === 'hecha' ? 'entrenaste' : ascent.que === 'descanso' || ascent.que === 'sinHorario' ? 'descanso' : 'listos';
  const dia = energiaDeAhora({
    deEstosDias, sueno, musculos, entrenaHoy, ahora: ahoraMin, despertar, cama, sesion,
    hoy: meta > 0 ? { meta, comido: deHoy.reduce((t, r) => t + r.valores.kcal, 0), comidas, ultima, paraComerAntes } : null,
  });
  return {
    ascent,
    comoMusculos,
    dia,
    idea: dia?.comerAntes ? ideaParaAntes(e.registros.values(), hoy) : null,
    ahora: ahoraMin,
    despertar,
    cama,
    comidas: comidas.map(({ comida, hora, anotada }) => ({ comida, hora, anotada })),
    noche: horas && horas.acostarse !== null && horas.despertarManana !== null
      ? { hora: horaDeReloj(horas.acostarse), despertar: horaDeReloj(horas.despertarManana), cama: horaDeReloj(horas.acostarse) }
      : null,
    dormido: anoche ? anoche.dormido : null,
    necesidad: s.necesidad,
    deuda: sueno && d ? redondearDeuda(d.minutos) : null,
  };
}
