// Lo que conviene hacer (lo pediste el 3/11/2026): avisos como los de Rise, que sugieren qué hacer, a qué hora y
// por qué (desde el 18/11, sugerencias y no órdenes), así no hace falta abrir Moss para saberlo. Cada uno dice una sola cosa y suena cuando hay que
// hacerla. Salen del entreno de ese día (Perfil › Entrenamiento, con lo que tardás en llegar al gimnasio) y de
// la hora de ir a la cama (horasDeSueno, en avisos.ts):
// - Comer antes de entrenar (11/12/2026): con la regla de la línea de Comida y la energía (comerAntes, en
//   alrededorDelEntreno.ts), solo con sesión larga y tres horas o más sin comer al empezar. Prendido de fábrica:
//   los demás días no suena. Algo unos 45 minutos antes de empezar (o al salir), y el aviso media hora antes. Las
//   comidas que caerían en medio del entreno ya no suenan aparte (con este o, sin este, con el de después).
// - El café: una hora antes de entrenar, si todavía no le quita al sueño; si no, desde qué hora mejor sin cafeína
//   (corteDeCafeina: desde la hora de acostarte y según la cafeína de una toma). Con tu periodo de melatonina, esa
//   hora es la del periodo (su comienzo menos tu margen para dormirte) y el aviso lo nombra (18/11/2026).
// - La proteína de después, al terminar: en la comida que sigue o, si hace mucho que no comés, cuanto antes.
// - Con dos sesiones el mismo día (dos deportes, sesionesDelDia), cada una lleva lo suyo. Si la comida de después
//   de una es la de antes de la otra, queda el de antes, que ya trae los carbohidratos; y haber entrenado es de
//   una sola sesión.
// - Lo que cuenta hacia atrás desde la cama: la última comida grande (3 h antes), terminar lo fuerte (2 h
//   antes) y bajar las luces (hora y media antes).
// - Con Ascent vinculada, la recuperación al despertarte, los días que entrenás.
// - Según el deporte (para aprobar, segunElDeporte.ts): la víspera de un partido, «Mañana juegas», y dos días
//   antes de una carrera de más de 90 minutos, «Tu carrera es pasado mañana», a la hora del almuerzo de
//   siempre: carbohidratos en todas las comidas. Toman el lugar de la hora del almuerzo.
// Es parte del plan del día, como lo demás de avisos.ts: lo hecho (la comida anotada, entrenar a otra hora)
// no lo saca del plan, lo deja como que sobra. Con «sin déficit», nada de comida ni de café para entrenar; con
// cuidados de salud marcados, lo que cada uno apaga (cuidados.ts).
// Acá van códigos; el texto sale de textoDelAviso y tituloDelAviso (avisos.ts). Las fuentes, en spec/avisos.md.

import { alLlegar, comerAntes, comidaDeDespues, deLaMarca, corteDeCafeina, cuenta, ENTRE_PREVIA_Y_POSTERIOR, horasParaComerAntes, proteinaDeComida, type Contexto, type Entreno, type Principal, type Sesion } from './alrededorDelEntreno';
import { avisosDelDia, FIN_DE_LO_FUERTE, horasDeSueno, type Aviso, type DelDia, type Notificacion } from './avisos';
import { CON_HORA, horasCorridas, type Comida } from './comidas';
import { deportesDePerfil } from './cuestionario';
import type { ClaveDia } from './fechas';
import { CERCA_DE_LA_CAMA, cercaDeLaCama } from './loQueFalta';
import type { Macros } from './metas';
import { DIAS_DE_CARGA, diasParaLaCarrera, partidoManana, partidosEntre, type Carrera, type Partido } from './segunElDeporte';

/** Los de lo que conviene: cada uno tiene su interruptor en Perfil › Avisos (Avisos, en avisos.ts). */
export const QUE_CONVIENE = ['antesDeEntrenar', 'despuesDeEntrenar', 'cafe', 'ultimaComida', 'entrenarTarde', 'luces', 'recuperacion', 'partido', 'carrera'] as const;
export type QueConviene = (typeof QUE_CONVIENE)[number];

