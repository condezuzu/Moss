// El cuestionario nuevo de la entrada (lo pediste el 2/11/2026: «las preguntas típicas que te hace
// MacroFactor»): lo que se contesta y lo que sale de ahí. El gasto se arma
// por partes, como en MacroFactor: el de reposo (con la grasa, por la masa magra), la vida diaria sin el
// entrenamiento y el entrenamiento aparte. Cada pregunta, por qué y sus fuentes, en spec/nutricion.md
// («El cuestionario nuevo»). Lo usan la entrada de la app (src/secciones/entrada/) y «Tus respuestas».

import type { Entreno } from './alrededorDelEntreno';
import type { Comida } from './comidas';
import { MET_DE_LA_SESION, MET_EN_REPOSO } from './entrenamiento';
import { diaDeLaSemana, SEMANA, sumarDias, type ClaveDia, type DiaSemana } from './fechas';
import { ajusteDiario, estiloPermitido, gastoBasal, KCAL_POR_KG, macrosConProteina, MAYORIA_DE_EDAD, NIVELES, pesoMinimoSano, pisoDe, RANGOS_DEL_CUESTIONARIO, RITMOS, ritmoPermitido, type Actividad, type Eleccion, type Estilo, type Macros, type Objetivo, type Ritmo, type Sexo } from './metas';
import { bordeDe, LLEGASTE_KG, SEMANAS_DE_MANTENIMIENTO } from './progreso';
import type { Habitual } from './sinReloj';

const aDiez = (n: number) => Math.round(n / 10) * 10;
const limitar = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

// ------------------------------------------------------------ la grasa
/** Cómo la supo: la dijo (de una balanza o un estudio), eligió una figura o la midió con cinta. */
export type ComoSeSupo = 'dicha' | 'imagen' | 'cinta';
export type GrasaDicha = { como: ComoSeSupo; pct: number };

/** Fuera de esto, la grasa dicha no se usa: es un error al tipearla o de la balanza. */
export const RANGO_DE_GRASA: Record<Sexo, readonly [number, number]> = { m: [3, 60], f: [8, 65] };

/**
 * Las nueve figuras para elegir, de menos a más grasa, con el rango de cada una: como la grilla de
 * MacroFactor, dibujadas y no fotos. Se usa el medio del rango.
 */
export const FIGURAS: Record<Sexo, readonly (readonly [number, number])[]> = {
  m: [[6, 9], [10, 13], [14, 17], [18, 21], [22, 25], [26, 29], [30, 34], [35, 39], [40, 45]],
  f: [[12, 15], [16, 19], [20, 23], [24, 27], [28, 31], [32, 35], [36, 39], [40, 44], [45, 50]],
};
export function grasaDeFigura(sexo: Sexo, i: number): number {
  const [desde, hasta] = FIGURAS[sexo][limitar(Math.round(i), 0, FIGURAS[sexo].length - 1)];
  return (desde + hasta) / 2;
}

/**
 * La grasa se usa desde los 18 y sin cuidados: las fórmulas por masa magra son de adultos, y con
 * embarazo, lactancia o una condición médica Moss no la pregunta.
 */
export function usaGrasa(r: { edad: number; sexo: Sexo; sinDeficit?: boolean; grasa?: GrasaDicha | null }): boolean {
  const g = r.grasa;
  if (!g || r.sinDeficit || r.edad < MAYORIA_DE_EDAD) return false;
  const [desde, hasta] = RANGO_DE_GRASA[r.sexo];
  return Number.isFinite(g.pct) && g.pct >= desde && g.pct <= hasta;
}

export const masaMagra = (pesoKg: number, grasaPct: number) => pesoKg * (1 - grasaPct / 100);

/**
 * El gasto en reposo por la masa magra, en kcal por día: la ecuación de Cunningham (1991), que se conoce como
 * de Katch-McArdle.
 */
export const katchMcArdle = (masaMagraKg: number) => 370 + 21.6 * masaMagraKg;

// ------------------------------------------------------------ la vida diaria y el entrenamiento
/** Fuera del entrenamiento: casi todo el día sentado, de pie o caminando parte del día, o un trabajo físico. */
export type Movimiento = 'sentado' | 'dePie' | 'fisico';
export const MOVIMIENTOS: readonly Movimiento[] = ['sentado', 'dePie', 'fisico'];

/**
 * Lo que la vida diaria multiplica el gasto en reposo, sin el entrenamiento (va aparte). Sentado es el
 * «poco» de siempre. Salieron de las categorías del IOM (2005); las vigentes son las de NASEM (2023), de
 * 8.600 mediciones con agua doblemente marcada, con el «inactivo» de 1,00 a 1,53, y con su ecuación
 * sentado queda bajo (spec/estudio/metas.md, D1, para decidir).
 */
export const FACTORES_DE_VIDA: Record<Movimiento, number> = { sentado: NIVELES.poco, dePie: 1.5, fisico: 1.7 };

/**
 * Los pasos de Salud sugieren la respuesta (Tudor-Locke y Bassett, 2004): menos de 5.000 por día es
 * sedentario y más de 10.000, activo. Con correr, bici, nadar o partidos, esos pasos ya están en el
 * entrenamiento: la sugerencia no pasa de «de pie», para no contarlos dos veces.
 */
export const PASOS_SENTADO = 5000;
export const PASOS_MUCHO = 10000;
/** Para sugerir, hacen falta al menos estos días con pasos: con uno o dos, un domingo de sillón no es tu semana. */
export const DIAS_CON_PASOS = 3;

/** Los pasos por día, de los de cada uno de los últimos días: solo los días con pasos (sin ellos, el teléfono no los contó). Con pocos, null. */
export function promedioDePasos(porDia: readonly (number | null | undefined)[]): number | null {
  const con = porDia.filter((p): p is number => typeof p === 'number' && p > 0);
  return con.length >= DIAS_CON_PASOS ? Math.round(con.reduce((a, b) => a + b, 0) / con.length) : null;
}

export function movimientoPorPasos(pasosPorDia: number | null | undefined, deportes: readonly Deporte[] = []): Movimiento | null {
  if (pasosPorDia == null || !(pasosPorDia > 0)) return null;
  const sugerido: Movimiento = pasosPorDia < PASOS_SENTADO ? 'sentado' : pasosPorDia <= PASOS_MUCHO ? 'dePie' : 'fisico';
  return sugerido === 'fisico' && deportes.some((d) => d === 'resistencia' || d === 'equipo') ? 'dePie' : sugerido;
}