/**
 * Lo que dice cada uno. Las horas, en minutos del día (lo de la noche puede pasar de 1440); los gramos, de a 5.
 * - antesDeEntrenar: la hora de la sesión larga y, si la hay, una idea de lo que sueles comer (ideaParaAntes).
 * - despuesDeEntrenar: en qué comida y a qué hora o, sin comida cerca, antes de qué hora.
 * - cafe: antes de entrenar (a qué hora y cuánto falta para acostarte) o el corte del día: desde qué hora, la hora de
 *   acostarte y, si lo hay, el comienzo de tu periodo de melatonina, del que sale.
 * - entrenarTarde: hasta qué hora lo fuerte; `suave` si ya no da el tiempo.
 * - recuperacion: de 0 a 100; lo dormido anoche, solo si fue poco.
 * - partido y carrera: la víspera del partido y dos días antes de la carrera larga; el texto no lleva números.
 */
export type Conviene =
  | { que: 'antesDeEntrenar'; entreno: number; idea?: string }
  | { que: 'despuesDeEntrenar'; comida?: Principal; a: number; proteina?: number }
  | { que: 'cafe'; forma: 'antes'; a: number; faltan: number }
  | { que: 'cafe'; forma: 'ultimo' | 'ultimoEntrenas'; a: number; cama: number; periodo?: number; entreno?: number }
  | { que: 'ultimaComida'; a: number; cama: number }
  | { que: 'entrenarTarde'; a: number; entreno: number; cama: number; suave?: true }
  | { que: 'luces'; cama: number }
  | { que: 'recuperacion'; porcentaje: number; fuerte: boolean; dormido?: number }
  | { que: 'partido' }
  | { que: 'carrera' };

/** Lo que tardás en llegar al gimnasio si no se eligió, y lo que se puede elegir, en minutos. */
export const VIAJE_DE_FABRICA = 15;
export const VIAJES = [0, 15, 30, 45, 60] as const;
/** Comer y salir enseguida no conviene: lo que cae en la hora antes de salir o en el entreno, cae encima. */
export const ANTES_DE_SALIR = 60;
/** Con la regla de comer antes, algo unos 45 minutos antes de empezar (de 30 a 60), o al salir si tardas más en llegar. */
export const ALGO_ANTES = 45;
/** El aviso de comer suena media hora antes de esa comida: da tiempo a elegir qué. */
export const AVISO_ANTES_DE_COMER = 30;
/** El café para entrenar, una hora antes de empezar (ISSN 2021); el aviso, un cuarto de hora antes. */
export const CAFE_ANTES = 60;
const AVISO_DE_CAFE = 15;
/**
 * La última comida grande, 2 h antes de ir a la cama, o 3 con reflujo (ACG 2022: 2 a 3 h; Fujiwara 2005), como lo
 * de la noche en loQueFalta.ts (cercaDeLaCama). Se corre con la hora de la cama: con deuda, también ella.
 */
export const ULTIMA_COMIDA = CERCA_DE_LA_CAMA;
/** Su aviso, 45 minutos antes de esa hora, o un cuarto de hora antes de tu cena si es más temprano. */
const AVISO_DE_ULTIMA_COMIDA = 45;
const ANTES_DE_LA_CENA = 15;
// Lo fuerte, hasta FIN_DE_LO_FUERTE antes de la cama (avisos.ts). El aviso, media hora antes de salir.
const AVISO_DE_ENTRENO_TARDE = 30;
/** Con menos de esto entre que empezás y esa hora, mejor algo suave. */
const MINIMO_PARA_LO_FUERTE = 30;
/**
 * Las luces, hora y media antes de la cama, como Rise. El consenso de Brown 2022 pide luz baja desde al menos 3 h
 * antes (D2 de spec/estudio/momentos.md); Gooley 2011 no da un horario: la luz de una habitación en las 8 h antes
 * de dormir atrasó la melatonina y la acortó unos 90 minutos.
 */