/**
 * Qué entrena, con ejemplos que se reconocen (lo pediste el 2/11/2026: no todo es proteína, carbohidratos
 * y grasas, y el deporte cambia los consejos): pesas o máquinas (también crossfit); partidos, que son
 * intermitentes (fútbol, básquetbol, hockey, vóley, tenis, pádel); correr, bici o nadar; choques o combate
 * (rugby, artes marciales, boxeo). Caminar o el yoga no son entrenar: van en la vida diaria. Se elige más
 * de uno, cada uno con sus días y su hora.
 */
export type Deporte = 'fuerza' | 'equipo' | 'resistencia' | 'contacto';
export const DEPORTES: readonly Deporte[] = ['fuerza', 'equipo', 'resistencia', 'contacto'];

/** Una sesión de la semana: qué deporte, qué días, a qué hora empieza (minutos desde la medianoche) y cuánto dura. */
export type SesionDicha = { tipo: Deporte; dias: DiaSemana[]; hora: number; minutos: number };

/**
 * El partido de cada semana: qué día y, si se sabe, a qué hora empieza (minutos desde la medianoche). La hora
 * es opcional: sirve para saber si termina tarde, que esa noche se duerme menos (segunElDeporte.ts, regla 6).
 */
export type PartidoDicho = { dia: DiaSemana; hora?: number | null };

/**
 * Cómo entrena: los deportes (de ahí salen los consejos, spec/entreno.md), las sesiones de cada uno (un día
 * puede tener dos), cuánto tarda en llegar, si juega partidos o compite, qué día y a qué hora (con partidos o
 * choques), y si compite por categoría de peso (con combate). Sin entrenar, null.
 */
export type EntrenoDicho = {
  tipos: Deporte[];
  sesiones: SesionDicha[];
  viaje: number;
  partidos?: PartidoDicho | null;
  categoriaDePeso?: boolean | null;
};

/** Lo que se pregunta además: los partidos, con partidos o choques; la categoría de peso, con combate. */
export function preguntasDelEntreno(tipos: readonly Deporte[]): { partidos: boolean; categoriaDePeso: boolean } {
  return { partidos: tipos.includes('equipo') || tipos.includes('contacto'), categoriaDePeso: tipos.includes('contacto') };
}

/** El tipo del horario de Perfil › Entrenamiento (alrededorDelEntreno.ts), que hoy lleva uno solo. */
export type TipoDeEntreno = 'fuerza' | 'resistencia' | 'mixta';

/**
 * El tipo reducido, SOLO para el horario de los avisos de comer antes y después, que hoy lleva un tipo: solo
 * pesas es fuerza, solo correr, bici o nadar es resistencia, y lo demás, mixto. Los consejos no salen de acá
 * sino de `tipos` y de las sesiones de cada día: básquetbol con pesas no pide lo mismo que bici con pesas.
 */
export function tipoDeSesion(tipos: readonly Deporte[]): TipoDeEntreno | null {
  const unicos = new Set(tipos);
  if (unicos.size === 0) return null;
  if (unicos.size === 1 && unicos.has('fuerza')) return 'fuerza';
  if (unicos.size === 1 && unicos.has('resistencia')) return 'resistencia';
  return 'mixta';
}

/**
 * SOLO para el horario de los avisos (alrededorDelEntreno.ts), que hoy lleva un horario: los días de todas
 * las sesiones, la hora y la duración de la principal (la de más días; con empate, la primera) y el tipo
 * reducido. Cuando los avisos lean las sesiones de cada día (sesionesDeUnDia), esto sobra.
 */
export function horarioDeLosAvisos(e: Pick<EntrenoDicho, 'tipos' | 'sesiones'>): { tipo: TipoDeEntreno; dias: DiaSemana[]; hora: number; minutos: number } | null {
  const tipo = tipoDeSesion(e.tipos);
  if (!tipo || !e.sesiones.length) return null;
  const principal = e.sesiones.reduce((a, b) => (new Set(b.dias).size > new Set(a.dias).size ? b : a));
  const dias = SEMANA.filter((d) => e.sesiones.some((s) => s.dias.includes(d)));
  return { tipo, dias, hora: principal.hora, minutos: principal.minutos };
}

/**
 * «¿Cuánto tardas en llegar?»: en casa, menos de 15 minutos, de 15 a 30 y más de 30. Se guarda el borde
 * de arriba de cada tramo (y 45 para el último): lo de comer antes de entrenar llega con tiempo, nunca tarde.
 */
export const VIAJES = [0, 15, 30, 45] as const;

/**
 * Los MET de cada deporte, del Compendio de Actividades Físicas (2024), para una práctica común y no un
 * partido de competencia: pesas o máquinas, 5 (de 3,5 a 6 según el esfuerzo, el mismo número que la sesión
 * de Ascent; el crossfit, como un circuito vigoroso, llega a 7,5); partidos, 7 (fútbol 7, básquetbol 7,5,
 * hockey 7,8, tenis 6,8, vóley de 4 a 6; el pádel no está en el Compendio); correr, la bici o nadar a un ritmo
 * moderado, 8 (correr, de 7,5 a 9,3; la bici, de 6,8 a 8; nadar, de 5,8 a 9,8); choques o combate, 7,5 (el
 * rugby, de 6,3 a 8,3; el kickboxing, 7,3; el boxeo con bolsa, de 5,8 a 10,8; el sparring, 7,8).
 */
export const MET_DEL_DEPORTE: Record<Deporte, number> = { fuerza: MET_DE_LA_SESION, equipo: 7, resistencia: 8, contacto: 7.5 };

/** Las sesiones de un día de la semana, por la hora: puede haber dos (las pesas a la mañana y el partido a la noche). */
export function sesionesDeUnDia(e: Pick<EntrenoDicho, 'sesiones'> | null | undefined, dia: DiaSemana): SesionDicha[] {
  return (e?.sesiones ?? []).filter((s) => s.dias.includes(dia)).sort((a, b) => a.hora - b.hora);
}

/** Los días con dos sesiones o más, de lunes a domingo. */
export function diasConDosSesiones(e: Pick<EntrenoDicho, 'sesiones'> | null | undefined): DiaSemana[] {
  return SEMANA.filter((d) => sesionesDeUnDia(e, d).length >= 2);
}

/**
 * Lo que suma entrenar un día de la semana: lo de cada sesión de ese día, neto (el MET menos el de reposo,
 * que la vida diaria ya cuenta; un MET es 1 kcal por kilo y por hora).
 */
export function kcalDelDia(e: Pick<EntrenoDicho, 'sesiones'> | null | undefined, dia: DiaSemana, pesoKg: number): number {
  if (!(pesoKg > 0)) return 0;
  return sesionesDeUnDia(e, dia).reduce((suma, s) => suma + (s.minutos > 0 ? (MET_DEL_DEPORTE[s.tipo] - MET_EN_REPOSO) * pesoKg * (s.minutos / 60) : 0), 0);
}

/** Lo que suma el entrenamiento por día, en promedio de la semana: cada día, lo que se hace ese día. */
export function kcalDelEntreno(e: Pick<EntrenoDicho, 'sesiones'> | null | undefined, pesoKg: number): number {
  return SEMANA.reduce<number>((suma, d) => suma + kcalDelDia(e, d, pesoKg), 0) / 7;
}

/** Si entrena con pesas (la experiencia con pesas y los avisos del plazo sobre el músculo). */
export const entrenaFuerza = (e: Pick<EntrenoDicho, 'tipos'> | null | undefined) => !!e && e.tipos.includes('fuerza');

// ------------------------------------------------------------ el gasto, por partes
export type PersonaDelCuestionario = { edad: number; sexo: Sexo; alturaCm: number; pesoKg: number; sinDeficit?: boolean; grasa?: GrasaDicha | null };

/** El gasto en reposo: por la masa magra si se usa la grasa (Katch-McArdle); si no, Mifflin-St Jeor. */
export function gastoEnReposo(r: PersonaDelCuestionario): number {
  return usaGrasa(r) ? katchMcArdle(masaMagra(r.pesoKg, r.grasa!.pct)) : gastoBasal(r);
}

/** El gasto de un día promedio, en kcal: en reposo, lo que suma la vida diaria y lo que suma entrenar. */
export type Gasto = { reposo: number; vida: number; entreno: number; total: number; conGrasa: boolean };

export function gastoEstimado(r: PersonaDelCuestionario & { movimiento: Movimiento; entreno: EntrenoDicho | null }): Gasto {
  const reposo = gastoEnReposo(r);
  const vida = reposo * (FACTORES_DE_VIDA[r.movimiento] - 1);
  const entreno = kcalDelEntreno(r.entreno, r.pesoKg);
  return { reposo, vida, entreno, total: reposo + vida + entreno, conGrasa: usaGrasa(r) };
}

/** Las partes para mostrar, de a 10 kcal y sumando justo el total: lo que no cierra al redondear va a la vida diaria. */
export function partesRedondas(g: Gasto): { reposo: number; vida: number; entreno: number; total: number } {
  const total = aDiez(g.total);
  const reposo = aDiez(g.reposo);
  const entreno = aDiez(g.entreno);
  return { reposo, vida: total - reposo - entreno, entreno, total };
}

/** El nivel de actividad de siempre que más se parece: es lo que guarda la base hasta que guarde lo nuevo. */
export function actividadEquivalente(g: Pick<Gasto, 'reposo' | 'total'>): Actividad {
  const factor = g.total / g.reposo;
  const niveles = Object.keys(NIVELES) as Actividad[];
  return niveles.reduce((a, b) => (Math.abs(NIVELES[b] - factor) < Math.abs(NIVELES[a] - factor) ? b : a));
}

// ------------------------------------------------------------ lo que se quiere lograr
/** Lo de siempre, o la recomposición: ganar músculo y perder grasa a la vez. */
export type ObjetivoDicho = Objetivo | 'recomponer';

/** Sin déficit (embarazo, lactancia o una condición médica), ni bajar ni recomponer: mantener. */
export const objetivoUsado = (r: { objetivo: ObjetivoDicho; sinDeficit?: boolean }): ObjetivoDicho =>
  r.sinDeficit && (r.objetivo === 'bajar' || r.objetivo === 'recomponer') ? 'mantener' : r.objetivo;

/** La base solo acepta bajar, mantener o subir (un CHECK): la recomposición se guarda como mantener, con su marca. */
export const objetivoGuardado = (o: ObjetivoDicho): Objetivo => (o === 'recomponer' ? 'mantener' : o);

/**
 * La recomposición, como en MacroFactor: en mantenimiento, o bajando muy despacio (el ritmo suave) con
 * mucha grasa (desde el 25 % en hombres y el 32 % en mujeres, «obesidad» para el ACE): ahí se pierde
 * grasa y, con pesas y proteína alta, se gana músculo a la vez (Barakat y otros, 2020).
 */
export const GRASA_ALTA: Record<Sexo, number> = { m: 25, f: 32 };
export function ajusteDeRecomposicion(r: PersonaDelCuestionario): number {
  return usaGrasa(r) && r.grasa!.pct >= GRASA_ALTA[r.sexo] ? ajusteDiario('bajar', 'suave', r.pesoKg) : 0;
}

/**
 * Sin pesas, el músculo no tiene con qué crecer (Barakat y otros, 2020; Murphy y Koehler, 2022): recomponer
 * queda casi como mantener, y se avisa. null si no hace falta.
 */
export function avisoDeRecomposicion(r: { objetivo: ObjetivoDicho; sinDeficit?: boolean; entreno: Pick<EntrenoDicho, 'tipos'> | null }): 'sinFuerza' | null {
  return objetivoUsado(r) === 'recomponer' && !entrenaFuerza(r.entreno) ? 'sinFuerza' : null;
}

/** Hace cuánto entrena con pesas: menos de un año, de 1 a 3 o más de 3. */
export type Experiencia = 'principiante' | 'intermedio' | 'avanzado';

/**
 * El ritmo que se propone. Subiendo, depende de los años con pesas: el músculo que se puede sumar por
 * mes baja con la experiencia (el modelo de Aragon: del 1 al 1,5 % del peso por mes el primer año, de
 * 0,5 a 1 % hasta los tres y de 0,25 a 0,5 % después), y lo que se sube de más es grasa.
 */