export const LUCES = 90;
/** La recuperación, media hora después de despertarte: pesarse va a los 10 y no se corre a antes de despertarte. */
const AVISO_DE_RECUPERACION = 30;
/** Desde esta recuperación, entrenar fuerte: «bien» o «muy bien» en la propuesta de recuperado.ts. */
export const RECUPERACION_FUERTE = 70;
/** Lo dormido se nombra si fue al menos una hora menos de lo que hace falta. */
const POCO_SUENO = 60;
/** Si hace mucho que no comés, la comida de después cuenta solo si cae en esta primera hora. */
const ENSEGUIDA = 60;
/** Sin comida cerca después: la proteína antes de 1 h si hace mucho que no comés, de 2 h si no (ISSN 2017). */
const SIN_COMIDA_CERCA = { pronto: 60, normal: 120 };

const NADA: Macros = { kcal: 0, proteina: 0, carbohidratos: 0, grasas: 0 };
const aCinco = (x: number) => Math.round(x / 5) * 5;
const aCuarto = (x: number) => Math.round(x / 15) * 15;

export type DeLoQueConviene = Pick<DelDia, 'dia' | 'ajustes' | 'sueno' | 'horaDeComida' | 'anotadas' | 'eventos'> & {
  /** Las sesiones de ese día (sesionesDelDia), con su tipo: lo suave o corto no cuenta. */
  sesiones?: readonly Sesion[];
  /** Lo que tardás en llegar al gimnasio, en minutos (Entreno.viaje). */
  viaje?: number;
  /** Lo que contestaste hoy a «¿Desayunas hoy?»: con «Voy directo al almuerzo», el desayuno no cuenta para comer antes. */
  desayuno?: 'si' | 'directo' | null;
  /** Las comidas que dijiste que no sueles hacer (el cuestionario): no cuentan para comer antes salvo anotadas. */
  noSuele?: readonly Principal[];
  /** Cuándo entrenaste hoy, si ya se sabe (la marca del hábito de entrenar o el final de la sesión de Ascent), en minutos. */
  entrenado?: number | null;
  /** Para los gramos: la meta de ese día y, hoy, lo comido hasta ahora. Sin meta, sin números. */
  meta?: Macros | null;
  comido?: Macros;
  pesoKg?: number | null;
  edad?: number;
  comidasHabituales?: 3 | 4;
  /** La cafeína de una toma, en mg, si se anota seguido: con más de 200 mg el corte es antes. */
  cafeinaPorToma?: number | null;
  /** Algo que sueles comer, para la idea de comer antes (ideaParaAntes, en alrededorDelEntreno.ts). */
  idea?: string | null;
  /** Hoy, a qué hora anotaste cada snack: para comer antes también cuentan (las comidas van en `eventos`). */
  snacks?: readonly number[];
  /** «Sin déficit», el sí o no de antes: nada de comida ni de café para entrenar, ni de la última comida. */
  sinDeficit?: boolean;
  /**
   * Con cuidados de salud marcados (cuidados.ts), en lugar de «sin déficit»: si apagan lo de comer para entrenar.
   * Entonces tampoco el café de antes; lo demás que apagan llega apagado en `ajustes`, y la última comida queda libre.
   */
  sinLoDeEntrenar?: boolean;
  /** Reflujo, en Cuidados: la última comida grande, 3 h antes de la cama en vez de 2. */
  reflujo?: boolean;
  /** «Mostrar números» apagado: sin gramos. */
  sinNumeros?: boolean;
  /** Ascent prendida (CON_ASCENT) y vinculada: sin eso, no hay recuperación. */
  conAscent?: boolean;
  /** La recuperación de esa mañana, de 0 a 100, y lo dormido anoche, en minutos. Mientras no llega, null. */
  recuperacion?: { porcentaje: number; dormido?: number | null } | null;
  /** Los partidos con fecha (partidosEntre, en segunElDeporte.ts) y la próxima carrera, de Perfil › Entrenamiento. */
  partidos?: readonly Partido[];
  carrera?: Carrera | null;
};