export function ritmoSugerido(objetivo: ObjetivoDicho, experiencia: Experiencia | null | undefined): Ritmo {
  return objetivo === 'subir' && experiencia === 'avanzado' ? 'suave' : 'recomendado';
}

/**
 * Al llegar al peso meta, después de unas semanas en mantenimiento (planPorEtapas): quedarse, perder grasa sin perder
 * músculo (bajar al ritmo suave, con proteína alta), recomponer (en mantenimiento, con proteína alta), ganar músculo
 * (subir despacio) o decidirlo al llegar.
 */
export type Despues = 'mantener' | 'grasa' | 'recomponer' | 'musculo' | 'despues';
export const DESPUES: readonly Despues[] = ['mantener', 'grasa', 'recomponer', 'musculo', 'despues'];
/** Lo que sigue que necesita pesas: sin ellas, Moss lo dice al elegirlo. */
export const PIDEN_PESAS: readonly Despues[] = ['grasa', 'recomponer', 'musculo'];
/** Seguir bajando, solo si la meta queda al menos a esto (en kg) del peso sano mínimo. */
export const LUGAR_PARA_SEGUIR_BAJANDO = 2;

export type ParaLoQueSigue = { objetivo: ObjetivoDicho; pesoMeta: number | null; alturaCm: number; sinDeficit?: boolean };

/**
 * Lo que se puede elegir para después: sin déficit, ni perder grasa ni recomponer; bajando, perder grasa solo si
 * la meta queda a 2 kg o más del peso sano mínimo.
 */
export function opcionesDeLoQueSigue(r: ParaLoQueSigue): Despues[] {
  const lugarParaBajar = r.objetivo === 'subir' || (r.pesoMeta ?? 0) - pesoMinimoSano(r.alturaCm) >= LUGAR_PARA_SEGUIR_BAJANDO;
  return DESPUES.filter((d) => !(r.sinDeficit && (d === 'grasa' || d === 'recomponer')) && !(d === 'grasa' && !lugarParaBajar));
}

/** Lo elegido, si se puede; si no (cambió algo antes), mantener. */
export const loQueSigue = (r: ParaLoQueSigue, elegido: Despues): Despues => (opcionesDeLoQueSigue(r).includes(elegido) ? elegido : 'mantener');

// ------------------------------------------------------------ al llegar al peso meta
// Lo decidiste el 18/11/2026: al llegar, Moss lo aplica solo. «Llegó» es lo que dice el plan (planPorEtapas): el
// peso de hoy sin el atraso de la tendencia a medio kilo de la meta o pasándola, y no si la meta ya estaba pasada al
// empezar. Ese día queda fijo (si después el peso rebota medio kilo, no vuelve atrás) y desde ahí van unas semanas en
// mantenimiento y lo que sigue; con «Lo decido después», Moss pregunta. Queda en el teléfono, como un ajuste.

/** Lo que Moss ya puso en el perfil: cada etapa, una sola vez. «piso»: perdiendo grasa, llegó al peso sano mínimo. */
export type ClaveDeEtapa = 'mantenimiento' | 'pregunta' | Exclude<Despues, 'despues'> | 'piso';

export type Llegada = {
  /** El plan al que se llegó: hacia dónde iba y su peso meta. */
  objetivo: Exclude<Objetivo, 'mantener'>;
  pesoMeta: number;
  fecha: ClaveDia;
  /** Lo que sigue: lo dicho en el cuestionario o, con «Lo decido después», lo que se eligió al terminar el mantenimiento. */
  despues: Despues;
  /** Perdiendo grasa, el día en que llegó al peso sano mínimo: desde ahí, mantener. */
  piso: ClaveDia | null;
  aplicada: ClaveDeEtapa | null;
  /** Cambió el plan a mano después de llegar: Moss ya no cambia nada solo y, con ese mismo plan, no vuelve a llegar. */
  soltada: boolean;
};

export type EtapaDelPlan =
  | { cual: 'haciaLaMeta' }
  | { cual: 'mantenimiento'; hasta: ClaveDia; luego: Despues }
  | { cual: 'sigue'; que: Exclude<Despues, 'despues'>; piso: boolean }
  | { cual: 'pregunta' };

export const finDelMantenimiento = (l: Pick<Llegada, 'fecha'>) => sumarDias(l.fecha, SEMANAS_DE_MANTENIMIENTO * 7);

/** En qué etapa está hoy: hacia la meta (o soltada), el mantenimiento, lo que sigue o, sin decidirlo, la pregunta. */
export function etapaDelPlan(l: Llegada | null, hoy: ClaveDia): EtapaDelPlan {
  if (!l || l.soltada || hoy < l.fecha) return { cual: 'haciaLaMeta' };
  const hasta = finDelMantenimiento(l);
  if (hoy < hasta) return { cual: 'mantenimiento', hasta, luego: l.despues };
  if (l.despues === 'despues') return { cual: 'pregunta' };
  if (l.despues === 'grasa' && l.piso) return { cual: 'sigue', que: 'mantener', piso: true };
  return { cual: 'sigue', que: l.despues, piso: false };
}

export const claveDeEtapa = (x: EtapaDelPlan): ClaveDeEtapa | null =>
  x.cual === 'haciaLaMeta' ? null : x.cual === 'sigue' ? (x.piso ? 'piso' : x.que) : x.cual;

export type EntradaDeLaLlegada = {
  hoy: ClaveDia;
  guardada: Llegada | null;
  /** El plan de hoy: el objetivo que se usa (objetivoPermitido) y su peso meta. */
  objetivo: Objetivo;
  pesoMeta?: number | null;
  /** El peso de hoy sin el atraso de la tendencia, y el de la tendencia cuando se fijó el objetivo (como planPorEtapas). */
  nivel: number | null;
  pesoInicial?: number | null;
  /** Lo dicho en el cuestionario; sin decirlo, Moss pregunta. */
  despues: Despues | null;
  alturaCm: number;
  sinDeficit?: boolean;
};

/** La llegada que vale hoy: la guardada, la de hoy si llegó, o ninguna. */
export function llegadaDeHoy(e: EntradaDeLaLlegada): Llegada | null {
  const g = e.guardada;
  if (g && !g.soltada) {
    const bajando = g.despues === 'grasa' && !g.piso && e.hoy >= finDelMantenimiento(g);
    return bajando && e.nivel !== null && e.nivel <= pesoMinimoSano(e.alturaCm) + LLEGASTE_KG ? { ...g, piso: e.hoy } : g;
  }
  if (e.objetivo === 'mantener' || !e.pesoMeta || e.nivel === null) return g;
  if (g && g.objetivo === e.objetivo && g.pesoMeta === e.pesoMeta) return g;
  const direccion = e.objetivo === 'bajar' ? -1 : 1;
  const llego = (e.pesoMeta - e.nivel) * direccion <= LLEGASTE_KG && !(e.pesoInicial && (e.pesoMeta - e.pesoInicial) * direccion <= 0);
  if (!llego) return g;
  const despues = loQueSigue({ objetivo: e.objetivo, pesoMeta: e.pesoMeta, alturaCm: e.alturaCm, sinDeficit: e.sinDeficit }, e.despues ?? 'despues');
  return { objetivo: e.objetivo, pesoMeta: e.pesoMeta, fecha: e.hoy, despues, piso: null, aplicada: null, soltada: false };
}

/**
 * Lo que toca en cada etapa, lo que prometen las opciones de «Cuando llegues»: en el mantenimiento, en «mantener»,
 * al llegar al piso y mientras pregunta, comer lo que gastas; perder grasa, bajar al ritmo suave (0,25 % por semana)
 * con la proteína alta; recomponer, lo que gastas con la proteína de la recomposición; ganar músculo, subir al ritmo
 * sugerido. La proteína va por kilo de hoy: la grasa dicha al empezar ya no es la de ahora. Bajando o subiendo, sin
 * peso meta: no hay a dónde llegar. Hacia la meta, nada.
 */
export type LoQueToca = { objetivo: Objetivo; ritmo: Ritmo | null; recomponer: boolean; eleccion: Eleccion; sinPesoMeta: boolean };

export function loQueToca(etapa: EtapaDelPlan, r: { proteina?: NivelDeProteina | null; experiencia?: Experiencia | null; pesas: boolean }): LoQueToca | null {
  if (etapa.cual === 'haciaLaMeta') return null;
  const nivel = r.proteina ?? 'recomendada';
  const que = etapa.cual === 'sigue' && !etapa.piso ? etapa.que : 'mantener';
  if (que === 'grasa') return { objetivo: 'bajar', ritmo: 'suave', recomponer: false, eleccion: { pct: RITMOS.bajar.suave, proteinaPorKg: PROTEINA_POR_NIVEL.bajar.alta }, sinPesoMeta: true };
  if (que === 'musculo') {
    const ritmo = ritmoSugerido('subir', r.pesas ? r.experiencia : null);
    return { objetivo: 'subir', ritmo, recomponer: false, eleccion: { pct: RITMOS.subir[ritmo], proteinaPorKg: PROTEINA_POR_NIVEL.subir[nivel] }, sinPesoMeta: true };
  }
  const recomponer = que === 'recomponer';
  return { objetivo: 'mantener', ritmo: null, recomponer, eleccion: { pct: null, proteinaPorKg: PROTEINA_POR_NIVEL[recomponer ? 'recomponer' : 'mantener'][nivel] }, sinPesoMeta: false };
}

const CLAVES_DE_ETAPA: readonly ClaveDeEtapa[] = ['mantenimiento', 'pregunta', 'mantener', 'grasa', 'recomponer', 'musculo', 'piso'];
const esDia = (x: unknown): x is ClaveDia => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** Lo guardado, si tiene forma. */
export function llegadaDe(x: unknown): Llegada | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const objetivo = unoDe(['bajar', 'subir'] as const, o.objetivo);
  const despues = unoDe(DESPUES, o.despues);
  if (!objetivo || !despues || typeof o.pesoMeta !== 'number' || !Number.isFinite(o.pesoMeta) || !esDia(o.fecha)) return null;
  return { objetivo, pesoMeta: o.pesoMeta, fecha: o.fecha, despues, piso: esDia(o.piso) ? o.piso : null, aplicada: unoDe(CLAVES_DE_ETAPA, o.aplicada), soltada: o.soltada === true };
}

// ------------------------------------------------------------ la proteína
export type NivelDeProteina = 'baja' | 'recomendada' | 'alta';
export const NIVELES_DE_PROTEINA: readonly NivelDeProteina[] = ['baja', 'recomendada', 'alta'];

/**
 * Los gramos por kilo de cada nivel. La recomendada es la de siempre (metas.ts) y la recomposición va
 * más alta (Barakat y otros, 2020). Todo entre 1,2 y 2,2: debajo no alcanza para cuidar el músculo
 * entrenando; arriba, más no suma (Morton y otros, 2018).
 */
export const PROTEINA_POR_NIVEL: Record<ObjetivoDicho, Record<NivelDeProteina, number>> = {
  bajar: { baja: 1.6, recomendada: 2.0, alta: 2.2 },
  mantener: { baja: 1.2, recomendada: 1.6, alta: 2.0 },
  subir: { baja: 1.4, recomendada: 1.8, alta: 2.2 },
  recomponer: { baja: 1.8, recomendada: 2.0, alta: 2.2 },
};
export const PROTEINA_POR_KG_MINIMA = 1.2;
export const PROTEINA_POR_KG_MAXIMA = 2.2;
/**
 * La grasa típica de la gente de esos estudios. Con la grasa dicha, la proteína va por la masa magra:
 * un poco más para alguien muy magro y menos con mucha grasa, siempre entre 1,2 y 2,2 g por kilo.
 */
const GRASA_DE_REFERENCIA: Record<Sexo, number> = { m: 15, f: 25 };

export function proteinaDelNivel(r: PersonaDelCuestionario & { objetivo: ObjetivoDicho; proteina?: NivelDeProteina }): number {
  const porKg = PROTEINA_POR_NIVEL[objetivoUsado(r)][r.proteina ?? 'recomendada'];
  const gramos = usaGrasa(r) ? (porKg * masaMagra(r.pesoKg, r.grasa!.pct)) / (1 - GRASA_DE_REFERENCIA[r.sexo] / 100) : porKg * r.pesoKg;
  return limitar(gramos, PROTEINA_POR_KG_MINIMA * r.pesoKg, PROTEINA_POR_KG_MAXIMA * r.pesoKg);
}