/**
 * Lo del deporte para los avisos, de lo guardado en Perfil › Entrenamiento: con partidos o choques, los partidos de
 * cada semana entre dos fechas; con correr, bici o nadar, la próxima carrera. Sin ese deporte no hay aviso ni
 * interruptor (`partido` y `carrera` dicen cuáles van en Perfil › Avisos). Los deportes son los que muestra Perfil ›
 * Entrenamiento (deportesDePerfil), aunque la hora se haya cambiado a mano: el partido sigue siendo ese día.
 */
export function delDeporte(entreno: Entreno | null | undefined, desde: ClaveDia, hasta: ClaveDia): { partido: boolean; carrera: boolean; partidos: Partido[]; proximaCarrera: Carrera | null } {
  const tipos = entreno?.dias.length ? deportesDePerfil(entreno) : [];
  const partido = tipos.includes('equipo') || tipos.includes('contacto');
  const carrera = tipos.includes('resistencia');
  return {
    partido, carrera,
    partidos: partido && entreno ? partidosEntre({ sesiones: entreno.sesiones ?? [], partidos: entreno.partidos }, desde, hasta) : [],
    proximaCarrera: (carrera && entreno?.carrera) || null,
  };
}

/**
 * Lo que conviene hacer un día, como avisos para avisosDelDia (en `conviene`): solo los prendidos y los que
 * aplican ese día. Lo que ya pasó queda en el plan, con `sobra`; lo que reemplazan, en `reemplaza`.
 */