// ------------------------------------------------------------ el día
/**
 * A qué hora suele hacer cada comida, en minutos desde la medianoche (null: no la suele hacer). Son sus
 * horas de comer, no «avisarme a esa hora»: eso se elige aparte, en Perfil › Avisos.
 */
export type Horarios = Record<Exclude<Comida, 'snack'>, number | null>;
/** A qué hora se despierta y se acuesta (minutos del reloj) y si el fin de semana es igual o más tarde. */
export type SuenoDicho = { despertar: number; acostarse: number; finDeSemana: 'igual' | 'tarde' };
/** Lo que trae la pregunta sin tocarla: no dice nada de la persona. */
export const SUENO_DE_FABRICA: SuenoDicho = { despertar: 7 * 60, acostarse: 23 * 60, finDeSemana: 'igual' };
/**
 * De lo dicho a lo de siempre, en minutos: de acostarse a dormirse, media hora; con «más tarde», una hora más el sábado y
 * el domingo; y entre dormirse y despertarse, de 4 a 14 horas. La estimación aguanta alrededor de una hora de error en la
 * hora de dormirse (la simulación del 30/11/2026), y acostarse suele ser antes de dormirse: son convenciones.
 */
const DICHO = { hastaDormirte: 30, finDeSemana: 60, minimo: 240, maximo: 840 };
/**
 * Lo de siempre que dijiste en el cuestionario, para estimar las primeras noches (habitualDe, en sinReloj.ts, pide tres):
 * sin eso, la regla usaba las mismas horas para todos, y a quien se duerme a las 21:30 mirar la hora a medianoche le
 * cortaba la noche. Con `noches` en 0, estimarNoche sabe que son horas dichas: solo pueden adelantar las suyas (y
 * correr dónde busca la noche sin ventana), y no mueven la confianza ni el rango. Si
 * las horas vinieron de Salud (sin el fin de semana), ya son las de dormirse. null si quedó la respuesta de fábrica o las
 * horas no pueden ser.
 */
export function habitualDicho(s: RespuestasGuardadas['sueno'], clave: ClaveDia): Habitual | null {
  if (!s) return null;
  const deSalud = s.finDeSemana === null;
  if (!deSalud && s.despertar === SUENO_DE_FABRICA.despertar && s.acostarse === SUENO_DE_FABRICA.acostarse) return null;
  const desdeLas18 = (minutos: number) => (minutos + 6 * 60) % (24 * 60);
  const corre = s.finDeSemana === 'tarde' && [6, 0].includes(diaDeLaSemana(clave)) ? DICHO.finDeSemana : 0;
  const dormirse = desdeLas18(s.acostarse) + (deSalud ? 0 : DICHO.hastaDormirte) + corre;
  const despertar = desdeLas18(s.despertar) + corre;
  const dura = despertar - dormirse;
  return dura >= DICHO.minimo && dura <= DICHO.maximo ? { dormirse, despertar, noches: 0 } : null;
}
/** Con estas noches en Salud, el sueño ya se sabe y no se pregunta. */
export const NOCHES_PARA_NO_PREGUNTAR = 3;

// ------------------------------------------------------------ el peso meta
type Direccion = Exclude<Objetivo, 'mantener'>;

/**
 * Entre qué pesos se elige, de a medio kilo: bajando, desde un IMC de 18,5 hasta 1 kg menos; subiendo,
 * de 1 kg más a un 30 % más. A medio kilo ya no hay camino (progreso.ts): si bajar no tiene lugar, null.
 */
export function rangoDelPesoMeta(pesoKg: number, alturaCm: number, direccion: Direccion): readonly [number, number] | null {
  const arriba = (x: number) => Math.ceil(x * 2 - 1e-9) / 2;
  const abajo = (x: number) => Math.floor(x * 2 + 1e-9) / 2;
  const desde = direccion === 'bajar' ? arriba(pesoMinimoSano(alturaCm)) : arriba(pesoKg + 1);
  const hasta = direccion === 'bajar' ? abajo(pesoKg - 1) : abajo(Math.min(RANGOS_DEL_CUESTIONARIO.pesoKg[1], pesoKg * 1.3));
  return desde <= hasta ? [desde, hasta] : null;
}

/** El que se propone: un 5 % menos o más, de a medio kilo, dentro de lo que se puede elegir. */
export function pesoMetaSugerido(pesoKg: number, alturaCm: number, direccion: Direccion): number | null {
  const rango = rangoDelPesoMeta(pesoKg, alturaCm, direccion);
  if (!rango) return null;
  return limitar(Math.round(pesoKg * (direccion === 'bajar' ? 0.95 : 1.05) * 2) / 2, rango[0], rango[1]);
}

// ------------------------------------------------------------ la meta de arranque
export type Respuestas = PersonaDelCuestionario & {
  movimiento: Movimiento;
  entreno: EntrenoDicho | null;
  objetivo: ObjetivoDicho;
  ritmo: Ritmo;
  /** Con una fecha elegida (D35), el ritmo que pide, en % del peso por semana; si no, el de `ritmo`. */
  pct?: number | null;
  estilo?: Estilo;
  proteina?: NivelDeProteina;
};

export type MetaDelCuestionario = {
  gasto: Gasto;
  metas: Macros;
  /** Lo que se guarda: bajar, mantener o subir, si es recomposición y el nivel de actividad que más se parece. */
  objetivo: Objetivo;
  recomponer: boolean;
  actividad: Actividad;
};

/**
 * El ritmo de la fecha elegida que usa la meta, en % del peso por semana. Una fecha nunca pide más que el borde
 * de lo exigente (bajando, el 1 %, sin pasar de un kilo por semana ni de 1.000 kcal por día; subiendo, el 0,5 %)
 * y, bajando antes de los 18, más que el recomendado (como ritmoPermitido). El plan que se muestra llega a ese
 * ritmo, más tarde que la fecha. Sin fecha, o si no cambia el peso, null.
 */
export function pctDelPlan(r: Pick<Respuestas, 'edad' | 'objetivo' | 'pct' | 'sinDeficit' | 'pesoKg'>): number | null {
  const objetivo = objetivoGuardado(objetivoUsado(r));
  if (objetivo === 'mantener' || r.pct == null || !(r.pct > 0)) return null;
  if (objetivo === 'subir') return Math.min(r.pct, bordeDe('subir', 'exigente', r.pesoKg));
  const menor = r.edad < MAYORIA_DE_EDAD ? Math.abs(RITMOS.bajar.recomendado) : Infinity;
  return Math.min(r.pct, bordeDe('bajar', 'exigente', r.pesoKg), menor);
}

/**
 * Lo que el control de cada semana tiene que seguir de lo elegido (metas.ts, Eleccion): la proteína del nivel,
 * por kilo de hoy, y el ritmo con su signo, el de la fecha o el de la recomposición con mucha grasa. Con eso,
 * metaPara da la misma meta que metaDelCuestionario; se guarda con el perfil cuando la app tenga el cuestionario nuevo.
 */
export function eleccionDe(r: Respuestas): Eleccion {
  const usado = objetivoUsado(r);
  const pct = pctDelPlan(r);
  const conSigno = usado === 'recomponer' ? (ajusteDeRecomposicion(r) < 0 ? RITMOS.bajar.suave : null)
    : pct === null ? null : objetivoGuardado(usado) === 'bajar' ? -pct : pct;
  return { proteinaPorKg: proteinaDelNivel(r) / r.pesoKg, pct: conSigno };
}

/**
 * El gasto más o menos el ritmo, nunca debajo del piso ni en déficit si no se puede, con la proteína del
 * nivel elegido; sin déficit, sin keto (metas.ts, estiloPermitido). Con los cuidados marcados, la de
 * cuidados.ts (metaDelCuestionarioConCuidados).
 */
export function metaDelCuestionario(r: Respuestas): MetaDelCuestionario {
  const gasto = gastoEstimado(r);
  const usado = objetivoUsado(r);
  const objetivo = objetivoGuardado(usado);
  const pct = pctDelPlan(r);
  let ajuste = 0;
  if (usado === 'recomponer') ajuste = ajusteDeRecomposicion(r);
  else if (pct !== null) ajuste = ((objetivo === 'bajar' ? -1 : 1) * (pct / 100) * r.pesoKg * KCAL_POR_KG) / 7;
  else ajuste = ajusteDiario(objetivo, ritmoPermitido({ edad: r.edad, objetivo, ritmo: r.ritmo }), r.pesoKg);
  const kcal = Math.max(pisoDe(r.sexo), aDiez(gasto.total + ajuste));
  return {
    gasto,
    metas: macrosConProteina(kcal, r.pesoKg, proteinaDelNivel(r), estiloPermitido(r.estilo ?? 'equilibrada', r.sinDeficit)),
    objetivo,
    recomponer: usado === 'recomponer',
    actividad: actividadEquivalente(gasto),
  };
}

// ------------------------------------------------------------ lo que queda guardado
/**
 * Perfil › Entrenamiento con lo del cuestionario: el horario de los avisos (horarioDeLosAvisos, que hoy lleva
 * uno) y, al lado, los deportes con sus sesiones, el viaje, el partido y la categoría de peso. Sin entrenar, null.
 */
export function entrenoParaGuardar(e: EntrenoDicho | null): Entreno | null {
  const horario = e && horarioDeLosAvisos(e);
  if (!e || !horario) return null;
  return { ...horario, viaje: e.viaje, tipos: [...e.tipos], sesiones: e.sesiones.map((s) => ({ ...s, dias: [...s.dias] })), partidos: e.partidos ?? null, categoriaDePeso: e.categoriaDePeso ?? null };
}

/**
 * Los deportes para los consejos (segunElDeporte.ts), de lo guardado. Con lo del cuestionario, sus deportes y
 * sesiones, mientras el horario siga siendo el que sale de ellos (si se cambió a mano en Perfil, vale lo de
 * Perfil). Con un solo tipo de Perfil, ese; «mixta» no dice qué deporte es (pesas con fútbol no es pesas con
 * bici), así que no cuenta: las reglas del deporte callan antes que adivinar.
 */
export function deportesDe(e: Entreno | null | undefined): Pick<EntrenoDicho, 'tipos' | 'sesiones' | 'partidos'> | null {
  if (!e || !e.dias.length) return null;
  if (e.tipos?.length && e.sesiones?.length) {
    const h = horarioDeLosAvisos({ tipos: e.tipos, sesiones: e.sesiones });
    const igual = !!h && h.tipo === e.tipo && h.hora === e.hora && h.minutos === e.minutos && h.dias.length === e.dias.length && h.dias.every((d) => e.dias.includes(d));
    if (igual) return { tipos: [...e.tipos], sesiones: e.sesiones, partidos: e.partidos ?? null };
  }
  if (e.tipo === 'mixta') return null;
  return { tipos: [e.tipo], sesiones: [{ tipo: e.tipo, dias: e.dias, hora: e.hora, minutos: e.minutos }], partidos: null };
}

/** Los deportes que muestra Perfil › Entrenamiento: los del cuestionario o, con el horario de antes, el de su tipo. */
export function deportesDePerfil(e: Pick<Entreno, 'tipo' | 'tipos'>): Deporte[] {
  if (e.tipos?.length) return DEPORTES.filter((d) => e.tipos!.includes(d));
  return [e.tipo === 'resistencia' ? 'resistencia' : e.tipo === 'mixta' ? 'equipo' : 'fuerza'];
}

/** Lo que cambia Perfil › Entrenamiento: su horario (uno solo), los deportes, el viaje, el partido, la carrera y la categoría de peso. */
export type CambiosDelEntreno = Partial<Pick<Entreno, 'dias' | 'hora' | 'minutos' | 'tipos' | 'viaje' | 'partidos' | 'carrera' | 'categoriaDePeso'>>;