export function loQueConviene(op: DeLoQueConviene): Aviso[] {
  const { ajustes } = op;
  const prendido = (q: QueConviene) => !!ajustes[q]?.encendido;
  if (!QUE_CONVIENE.some(prendido)) return [];
  const horas = op.sueno ? horasDeSueno(op.dia, op.sueno) : null;
  const despertar = horas?.despertar ?? null;
  const dormir = horas?.dormir ?? null;
  const cama = horas?.acostarse ?? null;
  const despierto = (m: number) => despertar === null || m >= despertar;
  const desdeQueDespierta = (m: number) => Math.max(m, despertar ?? m);
  // Tus horas de comer (horasDeComer); hoy, corridas por lo que ya anotaste (horasCorridas).
  // Al cuarto de hora: desayunar cinco minutos tarde no hace decir «almuerzo a las 13:05».
  const anotadasHoy = Object.fromEntries(Object.entries(op.eventos ?? {}).filter(([k]) => k !== 'entrenamiento')) as Partial<Record<Comida, number>>;
  const base = Object.fromEntries(CON_HORA.map((c) => [c, op.horaDeComida(c)]));
  const corridas = horasCorridas(base, anotadasHoy);
  const hora = Object.fromEntries(CON_HORA.map((c) => [c, aCuarto(corridas[c] ?? base[c])])) as Record<Principal, number>;
  const viaje = op.viaje ?? VIAJE_DE_FABRICA;
  // Solo la marca a mano: lo que anotan Salud o Ascent ya está en las sesiones, y un entrenamiento corto no es la sesión.
  const entrenado = op.entrenado ?? null;
  const sesiones = (op.sesiones ?? []).filter(cuenta).sort((a, b) => a.inicio - b.inicio);
  const contexto = (s: Sesion): Contexto => ({
    ahora: 0, sesiones: [s], horaDeComida: hora, anotado: {}, meta: op.meta ?? NADA, comido: op.comido ?? NADA,
    comidasHabituales: op.comidasHabituales ?? 3, pesoKg: op.pesoKg ?? null, edad: op.edad ?? 30,
    despertar, dormir, acostarse: cama, cafeinaPorToma: op.cafeinaPorToma ?? null, sinDeficit: !!op.sinDeficit,
  });
  const gramos = (g: number | null) => (op.meta && !op.sinNumeros && g !== null && g > 0 ? g : undefined);
  const lista: Aviso[] = [];

  // La regla de comer antes, la de Comida y la energía: lo no anotado, a su hora de siempre (sin correr ni redondear). Con
  // tus horas de siempre y, aparte, con lo anotado hoy: si hoy comiste en esas horas, el aviso sobra y guarda su lugar.
  const anotadoHoy = Object.fromEntries(Object.entries(anotadasHoy).map(([c, m]) => [c, { hora: m }]));
  const horasDe = (conHoy: boolean) => [
    ...horasParaComerAntes({ anotado: conHoy ? anotadoHoy : {}, horaDeComida: base as Record<Principal, number>, comidasHabituales: op.comidasHabituales ?? 3, despertar, noCome: [...(op.noSuele ?? []), ...(conHoy && op.desayuno === 'directo' ? (['desayuno'] as const) : [])] }),
    ...(conHoy ? op.snacks ?? [] : []),
  ];
  /** Lo de antes de una sesión, si va: a qué hora algo, si hoy ya comiste en esas horas y las comidas que caerían en el entreno. */
  const previaDe = (s: Sesion) => {
    const hoy = comerAntes(s, horasDe(true));
    if (!hoy && !comerAntes(s, horasDe(false))) return null;
    const salida = s.inicio - viaje;
    const a = Math.max(despertar ?? -Infinity, aCuarto(Math.min(s.inicio - ALGO_ANTES, salida)));
    if (a > salida) return null;
    const encima = CON_HORA.filter((c) => hora[c] > salida - ANTES_DE_SALIR && hora[c] < s.inicio + s.minutos);
    return { salida, encima, a, comio: !hoy };
  };

  const previas = sesiones.map(previaDe);
  const sinEntrenar = !!op.sinDeficit || !!op.sinLoDeEntrenar;
  const conLoDeAntes = prendido('antesDeEntrenar') && !sinEntrenar;
  // Con dos sesiones, haber entrenado es de una sola, con la regla de Comida (deLaMarca). La otra sigue con sus avisos.
  const llegando = alLlegar(op.viaje);
  const noCome = [...(op.noSuele ?? []), ...(op.desayuno === 'directo' ? (['desayuno'] as const) : [])];
  const marcada = entrenado === null ? -1 : deLaMarca(sesiones, entrenado, op.viaje);
  // Cuándo terminaste cada sesión, si se sabe: la marca o, ya hecha (Ascent, Salud), su final.
  const entrenadoLa = (i: number) => (i === marcada ? entrenado : sesiones[i]?.hecha ? sesiones[i].inicio + sesiones[i].minutos : null);
  sesiones.forEach((s, i) => {
    const previa = previas[i];
    const hecha = i === marcada ? entrenado : null;
    const antesDeTuHora = hecha !== null && hecha < s.inicio - llegando;
    const fin = s.inicio + s.minutos;
    const conAntes = conLoDeAntes && !!previa;
    if (conAntes && previa) {
      lista.push({
        id: `antesDeEntrenar:${i}`, tipo: 'antesDeEntrenar', minutos: desdeQueDespierta(previa.a - AVISO_ANTES_DE_COMER),
        conviene: { que: 'antesDeEntrenar', entreno: s.inicio, ...(op.idea ? { idea: op.idea } : {}) },
        ...(previa.encima.length ? { reemplaza: previa.encima.flatMap((x) => [`horario:${x}`, `comida:${x}`]) } : {}),
        ...(hecha !== null ? { sobra: true as const, sobraDesde: hecha } : previa.comio || s.hecha ? { sobra: true as const } : {}),
      });
    }
    // Lo de después, al terminar la sesión: los avisos se programan antes y Moss no sabe a tiempo si fuiste (Comida, en
    // cambio, lo muestra solo si entrenaste: spec/entreno.md, 5.3). Si fuiste antes de tu hora, ya no.
    if (prendido('despuesDeEntrenar') && !sinEntrenar) {
      // La comida que sigue, con la regla de Comida: de las que sueles hacer, a tu hora de hoy. Sin lo anotado, es principal.
      const comidas = { anotado: {}, horaDeComida: hora, comidasHabituales: op.comidasHabituales ?? 3, despertar, noCome };
      const posterior = comidaDeDespues(comidas, s) as { comida: Principal; hora: number } | null;
      // Lo último que comiste antes de entrenar: la última comida de siempre antes de salir, de las que haces (como Comida).
      const ultima = Math.max(-Infinity, ...horasParaComerAntes(comidas).filter((m) => m <= s.inicio - viaje));
      const sinComer = !Number.isFinite(ultima) || (despertar !== null && ultima < despertar);
      const pronto = sinComer || (posterior ? posterior.hora : fin + SIN_COMIDA_CERCA.normal) - ultima > ENTRE_PREVIA_Y_POSTERIOR;
      // En esa comida; si hace mucho que no comés, solo si cae enseguida.
      const enLa = posterior && (!pronto || posterior.hora - fin <= ENSEGUIDA) ? posterior : null;
      const proteina = gramos(proteinaDeComida(contexto(s), pronto ? 'ayunas' : 'despues'));
      const mientras = conAntes || s.hecha || antesDeTuHora ? [] : CON_HORA.filter((c) => hora[c] >= s.inicio - viaje && hora[c] < fin).flatMap((c) => [`horario:${c}`, `comida:${c}`]);
      const reemplaza = [...(enLa && enLa.hora - fin <= ENSEGUIDA ? [`horario:${enLa.comida}`] : []), ...mientras];
      lista.push({
        id: `despuesDeEntrenar:${i}`, tipo: 'despuesDeEntrenar', minutos: fin,
        ...(enLa ? { comida: enLa.comida } : {}),
        conviene: enLa
          ? { que: 'despuesDeEntrenar', comida: enLa.comida, a: enLa.hora, ...(proteina ? { proteina } : {}) }
          : { que: 'despuesDeEntrenar', a: aCinco(fin + (pronto ? SIN_COMIDA_CERCA.pronto : SIN_COMIDA_CERCA.normal)), ...(proteina ? { proteina } : {}) },
        // La hora de esa comida, si cae enseguida, ya la dice este; sin lo de antes, también las que caen mientras entrenas.
        ...(reemplaza.length ? { reemplaza } : {}),
        ...(antesDeTuHora ? { sobra: true as const, sobraDesde: hecha } : {}),
      });
    }
  });

  if (prendido('cafe') && cama !== null) {
    // Desde la hora de acostarte (Gardiner 2023 cuenta desde que te acuestas) y según lo que tiene una toma; con un
    // té, sin corte (null). Con periodo de melatonina, el texto lo nombra.
    const corte = corteDeCafeina(cama, op.cafeinaPorToma ?? null);
    const periodo = horas?.periodo ? { periodo: horas.periodo.desde } : {};
    // La primera sesión en la que el café de antes cae después de despertarte; con «sin déficit», ninguna.
    const s = sinEntrenar ? undefined : sesiones.find((x) => despierto(x.inicio - CAFE_ANTES));
    const a = s && (corte === null || s.inicio - CAFE_ANTES <= corte) ? s.inicio - CAFE_ANTES : null;
    const minutos = a !== null ? desdeQueDespierta(a - AVISO_DE_CAFE) : null;
    // Si entrenaste a otra hora antes de que sonara, queda el último café del día; si ya había sonado, sobra.
    const hecha = s ? entrenadoLa(sesiones.indexOf(s)) : null;
    const yaSono = minutos !== null && hecha !== null && hecha >= minutos;
    if (a !== null && minutos !== null && (hecha === null || yaSono)) {
      lista.push({
        id: 'cafe', tipo: 'cafe', minutos, conviene: { que: 'cafe', forma: 'antes', a, faltan: cama - a },
        ...(hecha !== null ? { sobra: true as const } : {}),
      });
    } else if (corte !== null && despierto(corte)) {
      // Suena en el corte: «desde ahora, mejor sin cafeína» (lo pediste el 18/11/2026). Si ya entrenaste, queda solo
      // el corte: lo de entrenar ya no viene al caso.
      const entreno = s && hecha === null ? s.inicio : null;
      lista.push({
        id: 'cafe', tipo: 'cafe', minutos: corte,
        conviene: { que: 'cafe', forma: entreno !== null ? 'ultimoEntrenas' : 'ultimo', a: corte, cama, ...periodo, ...(entreno !== null ? { entreno } : {}) },
      });
    }
  }

  if (prendido('ultimaComida') && cama !== null && !op.sinDeficit) {
    const limite = cama - cercaDeLaCama(op.reflujo);
    // Si entrenás en esas horas, comés después, y de eso habla el de después de entrenar; si el de antes o el de
    // después ya hablan de la cena, alcanza con ese.
    const deLaCena = lista.some((a) => a.comida === 'cena');
    const minutos = Math.min(limite - AVISO_DE_ULTIMA_COMIDA, hora.cena - ANTES_DE_LA_CENA);
    if (!deLaCena && !sesiones.some((s) => s.inicio + s.minutos > limite) && despierto(minutos)) {
      lista.push({ id: 'ultimaComida', tipo: 'ultimaComida', minutos, comida: 'cena', conviene: { que: 'ultimaComida', a: limite, cama }, reemplaza: ['horario:cena'] });
    }
  }

  if (prendido('entrenarTarde') && cama !== null) {
    const limite = cama - FIN_DE_LO_FUERTE;
    sesiones.forEach((s, i) => {
      if (s.inicio + s.minutos <= limite) return;
      const suave = s.inicio > limite - MINIMO_PARA_LO_FUERTE;
      lista.push({
        id: `entrenarTarde:${i}`, tipo: 'entrenarTarde', minutos: s.inicio - viaje - AVISO_DE_ENTRENO_TARDE,
        conviene: { que: 'entrenarTarde', a: limite, entreno: s.inicio, cama, ...(suave ? { suave: true as const } : {}) },
        ...(entrenadoLa(i) !== null ? { sobra: true as const } : {}),
      });
    });
  }

  if (prendido('luces') && cama !== null) lista.push({ id: 'luces', tipo: 'luces', minutos: cama - LUCES, conviene: { que: 'luces', cama } });

  // Según el deporte: a la hora del almuerzo, sin esperar a que lo anotes (habla de todas las comidas), y en
  // lugar de la hora del almuerzo, que ya dice. Con «sin déficit» o sin lo de entrenar, nada: es de comer.
  if (!sinEntrenar) {
    const almuerzo = () => ({ minutos: hora.almuerzo, reemplaza: ['horario:almuerzo'] });
    if (prendido('partido') && partidoManana(op.dia, op.partidos ?? [])) lista.push({ id: 'partido', tipo: 'partido', ...almuerzo(), conviene: { que: 'partido' } });
    if (prendido('carrera') && diasParaLaCarrera(op.dia, op.carrera) === DIAS_DE_CARGA) lista.push({ id: 'carrera', tipo: 'carrera', ...almuerzo(), conviene: { que: 'carrera' } });
  }

  if (prendido('recuperacion') && op.conAscent && despertar !== null && sesiones.length) {
    const r = op.recuperacion ?? null;
    const necesidad = op.sueno?.necesidad ?? 0;
    const poco = r && r.dormido != null && r.dormido < necesidad - POCO_SUENO ? r.dormido : undefined;
    lista.push({
      id: 'recuperacion', tipo: 'recuperacion', minutos: despertar + AVISO_DE_RECUPERACION,
      conviene: { que: 'recuperacion', porcentaje: Math.round(r?.porcentaje ?? 0), fuerte: (r?.porcentaje ?? 0) >= RECUPERACION_FUERTE, ...(poco !== undefined ? { dormido: poco } : {}) },
      // Hasta que llega la de esa mañana no hay nada que decir, pero el lugar queda guardado.
      ...(r ? {} : { sobra: true as const }),
    });
  }
  return lista;
}

/** Lo que suena un día, con lo que conviene adentro: avisosDelDia con lo de loQueConviene. */
export function avisosConLoQueConviene(op: Omit<DelDia, 'conviene' | 'sesiones'> & DeLoQueConviene): Notificacion[] {
  return avisosDelDia({ ...op, conviene: loQueConviene(op) });
}