/**
 * Perfil › Entrenamiento con un cambio. Perfil muestra un solo horario (el de los avisos) y el cuestionario guarda
 * una sesión por deporte: para que los consejos del deporte sigan valiendo (deportesDe), las sesiones acompañan al
 * horario. Un día nuevo va a la sesión principal y el que se saca sale de todas; la hora y la duración son las de la
 * principal; un deporte nuevo entra con el horario que se ve y el que se saca se lleva su sesión (y sus días, si
 * eran solo suyos). El partido queda solo con partidos o choques; la carrera, con correr, bici o nadar; la
 * categoría de peso, con combate. Sin ningún deporte no hay cambio: al menos uno.
 */
export function entrenoConCambios(e: Entreno, cambios: CambiosDelEntreno): Entreno {
  const deAntes = deportesDePerfil(e);
  const validas = deportesDe(e);
  // Las sesiones de ahora: las del cuestionario mientras valgan; si no, cada deporte con el horario que se ve.
  let sesiones: SesionDicha[] = validas && e.tipos?.length
    ? validas.sesiones.map((s) => ({ ...s, dias: [...s.dias] }))
    : deAntes.map((tipo) => ({ tipo, dias: [...e.dias], hora: e.hora, minutos: e.minutos }));
  let tipos = deAntes;
  if (cambios.tipos) {
    const nuevos = DEPORTES.filter((d) => cambios.tipos!.includes(d));
    if (nuevos.length) {
      sesiones = sesiones.filter((s) => nuevos.includes(s.tipo));
      for (const tipo of nuevos) if (!sesiones.some((s) => s.tipo === tipo)) sesiones.push({ tipo, dias: [...e.dias], hora: e.hora, minutos: e.minutos });
      tipos = nuevos;
    }
  }
  // La principal, como en horarioDeLosAvisos: la de más días y, con empate, la primera.
  const principal = () => sesiones.reduce((a, b) => (new Set(b.dias).size > new Set(a.dias).size ? b : a));
  if (cambios.dias) {
    const dias = SEMANA.filter((d) => cambios.dias!.includes(d));
    const habia = new Set(sesiones.flatMap((s) => s.dias));
    const p = principal();
    p.dias = SEMANA.filter((d) => p.dias.includes(d) || (dias.includes(d) && !habia.has(d)));
    for (const s of sesiones) s.dias = s.dias.filter((d) => dias.includes(d));
  }
  if (cambios.hora !== undefined) principal().hora = cambios.hora;
  if (cambios.minutos !== undefined) principal().minutos = cambios.minutos;
  const h = horarioDeLosAvisos({ tipos, sesiones })!;
  const preguntas = preguntasDelEntreno(tipos);
  const viaje = 'viaje' in cambios ? cambios.viaje : e.viaje;
  const partidos = 'partidos' in cambios ? cambios.partidos : e.partidos;
  const categoriaDePeso = 'categoriaDePeso' in cambios ? cambios.categoriaDePeso : e.categoriaDePeso;
  const carrera = tipos.includes('resistencia') ? ('carrera' in cambios ? cambios.carrera : e.carrera) ?? null : null;
  return {
    ...h, ...(typeof viaje === 'number' ? { viaje } : {}), tipos, sesiones,
    partidos: preguntas.partidos ? partidos ?? null : null,
    categoriaDePeso: preguntas.categoriaDePeso ? categoriaDePeso ?? null : null,
    ...(carrera ? { carrera } : {}),
  };
}

/**
 * Lo del cuestionario nuevo que no tiene columna en la cuenta (moss.perfiles): queda en el teléfono. El objetivo,
 * el ritmo, el reparto, el peso meta, la dieta y «sin déficit» van con el perfil; el entreno, en Perfil ›
 * Entrenamiento (entrenoParaGuardar). `eleccion` es lo que el control de cada semana sigue de lo elegido.
 */
export type RespuestasGuardadas = {
  movimiento: Movimiento;
  grasa: GrasaDicha | null;
  experiencia: Experiencia | null;
  despues: Despues | null;
  proteina: NivelDeProteina;
  recomponer: boolean;
  /** La fecha elegida para llegar al peso meta (D35); con un ritmo, null. */
  fecha: ClaveDia | null;
  eleccion: Eleccion;
  horarios: Horarios;
  /** Con las noches de Salud, de ahí (sin el fin de semana); si no, lo dicho. */
  sueno: { despertar: number; acostarse: number; finDeSemana: SuenoDicho['finDeSemana'] | null } | null;
  /** Si los datos vinieron de Salud. */
  salud: boolean;
};

const unoDe = <T extends string>(lista: readonly T[], x: unknown): T | null => (lista.includes(x as T) ? (x as T) : null);
const minutos = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 1440 ? x : null);

/** Lo guardado, si tiene forma: lo que no se entiende queda en lo de fábrica, y sin movimiento no hay nada. */
export function respuestasDe(x: unknown): RespuestasGuardadas | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  const movimiento = unoDe(MOVIMIENTOS, o.movimiento);
  if (!movimiento) return null;
  const g = o.grasa as Partial<GrasaDicha> | null | undefined;
  const grasa = g && unoDe(['dicha', 'imagen', 'cinta'] as const, g.como) && typeof g.pct === 'number' && Number.isFinite(g.pct) ? { como: g.como!, pct: g.pct } : null;
  const el = (o.eleccion ?? {}) as Eleccion;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const h = (o.horarios ?? {}) as Record<string, unknown>;
  const horarios = Object.fromEntries((['desayuno', 'almuerzo', 'merienda', 'cena'] as const).map((c) => [c, minutos(h[c])])) as Horarios;
  const s = o.sueno as Record<string, unknown> | null | undefined;
  const despertar = minutos(s?.despertar);
  const acostarse = minutos(s?.acostarse);
  return {
    movimiento,
    grasa,
    experiencia: unoDe(['principiante', 'intermedio', 'avanzado'] as const, o.experiencia),
    despues: unoDe(DESPUES, o.despues),
    proteina: unoDe(NIVELES_DE_PROTEINA, o.proteina) ?? 'recomendada',
    recomponer: o.recomponer === true,
    fecha: typeof o.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.fecha) ? o.fecha : null,
    eleccion: { proteinaPorKg: num(el.proteinaPorKg), pct: num(el.pct) },
    horarios,
    sueno: despertar !== null && acostarse !== null ? { despertar, acostarse, finDeSemana: unoDe(['igual', 'tarde'] as const, s?.finDeSemana) } : null,
    salud: o.salud === true,
  };
}
