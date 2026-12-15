// El almacén: el estado de Moss en el teléfono. Local primero: cada cambio se ve al instante y se
// guarda atrás, en orden, sin que la pantalla espere. La sincronización (sincronizar.ts) sube lo
// pendiente a la cuenta y mezcla acá lo que baja. Tiene los hábitos y el cielo, el perfil, las
// metas y el peso, y lo que se come (src/dominio/registros.ts).

import type { Calidad } from '@/cielo/mundo';
import type { Constelacion } from '@/datos/catalogo';
import type { Sistema } from '@/dominio/cantidades';
import { COMIDAS, CON_HORA, horasCorridas, type Comida } from '@/dominio/comidas';
import { metaConAscentDe, pesoUnico, type GimnasioDeAscent, type PesoCompartido } from '@/dominio/conAscent';
import { asignar, mismosPeriodos, periodoDe, type Periodo } from '@/dominio/constelaciones';
import { medidaValida, SITIOS, type Centimetros, type Medidas } from '@/dominio/cuerpo';
import { controlSemanal, tendencia, ultimoDiaDeControl, type Peso } from '@/dominio/control';
import { claveDeMarca, mismoResumen, rehacerDia, resumirDia, seEnciendeSola, type Dia, type Marca, type Origen } from '@/dominio/dias';
import { CORTE_DE_FABRICA, CORTES, diaDeLaSemana, diaLogico, minutosEnElDia, partesDe, sumarDias, type ClaveDia, type DiaSemana } from '@/dominio/fechas';
import type { Entreno } from '@/dominio/alrededorDelEntreno';
import {
  claveDeEtapa, DEPORTES, deportesDePerfil, etapaDelPlan, llegadaDe, llegadaDeHoy, loQueSigue, loQueToca, respuestasDe, type Despues, type EtapaDelPlan, type Llegada, type RespuestasGuardadas,
} from '@/dominio/cuestionario';
import { controlConCuidados, cuidadosDe, metaConCuidados, reglasDe, sinDeficitDe, type CuidadosGuardados, type Reglas } from '@/dominio/cuidados';
import { archivar, cantidadesPorDia, habitosDelDia, metaDeComida, type DatoDeSalud, type Habito } from '@/dominio/habitos';
import { logrosNuevos, type Logro } from '@/dominio/logros';
import {
  edadDe, metaManual, metaPara, metaRepartida, metasIniciales, motivoParaNo, objetivoDelDia, objetivoPermitido, pesoMinimoSano,
  type Cuestionario, type Eleccion, type Macros, type MetaGuardada, type Objetivo, type ObjetivosPorDia, type Perfil,
} from '@/dominio/metas';
import { limpiarNombre, type Nombre } from '@/dominio/nombre';
import { diaDeLosPendientes, limpiarPendiente, pendientesDe, pendientesLlenos, pendientesVigentes, type Pendiente } from '@/dominio/pendientes';
import { nivelDeHoy, pctDeHoy, pctParaLaMeta, plazoElegidoDe, plazoVigente, ritmoConRango, type PlazoElegido } from '@/dominio/progreso';
import { adaptarRegistros, PREFERENCIAS_DE_FABRICA, sugerenciasQueSobran, type ComidaPlaneada, type Preferencias } from '@/dominio/plan';
import { horasDeComer, noSueleComer, type DeDondeSale } from '@/dominio/recordatorios';
import {
  aguaDelDia, borrado, claveDeFavorito, COMIDAS_DEL_DIA, comidasParaElControl, confirmar, diaCompleto, copiar, cumpleLaComida, delDia, restaurado,
  type AlimentoPropio, type Fuente, type Item, type Receta, type Registro, type TomaDeAgua,
} from '@/dominio/registros';
import { aplicar, ganadores, type Datos } from './mezclar';
import { nochesParaGuardar, type LoDeSalud, type NocheGuardada } from '@/salud/convertir';
import { NECESIDADES, type Cara, type NochePropia } from '@/dominio/sueno';
import { aceptadaSinCambios, conNochesDeMoss, MARGENES, margenParaDormirte, NOCHES_QUE_SE_REARMAN, sinLasRestas } from '@/dominio/sinReloj';
import type { AvisoDeHabito, Avisos, Despertador, HorarioDeSueno } from '@/dominio/avisos';
import { RESPUESTAS_DEL_DESAYUNO, type RespuestaDelDesayuno } from '@/dominio/sigueElDespertar';
import { DE_COMIDA, NOMBRE, nombreDeAjuste, sinCambios, type Coleccion, type DeComida, type Guardado, type ListasDeComida, type Repositorio } from './repositorio';

/**
 * A qué hora te despertaste y cuándo lo supo Moss, en minutos desde la medianoche de ese día. `soloAlAbrir`: solo lo dice
 * haber abierto Moss (soloAlAbrir, en sigueElDespertar.ts).
 */
export type Despertar = { despertar: number; sabido: number; soloAlAbrir?: true };

/** Los avisos que se eligen; los de comida van aparte, en `recordatorios`. */
export type AjustesDeAvisos = Omit<Avisos, 'comidas'>;
/** Tus horas de comer puestas a mano, en minutos desde la medianoche. */
export type HorasAMano = Partial<Record<(typeof CON_HORA)[number], number>>;

/**
 * Lo que se come, por colección y por clave: de los registros y el agua, los de los últimos
 * DIAS_DE_COMIDA días. Lo borrado sigue acá con su marca (la marca también sube): las pantallas
 * muestran `vigentes`.
 */
export type MapasDeComida = { [C in Coleccion]: Map<string, DeComida[C]> };

export type Estado = MapasDeComida & {
  listo: boolean;
  hoy: ClaveDia;
  habitos: Habito[];
  periodos: Periodo[];
  dias: Map<ClaveDia, Dia>;
  /** Solo las de los últimos días: lo anterior ya está resumido en `dias`. */
  marcas: Map<string, Marca>;
  logros: Logro[];
  /** Las respuestas del cuestionario; hasta contestarlo, nada. */
  perfil: Perfil | null;
  /** Tu nombre, con la hora de su cambio (src/dominio/nombre.ts): va aparte del perfil y sube a la cuenta. Sin nombre, null. */
  nombre: Nombre | null;
  /** Las metas de comida desde cada fecha, de la más vieja a la más nueva. */
  metas: MetaGuardada[];
  pesos: Peso[];
  /** Métrico o imperial, si se eligió en Perfil; sin elegir, el del país del teléfono. Queda en el teléfono. */
  sistema: Sistema | null;
  /** Los bloques de Inicio: en qué orden y cuáles se ven. Sin elegir, los de fábrica. Queda en el teléfono. */
  inicio: { orden: string[]; visibles: string[] } | null;
  /** Las comidas que avisan si no se anotaron; apagados, null. Queda en el teléfono. */
  recordatorios: Comida[] | null;
  /** La hora de dormir, el aviso de cada hábito y cuántos por día (src/dominio/avisos.ts). Queda en el teléfono. */
  avisos: AjustesDeAvisos;
  /** Tus horas de comer que cambiaste a mano (horasDeComer, en recordatorios.ts): quedan fijas. Queda en el teléfono. */
  horasDeComer: HorasAMano;
  /** La calidad de las animaciones, si se eligió en Perfil; sin elegir, la automática. Queda en el teléfono. */
  calidad: Calidad | null;
  /**
   * Cuándo estuvo Moss abierta los últimos tres días (desde y hasta, en milisegundos): sin reloj, es lo
   * más exacto para saber que estabas despierto (spec/sueno.md, «Sin reloj»). Queda en el teléfono.
   */
  uso: [number, number][];
  /**
   * El día que sigue tu despertar (spec/avisos.md): a qué hora te despertaste de verdad cada día y cuándo lo supo Moss,
   * en minutos desde la medianoche, y qué contestaste a «¿Desayunas hoy?». Las últimas dos semanas; quedan en el teléfono.
   */
  despertares: Partial<Record<ClaveDia, Despertar>>;
  desayunos: Partial<Record<ClaveDia, RespuestaDelDesayuno>>;
  /**
   * El objetivo con que se midieron las calorías de cada día (objetivoPermitido), anotado mientras era hoy: un día que ya
   * pasó se vuelve a medir con el suyo (objetivoDelDia). Las últimas dos semanas; queda en el teléfono.
   */
  objetivos: ObjetivosPorDia;
  /**
   * «Lo que hay que hacer hoy» (src/dominio/pendientes.ts): lo que anotas por la noche en Sueño, cada uno con el día
   * en que hay que hacerlo. Los de la última semana; quedan en el teléfono.
   */
  pendientes: Pendiente[];
  /** El ritmo o la fecha elegidos en Progreso › Ritmo y plazo (D35); sin elegir, null. Queda en el teléfono. */
  plazo: PlazoElegido | null;
  /**
   * El día en que cambió el objetivo o el peso meta después de la entrada: el camino se mide desde la tendencia de ese
   * día. Sin cambiarlos, null (vale el de la primera meta). Queda en el teléfono.
   */
  inicioDelObjetivo: ClaveDia | null;
  /** Cuándo llegaste al peso meta y lo que Moss ya aplicó de lo que sigue (cuestionario.ts, Llegada); sin llegar, null. Queda en el teléfono. */
  llegada: Llegada | null;
  /** El país de los alimentos (ISO 3166-1), elegido en Perfil aparte del idioma; sin elegir, el del teléfono. Queda en el teléfono. */
  paisDeAlimentos: string | null;
  /** De cuál aparato sale la noche (su id en Salud), si se eligió en Perfil › Aparatos; sin elegir, la automática. Queda en el teléfono. */
  fuenteDelSueno: string | null;
  /** Los números de la comida (las calorías y los gramos), o solo las figuras y las barras. Queda en el teléfono. */
  numeros: boolean;
  /** Cómo se ven las calorías del día (Todo lo de hoy): la luna, un anillo, un arco, la barra por comidas o los anillos de los macros. Queda en el teléfono. */
  kcal: EstiloDeKcal;
  /** Cuándo entrenás, del cuestionario o puesto a mano (Perfil › Entrenamiento); queda en el teléfono. */
  entreno: Entreno | null;
  /**
   * Con Ascent vinculada, sus sesiones (las pone ascent.ts; sin vínculo, null): los avisos y qué comer antes y después las
   * usan en lugar del horario de Perfil (sesionesConAscent). En memoria, como la variable de la meta.
   */
  gimnasio: GimnasioDeAscent | null;
  /** Lo del cuestionario nuevo que no va con el perfil (cuestionario.ts, RespuestasGuardadas). Queda en el teléfono. */
  respuestas: RespuestasGuardadas | null;
  /** Los cuidados de salud marcados (cuidados.ts): son datos de salud y quedan solo en el teléfono; a la cuenta va «sin déficit». */
  cuidados: CuidadosGuardados | null;
  /** Si se ve qué comer antes y después de entrenar («No mostrar más» lo apaga). */
  verEntreno: boolean;
  /** Desde cuándo toma creatina, de Perfil › Entrenamiento (conCreatinaNueva, en control.ts). Queda en el teléfono. */
  creatina: ClaveDia | null;
  /** Lo que cada uno quiere decir con sus palabras al decir la comida: «leche» es la descremada (por id). Queda en el teléfono. */
  alias: Record<string, number>;
  /**
   * Si se manda, sin la cuenta, lo que se busca y no se encuentra (src/almacen/buzon.ts). Lo elige la
   * persona en la entrada o en Perfil, y empieza apagado (guía 5.1.1 de Apple). Queda en el teléfono.
   */
  mandarBusquedas: boolean;
  /** La entrada terminada en este teléfono: hasta entonces no se entra a la app, aunque la cuenta traiga un perfil. */
  entradaHecha: boolean;
  /** Por dónde iba la entrada, para retomarla si se cerró la app en la mitad (lo guarda Entrada.tsx). */
  avanceDeEntrada: unknown;
  /** Lo de Salud, leído al abrir la app y al volver (src/salud/leer.ts): en memoria, no se guarda ni sube. */
  salud: LoDeSalud | null;
  /**
   * Lo mínimo de las noches de Salud de la última vez que se leyó (nochesParaGuardar, D45): con eso los avisos se arman
   * igual mientras Salud no se puede leer (de fondo, con el iPhone bloqueado). Queda en el teléfono, fuera de la copia de
   * seguridad, y no sube. Vacío si este teléfono no usa Salud; null si todavía no se sabe.
   */
  nochesDeSalud: NocheGuardada[] | null;
  /**
   * A qué hora empieza el día, en minutos desde la medianoche (D32): lo de antes cuenta para el día
   * anterior. De fábrica, las 4. Queda en el teléfono.
   */
  corte: number;
  /**
   * El margen para dormirte, en minutos, si lo elegiste en Sueño › Afinar (o en «Tardo en dormirme»: es el
   * mismo ajuste); sin elegir, null: el de fábrica (margenParaDormirte, en sinReloj.ts). Queda en el teléfono.
   */
  latencia: number | null;
  /**
   * Tu horario (Sueño › Esta noche › Tu horario, 10/12/2026): la hora a la que quieres despertarte o dormirte, entre
   * semana y el fin de semana; sin elegir, null: tu hora de siempre. Queda en el teléfono.
   */
  horarioDeSueno: HorarioDeSueno | null;
  /**
   * El despertador de Moss, como lo vio Moss la última vez (lo lee actualizarSalud, al abrir y al volver, y lo pone Afinar): su hora
   * es la de despertarte esas mañanas (horasDeSueno). Queda en el teléfono, así también lo sabe la tarea de fondo.
   */
  despertador: Despertador | null;
  /**
   * Si las noches estimadas de las últimas dos semanas ya se rehicieron con la regla del 17/11/2026
   * (rehacerLasNoches, en src/salud/nocheSinReloj.ts): se hace una sola vez en cada teléfono.
   */
  suenoRehecho: boolean;
  /** Lo mismo con los despertares del 28/11/2026 (agarrar el teléfono de noche ya no la corta): una sola vez en cada teléfono. */
  suenoConDespertares: boolean;
  /**
   * Lo que necesitás dormir, en minutos, si lo elegiste («Necesito dormir»); sin elegir, null: vale lo de tu
   * edad (necesidad, en sueno.ts, que además lo deja dentro de lo de tu edad). Queda en el teléfono.
   */
  necesidad: number | null;
  /** Para que cada usuario reciba su propio orden del catálogo. */
  semilla: string;
  /** Sube con cada cambio. */
  version: number;
  /** Sube solo cuando cambia la forma del cielo: el día, los hábitos o sus constelaciones. */
  forma: number;
};

export type Opciones = {
  abrir: () => Promise<Repositorio>;
  catalogo: Constelacion[];
  /** El reloj y la zona del teléfono. Los tests ponen los suyos. */
  ahora?: () => Date;
  zona?: () => string | undefined;
  /** Los hábitos de la primera vez, hasta que exista el editor (etapa 9). */
  sembrar?: (hoy: ClaveDia) => Habito[];
  nuevaSemilla?: () => string;
  /** El id de lo que se crea (registros, recetas…). Los tests ponen el suyo. */
  nuevoId?: () => string;
  /**
   * Lo de Ascent que mueve la meta, como quedó guardado en el teléfono (gimnasioGuardado, en ascent.ts): al arrancar, Ascent
   * todavía no leyó lo suyo, y sin esto las estrellas de la comida se medían con la base y volvían cuando llegaba.
   */
  gimnasioGuardado?: (ajustes: Record<string, string>) => GimnasioDeAscent | null;
};

/** Cuántos días de marcas se tienen a mano: alcanzan para deshacer y para los días recién vividos. */
export const DIAS_DE_MARCAS = 14;
/** Cuántos días de lo comido se tienen a mano: alcanzan para el control (tres semanas), el mes y lo que solés comer. */
export const DIAS_DE_COMIDA = 120;

/** Lo que va en los ajustes del teléfono no se sincroniza: la canasta, las unidades, Inicio, los recordatorios, la calidad y cuándo se usó Moss. */
const CANASTA = 'canasta';
const SISTEMA = 'sistema';
const INICIO = 'inicio';
const RECORDATORIOS = 'recordatorios';
const AVISOS = 'avisos';
const HORAS_DE_COMER = 'horasDeComer';
const CALIDAD = 'calidad';
const CALIDADES: readonly Calidad[] = ['alta', 'media', 'baja'];
const USO = 'uso';
const DESPERTARES = 'despertares';
const DESAYUNOS = 'desayunos';
const OBJETIVOS = 'objetivos';
/** Cuántos días de despertares y de respuestas del desayuno se guardan. */
const DIAS_DEL_DESPERTAR = 14;
const PENDIENTES = 'pendientes';
const PLAZO = 'plazo';
const INICIO_DEL_OBJETIVO = 'inicioDelObjetivo';
const LLEGADA = 'llegada';
const PAIS = 'paisDeAlimentos';
const FUENTE_DEL_SUENO = 'fuenteDelSueno';
const NUMEROS = 'numeros';
const KCAL = 'kcal';
export const ESTILOS_DE_KCAL = ['luna', 'anillo', 'arco', 'barra', 'macros'] as const;
export type EstiloDeKcal = (typeof ESTILOS_DE_KCAL)[number];
const ENTRENO = 'entreno';
const RESPUESTAS = 'respuestas';
const CUIDADOS = 'cuidados';
const VER_ENTRENO = 'verEntreno';
const CREATINA = 'creatina';
const ALIAS = 'alias';
const BUSQUEDAS = 'mandarBusquedas';
const ENTRADA = 'entrada';
const AVANCE = 'avanceDeEntrada';
const CORTE = 'corte';
const LATENCIA = 'latencia';
/**
 * El margen elegido; sin elegir, null. Lo elegido en «Tardo en dormirme» antes del 17/11/2026 (5, 10, 20 o 90
 * minutos) vale como el más cercano de los de ahora.
 */
const latenciaDe = (x: string | undefined): number | null => {
  const minutos = x ? Number(x) : NaN;
  return Number.isFinite(minutos) ? [...MARGENES].sort((a, b) => Math.abs(a - minutos) - Math.abs(b - minutos))[0] : null;
};
const HORARIO_DE_SUENO = 'horarioDeSueno';
/** Tu horario guardado; lo que no se entiende, null. */
const horarioDe = (x: string | undefined): HorarioDeSueno | null => {
  const hora = (m: unknown) => typeof m === 'number' && m >= 0 && m < 24 * 60;
  try {
    const h = x ? JSON.parse(x) : null;
    return h && (h.que === 'dormirse' || h.que === 'despertar') && hora(h.semana) && hora(h.finDe) ? { que: h.que, semana: h.semana, finDe: h.finDe } : null;
  } catch {
    return null;
  }
};
const DESPERTADOR = 'despertador';
/** El despertador guardado; lo que no se entiende, null. */
const despertadorDe = (x: string | undefined): Despertador | null => {
  try {
    const d = x ? JSON.parse(x) : null;
    const entero = (n: unknown, tope: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < tope;
    return d && entero(d.hora, 24) && entero(d.minuto, 60) && Array.isArray(d.dias) && d.dias.every((x: unknown) => entero(x, 7))
      ? { hora: d.hora, minuto: d.minuto, dias: d.dias } : null;
  } catch {
    return null;
  }
};
const SUENO_REHECHO = 'suenoRehecho';
const SUENO_CON_DESPERTARES = 'suenoConDespertares';
const NECESIDAD = 'necesidad';
/** Lo que necesitás dormir, elegido; sin elegir (o lo que no es una de las que se eligen), null. */
const necesidadDe = (x: string | undefined): number | null => NECESIDADES.find((m) => String(m) === x) ?? null;
/** El corte guardado; lo que no es uno de los que se eligen, el de fábrica. */
const corteDe = (x: string | undefined): number => CORTES.find((c) => String(c) === x) ?? CORTE_DE_FABRICA;
/** Tres días de uso alcanzan para la noche de anoche. */
const DIAS_DE_USO = 3;

/** Un id para lo que se crea en el teléfono: la hora y un azar, así dos teléfonos de la misma cuenta no se pisan. */
const idNuevo = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const mapasDe = (l: ListasDeComida): MapasDeComida => ({
  registros: new Map(l.registros.map((x) => [x.id, x])),
  recetas: new Map(l.recetas.map((x) => [x.id, x])),
  propios: new Map(l.propios.map((x) => [x.id, x])),
  favoritos: new Map(l.favoritos.map((x) => [claveDeFavorito(x), x])),
  agua: new Map(l.agua.map((x) => [x.id, x])),
  medidas: new Map(l.medidas.map((x) => [x.fecha, x])),
  noches: new Map(l.noches.map((x) => [x.fecha, x])),
});
const listasDe = (m: MapasDeComida): ListasDeComida => ({
  registros: [...m.registros.values()], recetas: [...m.recetas.values()], propios: [...m.propios.values()],
  favoritos: [...m.favoritos.values()], agua: [...m.agua.values()], medidas: [...m.medidas.values()], noches: [...m.noches.values()],
});

function leerRecordatorios(texto: string | undefined): Comida[] | null {
  try {
    const lista = texto ? JSON.parse(texto) : null;
    return Array.isArray(lista) ? lista.filter((c): c is Comida => COMIDAS.includes(c)) : null;
  } catch {
    return null;
  }
}

/** Los avisos guardados, si tienen forma: lo que no se entiende no está. */
function leerAvisos(texto: string | undefined): AjustesDeAvisos {
  try {
    const x = texto ? (JSON.parse(texto) as Record<string, unknown>) : null;
    if (!x || typeof x !== 'object') return {};
    const avisos: AjustesDeAvisos = {};
    const dormir = x.dormir as AjustesDeAvisos['dormir'];
    if (dormir && typeof dormir.encendido === 'boolean') avisos.dormir = { encendido: dormir.encendido, ...(Number.isFinite(dormir.antes) ? { antes: dormir.antes } : {}) };
    if (Array.isArray(x.habitos)) avisos.habitos = (x.habitos as AvisoDeHabito[]).filter((a) => a && typeof a.habito === 'string' && a.cuando && typeof a.cuando.tipo === 'string' && Array.isArray(a.dias));
    if (typeof x.maximoPorDia === 'number' && x.maximoPorDia >= 0) avisos.maximoPorDia = x.maximoPorDia;
    // Vacío también: es el horario apagado, que así no vuelve al de fábrica (deFabrica, en sigueElDespertar.ts). El de
    // antes del 18/11 guardaba la hora de cada comida: quedan las comidas, y las horas pasan a horasDelHorarioViejo.
    if (Array.isArray(x.horario)) avisos.horario = CON_HORA.filter((c) => (x.horario as unknown[]).includes(c));
    else if (x.horario && typeof x.horario === 'object') avisos.horario = CON_HORA.filter((c) => c in (x.horario as object));
    const pesarse = x.pesarse as AjustesDeAvisos['pesarse'];
    if (pesarse && typeof pesarse.encendido === 'boolean') avisos.pesarse = { encendido: pesarse.encendido, ...(pesarse.todos ? { todos: true } : {}) };
    // Los interruptores sueltos: lo que falta y los de lo que conviene hacer. Sin leerlos, apagarlos no duraba.
    for (const clave of ['falta', 'antesDeEntrenar', 'despuesDeEntrenar', 'cafe', 'ultimaComida', 'entrenarTarde', 'luces', 'recuperacion', 'partido', 'carrera', 'deuda', 'melatonina', 'revoluciones', 'descarga', 'gafas'] as const) {
      const v = x[clave] as { encendido?: unknown } | undefined;
      if (v && typeof v.encendido === 'boolean') avisos[clave] = { encendido: v.encendido };
    }
    return avisos;
  } catch {
    return {};
  }
}

/** Unas horas de comer, si tienen forma: de cada comida con hora, los minutos del día que valen. */
function horasDe(x: unknown): HorasAMano {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {};
  const o = x as Record<string, unknown>;
  return Object.fromEntries(CON_HORA.flatMap((c) => (typeof o[c] === 'number' && Number.isFinite(o[c]) && o[c] >= 0 && o[c] < 1440 ? [[c, o[c]]] : [])));
}

/**
 * Tus horas de comer puestas a mano. Hasta el 18/11 eran las del horario de los avisos (lo cambiabas en Perfil › Avisos,
 * con su hora): quien no tiene todavía las suyas guardadas conserva esas, como puestas a mano.
 */
export function horasDeComerGuardadas(horas: string | undefined, avisos: string | undefined): { horas: HorasAMano; migradas: boolean } {
  if (horas !== undefined && horas !== '') {
    try {
      return { horas: horasDe(JSON.parse(horas)), migradas: false };
    } catch {
      return { horas: {}, migradas: false };
    }
  }
  try {
    const viejo = avisos ? (JSON.parse(avisos) as { horario?: unknown } | null)?.horario : undefined;
    const delHorario = horasDe(viejo);
    return { horas: delHorario, migradas: Object.keys(delHorario).length > 0 };
  } catch {
    return { horas: {}, migradas: false };
  }
}

/** Tus horas de comer, una sola lista (horasDeComer, en recordatorios.ts): la que pusiste a mano, la de lo que anotas o la de tu día. */
export function horasDeComerDe(e: Pick<Estado, 'hoy' | 'registros' | 'respuestas' | 'horasDeComer'>): (c: Comida) => { minutos: number; de: DeDondeSale } {
  return horasDeComer({ registros: e.registros.values(), hoy: e.hoy, aMano: e.horasDeComer, cuestionario: e.respuestas?.horarios });
}

/** Si esa comida, en tu día, dice «No suelo»: no avisa a su hora. */
export const noSueleDe = (e: Pick<Estado, 'respuestas'>) => (c: Comida) => noSueleComer(e.respuestas?.horarios, c);

/** Hacia dónde vas ahora, como se usa (objetivoPermitido): para qué lado cuentan las calorías de hoy. Sin perfil, mantener. */
export const objetivoDeAhora = (e: Pick<Estado, 'perfil'>): Objetivo => (e.perfil ? objetivoPermitido(e.perfil) : 'mantener');

/**
 * Lo que lleva ese día un hábito de Salud (el almacén y el cielo, dia.ts): lo que dijo Salud y, del agua, también la
 * anotada en Moss. Lo dormido, sin la noche de Salud (o con una de confianza baja), es la noche de Moss, salvo la
 * estimada con confianza baja.
 */
export function valorDeSalud(e: Pick<Estado, 'salud' | 'agua' | 'noches'>, dato: Exclude<DatoDeSalud, 'acostarse'>, dia: ClaveDia): number | undefined {
  const s = e.salud;
  const deSalud = s?.dia === dia ? s.valores : s?.ayer?.dia === dia ? s.ayer.valores : {};
  if (dato === 'agua') {
    const enMoss = aguaDelDia(e.agua.values(), dia);
    return enMoss ? (deSalud.agua ?? 0) + enMoss : deSalud.agua;
  }
  if (dato === 'sueno') {
    const noche = conNochesDeMoss(s?.noches ?? [], [...e.noches.values()], (ms) => -new Date(ms).getTimezoneOffset()).find((n) => n.clave === dia);
    if (noche?.moss && noche.confianza.duracion !== 'baja') return Math.round(noche.dormido);
  }
  return deSalud[dato];
}

// Hasta el 25/11/2026, «pan» en el Río de la Plata y Paraguay daba primero el panettone, y Decir lo recordaba al
// aceptarlo: ese recuerdo se olvida.
const PANETTONE = 2707704;

function leerAlias(texto: string | undefined): Record<string, number> {
  try {
    const x = texto ? (JSON.parse(texto) as Record<string, unknown>) : {};
    return Object.fromEntries(Object.entries(x).filter((p): p is [string, number] => typeof p[1] === 'number' && !(p[0] === 'pan' && p[1] === PANETTONE)));
  } catch {
    return {};
  }
}

function leerEntreno(texto: string | undefined): Entreno | null {
  try {
    const x = texto ? (JSON.parse(texto) as Partial<Entreno>) : null;
    if (!x || !Array.isArray(x.dias) || typeof x.hora !== 'number' || typeof x.minutos !== 'number') return null;
    if (x.tipo !== 'fuerza' && x.tipo !== 'resistencia' && x.tipo !== 'mixta') return null;
    const dias = (l: unknown[]) => l.filter((d): d is DiaSemana => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6);
    const entreno: Entreno = { dias: dias(x.dias), hora: x.hora, minutos: x.minutos, tipo: x.tipo, ...(typeof x.viaje === 'number' ? { viaje: x.viaje } : {}) };
    // Lo del cuestionario: los deportes con sus sesiones, el partido y la categoría de peso.
    const tipos = Array.isArray(x.tipos) ? DEPORTES.filter((d) => x.tipos!.includes(d)) : [];
    const sesiones = Array.isArray(x.sesiones)
      ? x.sesiones.filter((s) => s && tipos.includes(s.tipo) && Array.isArray(s.dias) && typeof s.hora === 'number' && typeof s.minutos === 'number').map((s) => ({ tipo: s.tipo, dias: dias(s.dias), hora: s.hora, minutos: s.minutos }))
      : [];
    if (!tipos.length || !sesiones.length) return entreno;
    const p = x.partidos;
    const partidos = p && Number.isInteger(p.dia) ? { dia: dias([p.dia])[0] ?? 6, hora: typeof p.hora === 'number' ? p.hora : null } : null;
    // La próxima carrera, de Perfil › Entrenamiento.
    const c = x.carrera;
    const carrera = c && typeof c.fecha === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(c.fecha) && typeof c.minutos === 'number' && c.minutos > 0 ? { fecha: c.fecha, minutos: c.minutos } : null;
    return { ...entreno, tipos, sesiones, partidos, categoriaDePeso: typeof x.categoriaDePeso === 'boolean' ? x.categoriaDePeso : null, ...(carrera ? { carrera } : {}) };
  } catch {
    return null;
  }
}

function leerAvance(texto: string | undefined): unknown {
  try {
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

function leerInicio(texto: string | undefined): Estado['inicio'] {
  try {
    const x = texto ? (JSON.parse(texto) as Estado['inicio']) : null;
    return x && Array.isArray(x.orden) && Array.isArray(x.visibles) ? x : null;
  } catch {
    return null;
  }
}

function leerUso(texto: string | undefined): [number, number][] {
  try {
    const lista: unknown = texto ? JSON.parse(texto) : [];
    return Array.isArray(lista) ? lista.filter((x): x is [number, number] => Array.isArray(x) && x.length === 2 && x.every(Number.isFinite)) : [];
  } catch {
    return [];
  }
}

/** Lo guardado por día, si tiene forma: solo claves de día con un valor que se entiende. */
function porDia<T>(texto: string | undefined, vale: (x: unknown) => x is T): Partial<Record<ClaveDia, T>> {
  try {
    const x: unknown = texto ? JSON.parse(texto) : {};
    if (!x || typeof x !== 'object') return {};
    return Object.fromEntries(Object.entries(x).filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && vale(v)));
  } catch {
    return {};
  }
}
const esMinuto = (x: unknown): x is number => typeof x === 'number' && x >= 0 && x < 1440;
const esDespertar = (x: unknown): x is Despertar => !!x && typeof x === 'object' && esMinuto((x as Despertar).despertar) && Number.isFinite((x as Despertar).sabido);
const esRespuesta = (x: unknown): x is RespuestaDelDesayuno => (RESPUESTAS_DEL_DESAYUNO as readonly unknown[]).includes(x);
const esObjetivo = (x: unknown): x is Objetivo => x === 'bajar' || x === 'mantener' || x === 'subir';
/** Lo de las últimas dos semanas hasta hoy. */
const recientes = <T,>(x: Partial<Record<ClaveDia, T>>, dia: ClaveDia) =>
  Object.fromEntries(Object.entries(x).filter(([d]) => d > sumarDias(dia, -DIAS_DEL_DESPERTAR))) as Partial<Record<ClaveDia, T>>;

function leerCanasta(texto: string | undefined): Item[] {
  try {
    return texto ? (JSON.parse(texto) as Item[]) : [];
  } catch {
    return [];
  }
}

/** La hora de los hábitos de ejemplo: así nunca le ganan a un cambio de verdad que llegue de la cuenta. */
const DESDE_SIEMPRE = new Date(0).toISOString();

/** Los hábitos de ejemplo de la primera vez (semilla.ts): sus ids empiezan así. */
const esDeEjemplo = (h: Habito) => h.id.startsWith('ejemplo-');

/**
 * Si los hábitos que siguen son solo los de ejemplo: entonces, al terminar la entrada, se eligen los
 * primeros. Una cuenta que ya tenía los suyos (otro teléfono, reinstalar) no pasa por ahí.
 */
export const soloLosDeEjemplo = (e: Pick<Estado, 'habitos' | 'hoy'>) => e.habitos.every((h) => (h.hasta !== undefined && h.hasta < e.hoy) || esDeEjemplo(h));

/**
 * Lo del cuestionario nuevo, al final de la entrada o desde «Tus respuestas»: lo que queda en el teléfono, el entreno
 * (entrenoParaGuardar), la meta que salió y lo que va además con el perfil.
 */
export type CuestionarioNuevo = {
  respuestas: RespuestasGuardadas;
  cuidados: CuidadosGuardados;
  entreno: Entreno | null;
  /** La de metaDelCuestionario (o con cuidados); null: con diálisis o embarazada antes de los 18, van a mano. */
  meta: { gasto: number; metas: Macros } | null;
  /** El reparto, el peso meta (undefined lo quita: mantener no tiene) y la dieta. */
  perfil?: { estilo?: Perfil['estilo']; pesoMeta?: number; dieta?: Preferencias['dieta'] };
};

/** La meta de comida que vale en un día: la última que empezó antes o ese mismo día. */
export function metaVigente(e: Pick<Estado, 'metas'>, clave: ClaveDia): MetaGuardada | null {
  let vigente: MetaGuardada | null = null;
  for (const m of e.metas) if (m.desde <= clave) vigente = m;
  return vigente;
}

/** Las reglas de los cuidados marcados, para hoy (cuidados.ts); sin nada marcado, las de siempre. Sin perfil, null. */
export function reglasDeCuidados(e: Pick<Estado, 'cuidados' | 'perfil' | 'pesos' | 'hoy'>, pesoKg = e.pesos[e.pesos.length - 1]?.kg): Reglas | null {
  const p = e.perfil;
  if (!p || pesoKg === undefined) return null;
  const persona = { sexo: p.sexo, edad: edadDe(p, e.hoy), alturaCm: p.alturaCm, pesoKg, actividad: p.actividad, dieta: p.comer?.dieta };
  return reglasDe(e.cuidados?.marcados ?? [], e.cuidados?.datos ?? {}, persona, e.hoy);
}

const porFecha = <T>(clave: (x: T) => string) => (a: T, b: T) => (clave(a) < clave(b) ? -1 : 1);
const soloMacros = (m: Macros): Macros => ({ kcal: m.kcal, proteina: m.proteina, carbohidratos: m.carbohidratos, grasas: m.grasas });
const soloMacrosIguales = (a: Macros, b: Macros) => a.kcal === b.kcal && a.proteina === b.proteina && a.carbohidratos === b.carbohidratos && a.grasas === b.grasas;

export type Almacen = ReturnType<typeof crearAlmacen>;

export function crearAlmacen(op: Opciones) {
  const ahora = op.ahora ?? (() => new Date());
  const zona = op.zona ?? (() => undefined);
  const nuevoId = op.nuevoId ?? idNuevo;
  let repositorio: Repositorio | undefined;
  const vacio = (): Omit<Estado, 'version' | 'forma'> => ({
    listo: false, hoy: diaLogico(ahora(), CORTE_DE_FABRICA, zona()), habitos: [], periodos: [], dias: new Map(), marcas: new Map(), logros: [],
    perfil: null, nombre: null, metas: [], pesos: [], ...mapasDe({ registros: [], recetas: [], propios: [], favoritos: [], agua: [], medidas: [], noches: [] }), sistema: null, inicio: null,
    recordatorios: null, avisos: {}, horasDeComer: {}, calidad: null, uso: [], despertares: {}, desayunos: {}, objetivos: {}, fuenteDelSueno: null, numeros: true, kcal: 'luna', entreno: null, gimnasio: null, respuestas: null, cuidados: null, verEntreno: true, creatina: null, alias: {}, mandarBusquedas: false, entradaHecha: false, avanceDeEntrada: null, salud: null, nochesDeSalud: null, corte: CORTE_DE_FABRICA, latencia: null, horarioDeSueno: null, despertador: null, suenoRehecho: false, suenoConDespertares: false, necesidad: null, pendientes: [], plazo: null, inicioDelObjetivo: null, llegada: null, paisDeAlimentos: null, semilla: '',
  });
  let estado: Estado = { ...vacio(), version: 0, forma: 0 };
  const oyentes = new Set<() => void>();
  // La comida que se arma en la hoja de registro: queda en el teléfono hasta agregarla, aunque se cierre
  // la hoja. Va aparte del estado, con sus oyentes: sumar algo no redibuja todo lo que usa el estado.
  let canasta: Item[] = [];
  const oyentesDeLaCanasta = new Set<() => void>();
  const cambiarLaCanasta = (nueva: Item[]) => {
    canasta = nueva;
    oyentesDeLaCanasta.forEach((o) => o());
  };
  let cola: Promise<unknown> = Promise.resolve();
  let iniciando: Promise<void> | undefined;
  /** La meta que puso el control en esta sesión: si llegan pesos de Salud después, se rehace. */
  let controlDeHoy: MetaGuardada | null = null;
  /** Con Ascent vinculada, sus pesos (los pone ascent.ts al llegar; sin vínculo, ninguno): en memoria, no se guardan. */
  let pesosDeAscent: readonly PesoCompartido[] = [];
  /** Los pesos de las dos apps (spec/ascent.md, función 4), los mismos de las pantallas (usePesoUnico). */
  const pesosConAscent = () => (pesosDeAscent.length ? pesoUnico(estado.pesos, pesosDeAscent) : estado.pesos);
  const pesoDeHoy = () => pesosConAscent().at(-1)?.kg;
  /**
   * Con Ascent vinculada, sus sesiones (las pone ascent.ts al llegar; sin vínculo, null): mueven la meta de cada día como se
   * ve en Inicio, y con esa se miden las estrellas de la comida (metaQueSeVe). En memoria, no se guardan.
   */
  let gimnasioDeAscent: GimnasioDeAscent | null = null;
  /**
   * Algo bajado de la cuenta no se pudo guardar y quedó solo en memoria: hasta volver a cargar lo guardado, lo bajado
   * no se da por bajado (si no, no se volvería a pedir nunca).
   */
  let nubeSinGuardar = false;
  const momento = () => ahora().toISOString();
  /**
   * La hora de un cambio a algo que ya existe: la propuesta (de fábrica, la de ahora) o, si la de antes no es más vieja
   * (otro teléfono con el reloj adelantado), un milisegundo después de ella. Así el cambio le gana a lo que reemplaza.
   */
  const despuesDe = (anterior: string | undefined, propuesta = momento()): string => {
    const antes = anterior === undefined ? NaN : Date.parse(anterior);
    return Number.isFinite(antes) && Date.parse(propuesta) <= antes ? new Date(antes + 1).toISOString() : propuesta;
  };
  /** La hora de una meta nueva desde ese día: le gana a la que reemplaza. */
  const horaDeMeta = (desde: ClaveDia) => despuesDe(estado.metas.find((m) => m.desde === desde)?.momento);

  /** Todo lo que toca el repositorio pasa por esta cola, en orden: nadie ve una escritura a medias. */
  function enCola<T>(tarea: (r: Repositorio) => Promise<T>): Promise<T> {
    const resultado = cola.then(() => tarea(repositorio!));
    cola = resultado.catch(() => undefined);
    return resultado;
  }

  // Sin esperar: si algo falla se avisa, y el estado en memoria sigue siendo el bueno.
  const guardar = (tarea: (r: Repositorio) => Promise<void>) => {
    enCola(tarea).catch((error) => console.warn('Moss no pudo guardar', error));
  };

  const cambiar = (nuevo: Partial<Estado>, cambiaLaForma: boolean) => {
    estado = { ...estado, ...nuevo, version: estado.version + 1, forma: estado.forma + (cambiaLaForma ? 1 : 0) };
    oyentes.forEach((o) => o());
  };

  /**
   * La meta de un día como se ve en Inicio y en Comida (metaDelDia, en comida/datos.ts): con el reparto de la semana o, con
   * Ascent vinculada, según el gimnasio (metaConAscentDe). Antes del cuestionario, null.
   */
  function metaQueSeVe(base: Pick<Estado, 'metas' | 'perfil' | 'pesos' | 'hoy'>, dia: ClaveDia): Macros | null {
    const vigente = metaVigente(base, dia);
    return vigente ? metaConAscentDe(metaRepartida(soloMacros(vigente), base.perfil, diaDeLaSemana(dia)), base, dia, gimnasioDeAscent) : null;
  }

  /**
   * Los hábitos de comida de un día se encienden, y se apagan, solos con lo registrado ese día, contra la meta que se ve
   * ese día (metaQueSeVe) y, las calorías, con el objetivo de ese día. Devuelve las marcas nuevas.
   */
  function marcasDeLaComida(base: Pick<Estado, 'hoy' | 'habitos' | 'registros' | 'metas' | 'perfil' | 'pesos' | 'respuestas' | 'objetivos'>, dia: ClaveDia, antes: Map<string, Marca>) {
    let marcas = antes;
    const deComida = habitosDelDia(base.habitos, dia).flatMap((h) => (h.fuente.tipo === 'comida' ? [{ id: h.id, fuente: h.fuente }] : []));
    // Sin hábitos de comida no hay nada que medir: marcar uno a mano no pasa por la meta.
    if (!deComida.length) return marcas;
    const meta = metaQueSeVe(base, dia);
    // «Registrar» pide las comidas de tu día, sin las que dicen «No suelo» (si dicen eso las tres, las tres).
    const suele = COMIDAS_DEL_DIA.filter((c) => !noSueleComer(base.respuestas?.horarios, c));
    // Las calorías, según hacia dónde ibas ese día: bajando no vale pasarse, y subiendo, quedar corto.
    const objetivo = dia === base.hoy ? objetivoDeAhora(base) : objetivoDelDia(base.objetivos, dia, objetivoDeAhora(base));
    for (const h of deComida) {
      const cumple = cumpleLaComida(metaDeComida(h.fuente), base.registros.values(), dia, meta, h.fuente.comidas ?? (suele.length ? suele : COMIDAS_DEL_DIA), objetivo);
      const clave = claveDeMarca(h.id, dia);
      if ((marcas.get(clave)?.hecho ?? false) === cumple) continue;
      const marca: Marca = { habito: h.id, dia, hecho: cumple, momento: despuesDe(marcas.get(clave)?.momento), origen: 'comida' };
      marcas = new Map(marcas).set(clave, marca);
      guardar((r) => r.guardarMarca(marca));
    }
    return marcas;
  }

  /**
   * Pone el día al día: los hábitos de comida según lo registrado hoy, las constelaciones según la
   * cantidad de hábitos de cada día, el resumen de hoy y los logros que se ganen. Guarda lo que
   * cambió y devuelve el estado nuevo.
   */
  function alDia(base: Pick<Estado, 'hoy' | 'habitos' | 'periodos' | 'dias' | 'marcas' | 'logros' | 'semilla' | 'registros' | 'metas' | 'perfil' | 'pesos' | 'respuestas' | 'objetivos'>) {
    const { hoy, habitos } = base;
    const marcas = marcasDeLaComida(base, hoy, base.marcas);
    // El objetivo de hoy queda anotado: si después cambia, este día se sigue midiendo con el suyo.
    let objetivos = base.objetivos;
    if (base.perfil && objetivos[hoy] !== objetivoDeAhora(base)) {
      const o = recientes({ ...objetivos, [hoy]: objetivoDeAhora(base) }, hoy);
      objetivos = o;
      guardar((r) => r.guardarAjuste(OBJETIVOS, JSON.stringify(o)));
    }
    const periodos = asignar(base.periodos, cantidadesPorDia(habitos, hoy), hoy, op.catalogo, base.semilla);
    if (!mismosPeriodos(periodos, base.periodos)) guardar((r) => r.guardarPeriodos(periodos));

    const delDia = [...marcas.values()].filter((m) => m.dia === hoy);
    const resumen = resumirDia(hoy, habitosDelDia(habitos, hoy), delDia, periodoDe(periodos, hoy)?.constelacion ?? null);
    let dias = base.dias;
    if (!mismoResumen(dias.get(hoy), resumen)) {
      const nuevo: Dia = { ...resumen, actualizado: despuesDe(dias.get(hoy)?.actualizado) };
      dias = new Map(dias).set(hoy, nuevo);
      guardar((r) => r.guardarDia(nuevo));
    }

    const ganados = logrosNuevos(dias.values(), base.logros, hoy);
    const logros = ganados.length ? [...base.logros, ...ganados] : base.logros;
    if (ganados.length) guardar((r) => r.guardarLogros(logros));
    return { estado: { hoy, habitos, periodos, dias, marcas, logros, objetivos }, ganados };
  }

  async function arrancar() {
    repositorio = await op.abrir();
    // Lo que se carga, con el corte de fábrica: con el elegido cambia a lo sumo un día, y sobra.
    const aprox = diaLogico(ahora(), CORTE_DE_FABRICA, zona());
    const g = await repositorio.cargar(sumarDias(aprox, -DIAS_DE_MARCAS), sumarDias(aprox, -DIAS_DE_COMIDA));
    const corte = corteDe(g.ajustes[CORTE]);
    const hoy = diaLogico(ahora(), corte, zona());
    let semilla = g.ajustes.semilla;
    if (!semilla) {
      semilla = (op.nuevaSemilla ?? (() => Math.random().toString(36).slice(2)))();
      const s = semilla;
      guardar((r) => r.guardarAjuste('semilla', s));
    }
    let habitos = g.habitos;
    if (!habitos.length && op.sembrar) {
      habitos = op.sembrar(hoy).map((h) => ({ ...h, actualizado: DESDE_SIEMPRE }));
      const h = habitos;
      guardar((r) => r.guardarHabitos(h));
    }
    const comida = mapasDe(g);
    const respuestas = respuestasDe(leerAvance(g.ajustes[RESPUESTAS]));
    // Si ya lo puso ascent.ts (después de olvidarTodo, con el vínculo en memoria), queda ese.
    gimnasioDeAscent ??= op.gimnasioGuardado?.(g.ajustes) ?? null;
    const { estado: nuevo } = alDia({
      hoy,
      habitos,
      semilla,
      periodos: g.periodos,
      dias: new Map(g.dias.map((d) => [d.clave, d])),
      marcas: new Map(g.marcas.map((m) => [claveDeMarca(m.habito, m.dia), m])),
      logros: g.logros,
      registros: comida.registros,
      metas: g.metas,
      perfil: g.perfil,
      pesos: g.pesos,
      respuestas,
      objetivos: porDia(g.ajustes[OBJETIVOS], esObjetivo),
    });
    const avisos = leerAvisos(g.ajustes[AVISOS]);
    const horas = horasDeComerGuardadas(g.ajustes[HORAS_DE_COMER], g.ajustes[AVISOS]);
    if (horas.migradas) {
      // Una sola vez: las horas del horario de antes quedan como tuyas, y el horario, con las comidas que avisan.
      guardar((r) => r.guardarAjuste(HORAS_DE_COMER, JSON.stringify(horas.horas)));
      guardar((r) => r.guardarAjuste(AVISOS, JSON.stringify(avisos)));
    }
    const sistema = g.ajustes[SISTEMA] === 'imperial' || g.ajustes[SISTEMA] === 'metrico' ? g.ajustes[SISTEMA] : null;
    cambiarLaCanasta(leerCanasta(g.ajustes[CANASTA]));
    // Lo de la memoria es otra vez lo guardado.
    nubeSinGuardar = false;
    cambiar({ ...nuevo, semilla, perfil: g.perfil, nombre: nombreDeAjuste(g.ajustes[NOMBRE]), metas: g.metas, pesos: g.pesos, ...comida, sistema, inicio: leerInicio(g.ajustes[INICIO]), recordatorios: leerRecordatorios(g.ajustes[RECORDATORIOS]), avisos, horasDeComer: horas.horas, calidad: CALIDADES.find((c) => c === g.ajustes[CALIDAD]) ?? null, uso: leerUso(g.ajustes[USO]), despertares: porDia(g.ajustes[DESPERTARES], esDespertar), desayunos: porDia(g.ajustes[DESAYUNOS], esRespuesta), fuenteDelSueno: g.ajustes[FUENTE_DEL_SUENO] || null, numeros: g.ajustes[NUMEROS] !== 'no', kcal: ESTILOS_DE_KCAL.find((k) => k === g.ajustes[KCAL]) ?? 'luna', entreno: leerEntreno(g.ajustes[ENTRENO]), gimnasio: gimnasioDeAscent, respuestas, cuidados: cuidadosDe(leerAvance(g.ajustes[CUIDADOS])), verEntreno: g.ajustes[VER_ENTRENO] !== 'no', creatina: /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(g.ajustes[CREATINA] ?? '') ? g.ajustes[CREATINA]! : null, alias: leerAlias(g.ajustes[ALIAS]), mandarBusquedas: g.ajustes[BUSQUEDAS] === 'si', entradaHecha: g.ajustes[ENTRADA] === 'hecha', nochesDeSalud: g.nochesDeSalud, avanceDeEntrada: leerAvance(g.ajustes[AVANCE]), corte, latencia: latenciaDe(g.ajustes[LATENCIA]), horarioDeSueno: horarioDe(g.ajustes[HORARIO_DE_SUENO]), despertador: despertadorDe(g.ajustes[DESPERTADOR]), suenoRehecho: g.ajustes[SUENO_REHECHO] === 'si', suenoConDespertares: g.ajustes[SUENO_CON_DESPERTARES] === 'si', necesidad: necesidadDe(g.ajustes[NECESIDAD]), pendientes: pendientesVigentes(pendientesDe(leerAvance(g.ajustes[PENDIENTES])), hoy), plazo: plazoElegidoDe(leerAvance(g.ajustes[PLAZO])), inicioDelObjetivo: /^\d{4}-\d{2}-\d{2}$/.test(g.ajustes[INICIO_DEL_OBJETIVO] ?? '') ? g.ajustes[INICIO_DEL_OBJETIVO] : null, llegada: llegadaDe(leerAvance(g.ajustes[LLEGADA])), paisDeAlimentos: /^[A-Z]{2}$/.test(g.ajustes[PAIS] ?? '') ? g.ajustes[PAIS] : null, listo: true }, true);
    revisarControl();
    revisarEtapa();
  }

  /** Cambiar las metas, y con eso los hábitos de comida de hoy. */
  function ponerMetas(metas: MetaGuardada[]) {
    const antes = estado.metas;
    cambiar({ metas, ...alDia({ ...estado, metas }).estado }, false);
    adaptarElPlan(antes);
  }

  /** La meta de un día, con el reparto de la semana: la que usa el plan. */
  function metaDelDia(metas: MetaGuardada[], dia: ClaveDia): Macros | null {
    const m = metaVigente({ metas }, dia);
    return m ? metaRepartida(soloMacros(m), estado.perfil, diaDeLaSemana(dia)) : null;
  }

  /** Si cambió la meta de un día con comidas armadas (de hoy en adelante), lo armado se escala a la nueva (plan.ts). */
  function adaptarElPlan(metasAntes: MetaGuardada[]) {
    const dias = new Set<ClaveDia>();
    for (const r of estado.registros.values()) if (!r.borrado && r.planificado && r.plan && r.dia >= estado.hoy) dias.add(r.dia);
    const cuando = momento();
    const cambiados = [...dias].flatMap((dia) => {
      const nueva = metaDelDia(estado.metas, dia);
      const vieja = metaDelDia(metasAntes, dia);
      if (!nueva || (vieja && soloMacrosIguales(vieja, nueva))) return [];
      return adaptarRegistros(estado.registros.values(), dia, nueva).map((r) => ({ ...r, actualizado: cuando }));
    });
    ponerComida('registros', cambiados);
  }

  /**
   * Si cambió el objetivo, el ritmo, el reparto de los macros o si va sin déficit, metas nuevas desde
   * hoy con el gasto que se venía midiendo; con las metas a mano, quedan las que había. Devuelve si
   * puso una meta.
   */
  function metaDeLaEstrategia(antes: Perfil, perfil: Perfil): boolean {
    const ultima = estado.metas[estado.metas.length - 1];
    const pesoKg = pesoDeHoy();
    const cambiaLaMeta = perfil.objetivo !== antes.objetivo || perfil.ritmo !== antes.ritmo || perfil.estilo !== antes.estilo || !!perfil.sinDeficit !== !!antes.sinDeficit;
    if (!ultima || ultima.motivo === 'manual' || pesoKg === undefined || !cambiaLaMeta) return false;
    const metas = metaDeAhora(ultima.gasto, perfil, pesoKg);
    if (!metas) return false;
    ponerMetaDesdeHoy(metas, ultima.gasto);
    return true;
  }

  /**
   * Lo que la meta sigue de lo elegido (metas.ts, Eleccion): la proteína del cuestionario y el ritmo, el de
   * Progreso › Ritmo y plazo si se eligió ahí (D35) o, si no, el de la fecha del cuestionario. Con una fecha, el
   * que hace falta desde el peso de hoy, como el plan de Progreso, que lo vuelve a sacar cada día.
   */
  function eleccionDeAhora(): Eleccion | undefined {
    const r0 = estado.respuestas;
    const { perfil, hoy } = estado;
    const pesos = pesosConAscent();
    const objetivo = perfil ? objetivoPermitido(perfil) : 'mantener';
    const vigente = plazoVigente(estado.plazo, r0 ? { fecha: r0.fecha, pct: r0.eleccion.pct } : null);
    if (!perfil || objetivo === 'mantener' || !pesos.length || !vigente) return r0?.eleccion;
    const pesoKg = pesos[pesos.length - 1].kg;
    // El peso de hoy sin el atraso de la tendencia, como Progreso (Plan.tsx, calcularPlan).
    const nivel = vigente.fecha ? (nivelDeHoy(tendencia(pesos, hoy), hoy, pesos, ritmoConRango(pesos, hoy)) ?? pesoKg) : pesoKg;
    const pct = pctDeHoy(vigente, hoy, nivel, perfil.pesoMeta, objetivo);
    return { proteinaPorKg: r0?.eleccion.proteinaPorKg ?? null, pct: pctParaLaMeta(objetivo, pct, pesoKg, edadDe(perfil, hoy)) };
  }

  /**
   * La meta para un gasto con lo de ahora: con cuidados marcados, la de su regla (cuidados.ts); sin ellos, la del
   * objetivo con lo elegido (eleccionDeAhora). Con las metas del equipo (diálisis, embarazada antes de los 18), null.
   */
  function metaDeAhora(gasto: number, perfil: Perfil, pesoKg: number): Macros | null {
    const c = { edad: edadDe(perfil, estado.hoy), sexo: perfil.sexo, pesoKg, objetivo: perfil.objetivo, ritmo: perfil.ritmo, sinDeficit: perfil.sinDeficit };
    const reglas = reglasDeCuidados(estado, pesoKg);
    if (reglas?.cuidados.length) return metaConCuidados(gasto, c, perfil.estilo ?? 'equilibrada', reglas);
    return metaPara(gasto, c, perfil.estilo, eleccionDeAhora());
  }

  function ponerMetaDesdeHoy(metas: Macros, gasto: number): MetaGuardada {
    const meta: MetaGuardada = { ...metas, desde: estado.hoy, gasto, motivo: 'objetivo', momento: horaDeMeta(estado.hoy) };
    guardar((r) => r.guardarMeta(meta));
    ponerMetas([...estado.metas.filter((m) => m.desde !== meta.desde), meta].sort(porFecha((m) => m.desde)));
    return meta;
  }

  /**
   * La meta desde hoy con lo de ahora (metaDeAhora: el ritmo elegido en Progreso o, al soltarlo, el del perfil; los
   * cuidados marcados) y el gasto que se venía midiendo, si cambia. Con las metas a mano quedan las que había.
   */
  function metaDeHoy() {
    const { perfil } = estado;
    const ultima = estado.metas[estado.metas.length - 1];
    const pesoKg = pesoDeHoy();
    if (!perfil || !ultima || ultima.motivo === 'manual' || pesoKg === undefined) return;
    const metas = metaDeAhora(ultima.gasto, perfil, pesoKg);
    if (metas && !soloMacrosIguales(metas, ultima)) ponerMetaDesdeHoy(metas, ultima.gasto);
  }

  /** Lo elegido en Progreso › Ritmo y plazo ya no vale (otro objetivo, otro ritmo, otra fecha o la llegada). */
  function soltarElPlazo() {
    if (!estado.plazo) return;
    guardar((r) => r.guardarAjuste(PLAZO, ''));
    cambiar({ plazo: null }, false);
  }

  /** Otro objetivo u otro peso meta: el camino se mide desde hoy (persona.ts y revisarEtapa). */
  function fijarElObjetivo(antes: Perfil | null, perfil: Perfil) {
    if (!antes || (perfil.objetivo === antes.objetivo && perfil.pesoMeta === antes.pesoMeta)) return;
    const { hoy } = estado;
    guardar((r) => r.guardarAjuste(INICIO_DEL_OBJETIVO, hoy));
    cambiar({ inicioDelObjetivo: hoy }, false);
  }

  /**
   * Lo contestado en el cuestionario: el perfil (con el reparto, el peso meta y la dieta del nuevo), el peso de hoy
   * y, con el nuevo, lo que queda en el teléfono (las respuestas, los cuidados y el entreno). El peso de hoy se
   * guarda siempre en la entrada; desde «Tus respuestas», solo si cambió. `sinLaCuenta`: ver responderCuestionario.
   */
  function guardarRespuestas(c: Cuestionario, origenDelPeso: Peso['origen'], nuevo?: CuestionarioNuevo, siempreElPeso = true, sinLaCuenta = false): Perfil {
    const { edad: _edad, pesoKg, ...resto } = c;
    const antes = estado.perfil;
    const extra = nuevo?.perfil;
    const perfil: Perfil = {
      ...(antes ?? {}), ...resto,
      ...(extra?.estilo ? { estilo: extra.estilo } : {}),
      ...(extra?.dieta ? { comer: { ...(antes?.comer ?? PREFERENCIAS_DE_FABRICA), dieta: extra.dieta } } : {}),
      nacimiento: Number(estado.hoy.slice(0, 4)) - c.edad, actualizado: !antes && sinLaCuenta ? DESDE_SIEMPRE : despuesDe(antes?.actualizado),
    };
    if (extra && 'pesoMeta' in extra) {
      if (extra.pesoMeta === undefined) delete perfil.pesoMeta;
      else perfil.pesoMeta = extra.pesoMeta;
    }
    guardar((r) => r.guardarPerfil(perfil));
    const ultimo = estado.pesos[estado.pesos.length - 1]?.kg;
    const peso: Peso | null = siempreElPeso || ultimo !== pesoKg ? { fecha: estado.hoy, kg: pesoKg, origen: origenDelPeso, momento: despuesDe(estado.pesos.find((p) => p.fecha === estado.hoy)?.momento) } : null;
    if (peso) guardar((r) => r.guardarPeso(peso));
    cambiar({ perfil, pesos: peso ? [...estado.pesos.filter((p) => p.fecha !== peso.fecha), peso].sort(porFecha((p) => p.fecha)) : estado.pesos }, false);
    fijarElObjetivo(antes, perfil);
    if (nuevo) {
      const { respuestas, cuidados } = nuevo;
      // La próxima carrera es de Perfil › Entrenamiento: el cuestionario no la pregunta, y mientras siga corriendo, queda.
      const carrera = estado.entreno?.carrera;
      const entreno = nuevo.entreno && carrera && nuevo.entreno.tipos?.includes('resistencia') ? { ...nuevo.entreno, carrera } : nuevo.entreno;
      guardar((r) => r.guardarAjuste(RESPUESTAS, JSON.stringify(respuestas)));
      guardar((r) => r.guardarAjuste(CUIDADOS, JSON.stringify(cuidados)));
      guardar((r) => r.guardarAjuste(ENTRENO, entreno ? JSON.stringify(entreno) : ''));
      cambiar({ respuestas, cuidados, entreno }, false);
    }
    return perfil;
  }

  /** La entrada terminada en este teléfono: lo que se guardaba para retomarla ya no hace falta. */
  function terminarEntrada() {
    guardar((r) => r.guardarAjuste(ENTRADA, 'hecha'));
    guardar((r) => r.guardarAjuste(AVANCE, ''));
    cambiar({ entradaHecha: true, avanceDeEntrada: null }, false);
  }

  /** Un instante de un día a unos minutos de la hora local, para la línea del día. */
  const instanteDe = (dia: ClaveDia, minutos: number) => {
    const p = partesDe(dia);
    return new Date(p.anio, p.mes, p.dia, Math.floor(minutos / 60), Math.round(minutos % 60)).getTime();
  };

  /**
   * Lo que armó el plan: cada comida, planificada aunque sea hoy (se anota con «Comí esto»), con la
   * clave de su opción y a su hora de siempre o, hoy, no antes de ahora. `desde`, la hora de cada
   * comida si ya tenía (al cambiarla por otra).
   */
  function planificar(dia: ClaveDia, comidas: readonly ComidaPlaneada[], horaDe: (c: Comida) => number, desde: Partial<Record<Comida, number>> = {}): Registro[] {
    const cuando = momento();
    const ya = ahora();
    const minutosAhora = ya.getHours() * 60 + ya.getMinutes();
    const nuevos = comidas.flatMap((c) => {
      const inicio = desde[c.comida] ?? instanteDe(dia, dia === estado.hoy ? Math.max(horaDe(c.comida), minutosAhora) : horaDe(c.comida));
      return c.items.map((it, i): Registro => ({
        fuente: it.fuente, ref: it.ref, nombre: it.nombre, cantidad: it.cantidad, valores: it.valores, ...(it.estimado ? { estimado: true as const } : {}),
        id: nuevoId(), dia, comida: c.comida, momento: new Date(inicio + i).toISOString(), planificado: true, plan: c.opcion, actualizado: cuando,
      }));
    });
    ponerComida('registros', nuevos);
    return nuevos;
  }

  /**
   * El control de la semana (src/dominio/control.ts): corre solo, una vez por semana, el día que se
   * eligió en Progreso o, sin elegir, el día de la semana en que se fijó la primera meta (como
   * MacroFactor). Si ese día no se abrió Moss, corre la próxima vez. Con las metas a mano, mide el
   * gasto pero deja los macros. Con `rehacer`, el de hoy se vuelve a hacer (llegaron pesos de Salud o de
   * Ascent después de correrlo). Con Ascent vinculada, mide con los pesos de las dos apps.
   */
  function revisarControl(rehacer = false) {
    const { hoy, perfil } = estado;
    const pesos = pesosConAscent();
    const metas = rehacer ? estado.metas.filter((m) => m !== controlDeHoy) : estado.metas;
    const ultima = metas[metas.length - 1];
    if (!perfil || !ultima) return;
    const diaDelControl = ultimoDiaDeControl(hoy, perfil.diaDelControl ?? diaDeLaSemana(metas[0].desde));
    const pesoKg = pesos[pesos.length - 1]?.kg;
    if (diaDelControl <= ultima.desde || pesoKg === undefined) return;
    const reglas = estado.cuidados?.marcados.length ? reglasDeCuidados(estado, pesoKg) : null;
    // En pausa (el embarazo) no se mide el gasto: lo que sube no es grasa. La meta sí sigue la semana (el extra de NASEM).
    if (reglas?.control === 'pausa') {
      metaDeHoy();
      return;
    }
    // Lo elegido en el cuestionario (la proteína del nivel y el ritmo de la fecha) y, con cuidados, su regla.
    const eleccion = eleccionDeAhora();
    const entrada = {
      hoy, pesadas: pesos, comidas: comidasParaElControl(estado.registros.values(), diaCompleto(estado.registros.values(), hoy, estado.desayunos)), gastoAnterior: ultima.gasto, metasAnteriores: soloMacros(ultima),
      perfil: { edad: edadDe(perfil, hoy), sexo: perfil.sexo, pesoKg, objetivo: perfil.objetivo, ritmo: perfil.ritmo, sinDeficit: perfil.sinDeficit }, estilo: perfil.estilo,
      ...(eleccion ? { eleccion } : {}), creatinaDesde: estado.creatina,
    };
    const c = reglas ? controlConCuidados(entrada, reglas) : controlSemanal(entrada);
    if (!c) return;
    const aMano = ultima.motivo === 'manual';
    const meta: MetaGuardada = { ...(aMano ? soloMacros(ultima) : c.metas), desde: hoy, gasto: c.gasto, motivo: aMano ? 'manual' : c.motivo, momento: horaDeMeta(hoy) };
    controlDeHoy = meta;
    guardar((r) => r.guardarMeta(meta));
    ponerMetas([...metas, meta]);
  }

  /**
   * Al abrir, el control corre antes de leer Salud: si después llegan pesos que no estaban, el de hoy
   * se vuelve a hacer con ellos, así no se pierde la pesada de ayer ni queda «faltan datos» una semana.
   */
  function rehacerElControlCon(nuevos: Peso[]) {
    const ultima = estado.metas[estado.metas.length - 1];
    if (!nuevos.length || !controlDeHoy || ultima !== controlDeHoy || ultima.desde !== estado.hoy) return;
    revisarControl(true);
  }

  function ponerLlegada(llegada: Llegada) {
    guardar((r) => r.guardarAjuste(LLEGADA, JSON.stringify(llegada)));
    cambiar({ llegada }, false);
  }

  /** Cambiar el plan a mano después de llegar: desde ahí, Moss no cambia nada solo. */
  function soltarLaLlegada() {
    if (estado.llegada && !estado.llegada.soltada) ponerLlegada({ ...estado.llegada, soltada: true });
  }

  /**
   * Al llegar al peso meta, Moss aplica solo lo que sigue (cuestionario.ts, llegadaDeHoy): el día queda fijo y, en
   * cada etapa, el perfil, lo elegido y la meta de hoy cambian una sola vez. Corre después del control: si pusiera
   * antes la meta de hoy, el control de ese día no mediría.
   */
  function revisarEtapa() {
    const { perfil, hoy } = estado;
    const pesos = pesosConAscent();
    if (!perfil || !pesos.length) return;
    const t = tendencia(pesos, hoy);
    const nivel = nivelDeHoy(t, hoy, pesos, ritmoConRango(pesos, hoy));
    // Se empezó el día en que se fijó el objetivo o, sin cambiarlo, con la primera meta (la entrada), como en Progreso (persona.ts).
    const empezo = estado.inicioDelObjetivo ?? estado.metas[0]?.desde;
    const pesoInicial = (empezo ? t.get(empezo) : undefined) ?? t.values().next().value ?? null;
    const llegada = llegadaDeHoy({
      hoy, guardada: estado.llegada, objetivo: objetivoPermitido(perfil), pesoMeta: perfil.pesoMeta, nivel, pesoInicial,
      despues: estado.respuestas?.despues ?? null, alturaCm: perfil.alturaCm, sinDeficit: perfil.sinDeficit,
    });
    if (!llegada) return;
    const etapa = etapaDelPlan(llegada, hoy);
    const clave = claveDeEtapa(etapa);
    const aplicar = clave !== null && clave !== llegada.aplicada;
    if (aplicar || llegada !== estado.llegada) ponerLlegada(aplicar ? { ...llegada, aplicada: clave } : llegada);
    if (aplicar) aplicarEtapa(etapa);
  }

  /**
   * Lo que toca en la etapa (loQueToca): el objetivo y el ritmo del perfil, que sube a la cuenta y usa todo lo demás;
   * lo elegido que sigue el control (la proteína y el ritmo), y la meta desde hoy con el gasto que se venía midiendo.
   * Lo elegido para llegar (la fecha y el plazo) ya no vale. Con las metas a mano o con cuidados, la meta no se toca.
   */
  function aplicarEtapa(etapa: EtapaDelPlan) {
    const antes = estado.perfil;
    const r0 = estado.respuestas;
    const pesas = !!estado.entreno && deportesDePerfil(estado.entreno).includes('fuerza');
    const toca = loQueToca(etapa, { proteina: r0?.proteina, experiencia: r0?.experiencia, pesas });
    if (!antes || !toca) return;
    const perfil: Perfil = { ...antes, objetivo: toca.objetivo, ...(toca.ritmo ? { ritmo: toca.ritmo } : {}), actualizado: despuesDe(antes.actualizado) };
    if (toca.sinPesoMeta) delete perfil.pesoMeta;
    guardar((r) => r.guardarPerfil(perfil));
    cambiar({ perfil }, false);
    soltarElPlazo();
    if (r0) {
      const respuestas: RespuestasGuardadas = { ...r0, fecha: null, recomponer: toca.recomponer, eleccion: toca.eleccion };
      guardar((r) => r.guardarAjuste(RESPUESTAS, JSON.stringify(respuestas)));
      cambiar({ respuestas }, false);
    }
    if (!estado.cuidados?.marcados.length) metaDeHoy();
    // Con las metas a mano o con cuidados la meta queda, pero las calorías de hoy pasan a contar para el otro lado.
    if (objetivoDeAhora(estado) !== objetivoPermitido(antes)) cambiar(alDia(estado).estado, false);
  }

  /** Encender o apagar un hábito hoy. Devuelve los logros que se ganaron con eso. */
  function marcar(habito: string, hecho: boolean, origen: Origen): Logro[] {
    return marcarEnDia(habito, estado.hoy, hecho, origen);
  }

  /**
   * Encender o apagar un hábito hoy o en uno de los días recientes (lo tocado en el widget antes de
   * la medianoche), con la hora en que pasó: entre teléfonos gana de verdad el último. El resumen de
   * ese día se rearma, o se arma si Moss no se abrió ese día.
   */
  function marcarEnDia(habito: string, dia: ClaveDia, hecho: boolean, origen: Origen, cuando = momento()): Logro[] {
    if (dia > estado.hoy || dia < sumarDias(estado.hoy, -DIAS_DE_MARCAS)) return [];
    const clave = claveDeMarca(habito, dia);
    const marca: Marca = { habito, dia, hecho, momento: despuesDe(estado.marcas.get(clave)?.momento, cuando), origen };
    const marcas = new Map(estado.marcas).set(clave, marca);
    guardar((r) => r.guardarMarca(marca));
    let dias = estado.dias;
    if (dia !== estado.hoy) {
      const antes = dias.get(dia);
      const rehecho = antes
        ? rehacerDia(antes, [...marcas.values()])
        : resumirDia(dia, habitosDelDia(estado.habitos, dia), [...marcas.values()], periodoDe(estado.periodos, dia)?.constelacion ?? null);
      if (!mismoResumen(antes, rehecho)) {
        const nuevo: Dia = { ...rehecho, actualizado: despuesDe(antes?.actualizado) };
        dias = new Map(dias).set(dia, nuevo);
        guardar((r) => r.guardarDia(nuevo));
      }
    }
    const { estado: nuevo, ganados } = alDia({ ...estado, marcas, dias });
    // Un día que ya pasó cambia tu universo y la riqueza del cielo (dia.ts los rehace con la forma).
    cambiar(nuevo, dia !== estado.hoy);
    return ganados;
  }

  /**
   * Los hábitos de Salud de ese día que llegaron a su meta se encienden solos. Salud nunca los apaga, ni enciende lo
   * que apagaste a mano: una estrella de Salud también se corrige tocándola (especificación, «Registro»).
   */
  function encenderConSalud(dia: ClaveDia) {
    for (const h of habitosDelDia(estado.habitos, dia)) {
      if (h.fuente.tipo !== 'salud' || h.fuente.dato === 'acostarse') continue;
      if (!seEnciendeSola(estado.marcas.get(claveDeMarca(h.id, dia)), 'salud')) continue;
      const valor = valorDeSalud(estado, h.fuente.dato, dia);
      if (valor !== undefined && valor >= h.fuente.meta) marcarEnDia(h.id, dia, true, 'salud');
    }
  }

  function cambiarHabitos(lista: Habito[]) {
    const antes = new Map(estado.habitos.map((h) => [h.id, h]));
    // Lo que cambió le gana a lo que reemplaza, aunque lo de antes venga de un teléfono con el reloj adelantado.
    const habitos = lista.map((h) => {
      const a = antes.get(h.id);
      if (!a || a === h) return h;
      const actualizado = despuesDe(a.actualizado, h.actualizado ?? momento());
      return actualizado === h.actualizado ? h : { ...h, actualizado };
    });
    guardar((r) => r.guardarHabitos(habitos));
    cambiar(alDia({ ...estado, habitos }).estado, true);
  }

  /**
   * Guarda cosas de una colección de la comida y las pone en el estado: cada una reemplaza la de su clave y le gana,
   * aunque la de antes venga de un teléfono con el reloj adelantado.
   */
  function ponerComida<C extends Coleccion>(coleccion: C, cambios: DeComida[C][]) {
    if (!cambios.length) return;
    const clave = DE_COMIDA[coleccion].clave as (x: DeComida[C]) => string;
    const mapa = new Map(estado[coleccion] as Map<string, DeComida[C]>);
    const lista = cambios.map((x) => {
      const actualizado = despuesDe(mapa.get(clave(x))?.actualizado, x.actualizado);
      const y = actualizado === x.actualizado ? x : { ...x, actualizado };
      mapa.set(clave(y), y);
      return y;
    });
    guardar((r) => r.guardarComida(coleccion, lista));
    const conComida = coleccion === 'registros' ? conLaComida({ ...estado, registros: mapa as Estado['registros'] }, lista as Registro[]) : null;
    // El agua anotada y la noche de Moss cambian lo que llevan hoy los hábitos de Salud, que se ve en el cielo (dia.ts).
    const dato = coleccion === 'agua' ? 'agua' : coleccion === 'noches' ? 'sueno' : null;
    const conHabito = !!dato && habitosDelDia(estado.habitos, estado.hoy).some((h) => h.fuente.tipo === 'salud' && h.fuente.dato === dato);
    const llevaHoy = (e: Pick<Estado, 'salud' | 'agua' | 'noches'>) => (dato && conHabito ? valorDeSalud(e, dato, estado.hoy) : undefined);
    cambiar({ [coleccion]: mapa, ...conComida?.estado } as Partial<Estado>, !!conComida?.pasado || llevaHoy(estado) !== llevaHoy({ ...estado, [coleccion]: mapa }));
    if (dato) for (const dia of new Set((lista as (TomaDeAgua | NochePropia)[]).map((x) => ('dia' in x ? x.dia : x.fecha)))) encenderConSalud(dia);
  }

  /**
   * Lo registrado enciende o apaga los hábitos de comida de hoy y, si fue en otro de los días
   * recientes (la cena que se anotó al día siguiente, o pasada la medianoche), los de ese día; si Moss
   * no se abrió ese día, lo arma, como marcarEnDia. Dice también si cambió un día que ya pasó.
   */
  function conLaComida(base: Estado, cambiados: Registro[]) {
    const desde = sumarDias(base.hoy, -DIAS_DE_MARCAS);
    let marcas = base.marcas;
    let dias = base.dias;
    for (const dia of new Set(cambiados.map((r) => r.dia))) {
      if (dia >= base.hoy || dia < desde) continue;
      const previas = marcas;
      marcas = marcasDeLaComida(base, dia, marcas);
      const antes = dias.get(dia);
      if (!antes && marcas === previas) continue;
      const rehecho = antes
        ? rehacerDia(antes, [...marcas.values()])
        : resumirDia(dia, habitosDelDia(base.habitos, dia), [...marcas.values()], periodoDe(base.periodos, dia)?.constelacion ?? null);
      if (mismoResumen(antes, rehecho)) continue;
      const nuevo: Dia = { ...rehecho, actualizado: despuesDe(antes?.actualizado) };
      dias = new Map(dias).set(dia, nuevo);
      guardar((r) => r.guardarDia(nuevo));
    }
    return { estado: alDia({ ...base, marcas, dias }).estado, pasado: dias !== base.dias };
  }

  /** Borrar deja la marca, con su hora: así el borrado llega a los otros teléfonos. */
  function borrarDe<C extends 'registros' | 'recetas' | 'propios' | 'agua'>(coleccion: C, id: string): DeComida[C] | undefined {
    const x = (estado[coleccion] as Map<string, DeComida[C]>).get(id);
    if (!x || x.borrado) return undefined;
    ponerComida(coleccion, [borrado(x, momento())]);
    return x;
  }

  /**
   * Cada alimento es un registro; en un día que no llegó, planificado. Los de una misma vez van con
   * un milisegundo de diferencia: así, en cualquier teléfono, la línea los muestra en el orden en que se sumaron.
   */
  function registrar(items: Item[], donde: { comida: Comida; dia?: ClaveDia; momento?: string }): Registro[] {
    const dia = donde.dia ?? estado.hoy;
    const cuando = momento();
    const desde = Date.parse(donde.momento ?? cuando);
    const nuevos = items.map((it, i): Registro => ({
      fuente: it.fuente, ref: it.ref, nombre: it.nombre, cantidad: it.cantidad, valores: it.valores, ...(it.estimado ? { estimado: true as const } : {}),
      id: nuevoId(), dia, comida: donde.comida, momento: new Date(desde + i).toISOString(), planificado: dia > estado.hoy, actualizado: cuando,
    }));
    // Lo que cambia al comer va en el mismo cambio que lo comido.
    ponerComida('registros', [...nuevos, ...(nuevos.length && dia <= estado.hoy ? alComer(dia, donde.comida, nuevos[0].momento, nuevos) : [])]);
    return nuevos;
  }

  /**
   * Lo que cambió al comer la última vez, como estaba antes y como quedó (lo planificado que corrió y
   * lo sugerido que se fue), y lo que «Comí esto» confirmó, como estaba: si se deshace todo lo que se
   * anotó esa vez, vuelve. Queda solo en memoria, y solo de lo último que se anotó.
   */
  let sacado: { anotados: Set<string>; cambios: { antes: Registro; despues: Registro }[]; confirmados: Registro[] } | null = null;
  /** El registro cuyo borrado devolvió eso: deshacer ese borrado vuelve a correr lo que sigue. */
  let devueltoPor: string | null = null;

  /**
   * Al comer algo de una comida (anotarlo, «Comí esto» o deshacer su borrado), lo planificado que sigue
   * corre (correrLoQueSigue; con `correr` en falso, no) y lo sugerido de esa comida y lo que ya pasó se
   * van (plan.ts). Devuelve esos cambios, para guardarlos junto con lo comido, y se acuerda de cómo
   * estaba todo (`sacado`), para deshacerlo.
   */
  function alComer(dia: ClaveDia, comida: Comida, cuando: string, comidos: readonly Registro[], op: { correr?: boolean; confirmados?: Registro[] } = {}): Registro[] {
    const ids = new Set(comidos.map((r) => r.id));
    const corridos = op.correr !== false && dia === estado.hoy ? correrLoQueSigue(dia, comida, new Date(cuando), ids) : [];
    const corrido = new Map(corridos.map((r) => [r.id, r]));
    // Lo que sobra se mira con lo que corrió ya en su hora nueva.
    const sobran = sugerenciasQueSobran([...estado.registros.values()].filter((r) => !ids.has(r.id)).map((r) => corrido.get(r.id) ?? r), dia, comida, cuando);
    const sacados = new Set(sobran.map((r) => r.id));
    const hora = momento();
    const despues = [...corridos.filter((r) => !sacados.has(r.id)), ...sobran.map((r) => borrado(estado.registros.get(r.id)!, hora))];
    const cambios = despues.map((d) => ({ antes: estado.registros.get(d.id)!, despues: d }));
    sacado = cambios.length || op.confirmados?.length ? { anotados: ids, cambios, confirmados: op.confirmados ?? [] } : null;
    return despues;
  }

  /**
   * Deshacer lo anotado (o «Comí esto»): cuando ya no queda nada de esa vez, lo que había cambiado al
   * comer vuelve a su hora, salvo lo que se tocó después. Devuelve si volvió.
   */
  function devolverLoSugerido(id: string): boolean {
    if (!sacado?.anotados.delete(id) || sacado.anotados.size) return false;
    const { cambios } = sacado;
    sacado = null;
    const hora = momento();
    ponerComida('registros', cambios.filter((c) => estado.registros.get(c.antes.id) === c.despues).map((c) => restaurado(c.antes, hora)));
    return true;
  }

  /**
   * Lo planificado que sigue a una comida que se acaba de anotar corre lo mismo que ella (lo pediste el
   * 29/10/2026): si el desayuno planificado era a las 8 y desayunaste a las 9:30, el almuerzo
   * planificado pasa de las 13 a las 14:30, con la misma distancia entre las comidas. Corre solo con lo
   * primero que se come de esa comida en el día (`comidos`, los ids de lo que se acaba de comer): lo que
   * se suma después ya no lo mueve. Y no pasa de la próxima comida ya comida, como horasCorridas. La
   * hora de referencia es la del plan para esa comida o, sin plan, la del horario o la de siempre (la de
   * los avisos), corrida por lo que ya se comió: la hora en que la espera la línea. Devuelve lo que corre.
   */
  function correrLoQueSigue(dia: ClaveDia, comida: Comida, cuando: Date, comidos: ReadonlySet<string>): Registro[] {
    const orden = CON_HORA as readonly Comida[];
    const i = orden.indexOf(comida);
    if (i < 0) return [];
    const deEseDia = [...estado.registros.values()].filter((r) => !r.borrado && r.dia === dia);
    // Lo primero que se comió de cada comida, sin lo que se acaba de comer.
    const comidas: Partial<Record<Comida, number>> = {};
    for (const r of deEseDia) if (!r.planificado && !comidos.has(r.id)) comidas[r.comida] = Math.min(comidas[r.comida] ?? Infinity, minutosEnElDia(new Date(r.momento), dia));
    if (comidas[comida] !== undefined) return [];
    // Lo que sigue a una comida que ya se comió corrió con ella.
    const hasta = orden.findIndex((c, j) => j > i && comidas[c] !== undefined);
    const planificados = deEseDia.filter((r) => r.planificado);
    const delPlan = planificados.filter((r) => r.comida === comida).map((r) => minutosEnElDia(new Date(r.momento), dia));
    const horaDe = horasDeComerDe(estado);
    const referencia = delPlan.length ? Math.min(...delPlan) : horasCorridas(Object.fromEntries(orden.map((c) => [c, horaDe(c).minutos])), comidas)[comida]!;
    const corrimiento = minutosEnElDia(cuando, dia) - referencia;
    // Un rato no cambia nada: el plan queda como estaba.
    if (Math.abs(corrimiento) < 5) return [];
    const hora = momento();
    return planificados
      .filter((r) => orden.indexOf(r.comida) > i && (hasta < 0 || orden.indexOf(r.comida) < hasta))
      .map((r) => ({ ...r, momento: new Date(Date.parse(r.momento) + corrimiento * 60_000).toISOString(), actualizado: hora }));
  }

  /** La hora de dormir y cuántos avisos por día: lo que cambia se suma a lo que había. */
  function ponerAvisos(cambios: Partial<AjustesDeAvisos>) {
    const avisos = { ...estado.avisos, ...cambios };
    guardar((r) => r.guardarAjuste(AVISOS, JSON.stringify(avisos)));
    cambiar({ avisos }, false);
  }

  /** Tus horas de comer puestas a mano (Perfil › Tus respuestas): reemplazan a las que había. */
  function ponerHorasDeComer(horasDeComer: HorasAMano) {
    guardar((r) => r.guardarAjuste(HORAS_DE_COMER, JSON.stringify(horasDeComer)));
    cambiar({ horasDeComer }, false);
  }

  function ponerCanasta(nueva: Item[]) {
    guardar((r) => r.guardarAjuste(CANASTA, JSON.stringify(nueva)));
    cambiarLaCanasta(nueva);
  }

  /** Arranca de lo guardado; si falla, la próxima vez que se pida se vuelve a intentar. */
  function empezar(): Promise<void> {
    iniciando = arrancar().catch((error: unknown) => {
      iniciando = undefined;
      throw error;
    });
    return iniciando;
  }

  /** Los pendientes, sin los de hace más de una semana. */
  function ponerPendientes(lista: Pendiente[]) {
    const pendientes = pendientesVigentes(lista, estado.hoy);
    guardar((r) => r.guardarAjuste(PENDIENTES, JSON.stringify(pendientes)));
    cambiar({ pendientes }, false);
  }

  return {
    estado: () => estado,
    suscribir(oyente: () => void) {
      oyentes.add(oyente);
      return () => oyentes.delete(oyente);
    },
    /** Lo que se arma en la hoja de registro, con sus propios oyentes (ver `canasta` arriba). */
    canasta: () => canasta,
    suscribirCanasta(oyente: () => void) {
      oyentesDeLaCanasta.add(oyente);
      return () => oyentesDeLaCanasta.delete(oyente);
    },
    /** Se puede llamar varias veces: arranca una sola. Si falló, la próxima vez lo vuelve a intentar. */
    iniciar() {
      return iniciando ?? empezar();
    },
    /** Todo lo guardado, para exportarlo: también lo comido de hace más de cuatro meses, que no está en memoria. */
    async paraExportar(): Promise<Pick<Guardado, 'registros' | 'pesos' | 'metas'>> {
      const g = await enCola((r) => r.cargar('0000-01-01', '0000-01-01'));
      return { registros: g.registros, pesos: g.pesos, metas: g.metas };
    },
    /**
     * Borra todo lo del teléfono (al cerrar sesión o al borrar los datos) y arranca de nuevo como la
     * primera vez: con los hábitos de ejemplo y sin perfil, así que vuelve la entrada.
     */
    async olvidarTodo() {
      await iniciando;
      await enCola((r) => r.borrarTodo());
      controlDeHoy = null;
      cambiarLaCanasta([]);
      cambiar({ ...vacio(), listo: false }, true);
      return empezar();
    },
    /** Para la sincronización: el repositorio, en la misma cola que las escrituras. */
    enCola,
    marcar,
    marcarEnDia,
    /** Crear o editar un hábito. Si cambia la cantidad de un día, ese día pasa a otra constelación. */
    ponerHabito(habito: Habito) {
      cambiarHabitos([...estado.habitos.filter((h) => h.id !== habito.id), { ...habito, actualizado: momento() }]);
    },
    archivarHabito(id: string) {
      cambiarHabitos(estado.habitos.map((h) => (h.id === id ? { ...archivar(h, estado.hoy), actualizado: momento() } : h)));
    },
    /** Un hábito nuevo, desde hoy, después de los que hay. */
    crearHabito(datos: Pick<Habito, 'nombre' | 'icono' | 'dias' | 'fuente'>): Habito {
      const orden = Math.max(-1, ...estado.habitos.map((h) => h.orden)) + 1;
      const habito: Habito = { ...datos, id: nuevoId(), orden, desde: estado.hoy, actualizado: momento() };
      cambiarHabitos([...estado.habitos, habito]);
      return habito;
    },
    /**
     * Los primeros hábitos, apenas termina la entrada: los de ejemplo se archivan y se suman los
     * elegidos, desde hoy y en ese orden. Arman la primera constelación. Los que trajo la cuenta quedan.
     * Devuelve los hábitos nuevos, en el orden en que llegaron: así se les ponen sus avisos.
     */
    elegirPrimerosHabitos(elegidos: Pick<Habito, 'nombre' | 'icono' | 'dias' | 'fuente'>[]): Habito[] {
      const ahora = momento();
      const viejos = estado.habitos.map((h) => ((h.hasta && h.hasta < estado.hoy) || !esDeEjemplo(h) ? h : { ...archivar(h, estado.hoy), actualizado: ahora }));
      const nuevos = elegidos.map((d, i): Habito => ({ ...d, id: nuevoId(), orden: i, desde: estado.hoy, actualizado: ahora }));
      cambiarHabitos([...viejos, ...nuevos]);
      return nuevos;
    },
    /** La entrada termina sin el cuestionario: la cuenta ya traía su perfil (otro teléfono, reinstalar o volver a entrar). */
    terminarEntrada,
    /**
     * El final de la entrada: guarda las respuestas, el peso de hoy y, la primera vez, la meta de
     * arranque. Si la cuenta ya traía un perfil y metas, lo que el cuestionario no pregunta (el
     * estilo, el peso meta, el día del control, la semana y cómo come) y las metas quedan. Devuelve
     * la meta que vale desde hoy, para mostrarla. `sinLaCuenta`: con sesión, lo de la cuenta todavía no
     * bajó (sin red); el perfil va con la hora más vieja, así uno que ya tuviera la cuenta le gana al llegar.
     */
    responderCuestionario(c: Cuestionario, origenDelPeso: Peso['origen'] = 'manual', nuevo?: CuestionarioNuevo, sinLaCuenta = false): MetaGuardada {
      const antes = estado.perfil;
      const perfil = guardarRespuestas(c, origenDelPeso, nuevo, true, sinLaCuenta);
      terminarEntrada();
      if (estado.metas.length) {
        // Con las metas de la cuenta, como en Progreso: solo un objetivo distinto (o sin déficit) las mueve.
        if (!metaDeLaEstrategia(antes ?? perfil, perfil)) cambiar(alDia(estado).estado, false);
        return metaVigente(estado, estado.hoy) ?? estado.metas[estado.metas.length - 1];
      }
      const { gasto, metas } = nuevo?.meta ?? metasIniciales(c);
      const meta: MetaGuardada = { ...metas, desde: estado.hoy, gasto: Math.round(gasto / 10) * 10, motivo: 'inicial', momento: momento() };
      guardar((r) => r.guardarMeta(meta));
      ponerMetas([meta]);
      return meta;
    },
    /**
     * «Tus respuestas», desde Perfil: el cuestionario contestado otra vez. Guarda lo contestado como al final de la
     * entrada y rehace la meta desde hoy con lo nuevo (sin meta, con diálisis o embarazada antes de los 18, quedan
     * las que había: van a mano). Con otro objetivo, otro ritmo u otra fecha, lo elegido en Progreso › Ritmo y plazo
     * ya no vale (como en ponerEstrategia). Devuelve la meta que vale desde hoy.
     */
    cambiarRespuestas(c: Cuestionario, origenDelPeso: Peso['origen'], nuevo: CuestionarioNuevo): MetaGuardada | null {
      const antes = estado.perfil;
      if (!antes) return null;
      const fechaAntes = estado.respuestas?.fecha ?? null;
      soltarLaLlegada();
      const perfil = guardarRespuestas(c, origenDelPeso, nuevo, false);
      if (perfil.objetivo !== antes.objetivo || perfil.ritmo !== antes.ritmo || nuevo.respuestas.fecha !== fechaAntes) soltarElPlazo();
      if (!nuevo.meta) {
        cambiar(alDia(estado).estado, false);
        return metaVigente(estado, estado.hoy);
      }
      const meta: MetaGuardada = { ...nuevo.meta.metas, desde: estado.hoy, gasto: Math.round(nuevo.meta.gasto / 10) * 10, motivo: 'objetivo', momento: horaDeMeta(estado.hoy) };
      guardar((r) => r.guardarMeta(meta));
      ponerMetas([...estado.metas.filter((m) => m.desde !== meta.desde), meta].sort(porFecha((m) => m.desde)));
      return meta;
    },
    /**
     * Perfil › Cuidados: lo marcado y lo que se preguntó además, solo en el teléfono. A la cuenta va «sin déficit»,
     * y la meta de hoy sale con la regla de lo marcado (el riñón: 0,8 g de proteína por kilo; el embarazo, el extra de
     * su semana) o, sin nada, con la de siempre.
     */
    ponerCuidados(cuidados: CuidadosGuardados) {
      if (JSON.stringify(cuidados) === JSON.stringify(estado.cuidados)) return;
      guardar((r) => r.guardarAjuste(CUIDADOS, JSON.stringify(cuidados)));
      cambiar({ cuidados }, false);
      const antes = estado.perfil;
      const reglas = reglasDeCuidados(estado);
      if (!antes || !reglas) return;
      if (!!antes.sinDeficit !== sinDeficitDe(reglas)) {
        const perfil: Perfil = { ...antes, sinDeficit: sinDeficitDe(reglas), actualizado: despuesDe(antes.actualizado) };
        guardar((r) => r.guardarPerfil(perfil));
        cambiar({ perfil }, false);
      }
      metaDeHoy();
      // Sin déficit, bajar queda en mantener: con las metas a mano la meta queda, pero las calorías de hoy cuentan distinto.
      if (objetivoDeAhora(estado) !== objetivoPermitido(antes)) cambiar(alDia(estado).estado, false);
    },
    /**
     * La estrategia de Progreso: el objetivo y su ritmo, cómo se reparten los macros, el peso al que
     * se quiere llegar, el día del control y si se reparte la semana (`semana: undefined` deja de
     * repartirla). Cambiar el objetivo, el ritmo, el reparto o si va sin déficit (embarazo, lactancia o
     * una condición médica) fija metas nuevas desde hoy con el gasto que se venía midiendo; con las
     * metas a mano, quedan las que había. Un peso meta con un IMC de menos de 18,5 no se guarda.
     */
    ponerEstrategia(cambios: Partial<Pick<Perfil, 'objetivo' | 'ritmo' | 'estilo' | 'pesoMeta' | 'diaDelControl' | 'semana' | 'sinDeficit'>>) {
      const antes = estado.perfil;
      if (!antes) return;
      const { pesoMeta, ...resto } = cambios;
      const sano = pesoMeta === undefined || pesoMeta >= pesoMinimoSano(antes.alturaCm);
      const perfil: Perfil = { ...antes, ...resto, ...(sano && 'pesoMeta' in cambios ? { pesoMeta } : {}), actualizado: despuesDe(antes.actualizado) };
      guardar((r) => r.guardarPerfil(perfil));
      cambiar({ perfil }, false);
      if (perfil.objetivo !== antes.objetivo || perfil.pesoMeta !== antes.pesoMeta) soltarLaLlegada();
      fijarElObjetivo(antes, perfil);
      // Otro objetivo u otro ritmo: la fecha y la proteína elegidas en el cuestionario ya no son las de ahora.
      const r0 = estado.respuestas;
      if (r0 && (perfil.objetivo !== antes.objetivo || perfil.ritmo !== antes.ritmo)) {
        const respuestas: RespuestasGuardadas = { ...r0, fecha: null, recomponer: false, eleccion: { pct: null, proteinaPorKg: perfil.objetivo === antes.objetivo ? r0.eleccion.proteinaPorKg : null } };
        guardar((r) => r.guardarAjuste(RESPUESTAS, JSON.stringify(respuestas)));
        cambiar({ respuestas }, false);
      }
      // …ni lo elegido en Ritmo y plazo.
      if (perfil.objetivo !== antes.objetivo || perfil.ritmo !== antes.ritmo) soltarElPlazo();
      // El reparto de la semana cambia la meta de hoy, y el objetivo, para qué lado cuentan las calorías: con eso, su estrella.
      if (!metaDeLaEstrategia(antes, perfil) && ('semana' in cambios || objetivoPermitido(perfil) !== objetivoPermitido(antes))) cambiar(alDia(estado).estado, false);
    },
    /**
     * El ritmo o la fecha elegidos en Progreso › Ritmo y plazo (D35): quedan en el teléfono y la meta los sigue
     * desde hoy y en cada control. Con null vuelve el ritmo del perfil, y se suelta también la fecha del cuestionario.
     */
    /** El país de los alimentos, elegido en Perfil; null vuelve al del teléfono. */
    ponerPaisDeAlimentos(pais: string | null) {
      const elegido = pais && /^[A-Z]{2}$/.test(pais) ? pais : null;
      guardar((r) => r.guardarAjuste(PAIS, elegido ?? ''));
      cambiar({ paisDeAlimentos: elegido }, false);
    },
    /**
     * «¿Cómo sigues?», al terminar el mantenimiento sin haberlo decidido: Moss lo aplica desde hoy. Lo que ya no se
     * puede (otro cuidado, la meta cerca del peso sano mínimo) queda en mantener.
     */
    elegirLoQueSigue(despues: Exclude<Despues, 'despues'>) {
      const { llegada: l, perfil } = estado;
      if (!l || !perfil || etapaDelPlan(l, estado.hoy).cual !== 'pregunta') return;
      ponerLlegada({ ...l, despues: loQueSigue({ objetivo: l.objetivo, pesoMeta: l.pesoMeta, alturaCm: perfil.alturaCm, sinDeficit: perfil.sinDeficit }, despues) });
      revisarEtapa();
    },
    ponerPlazo(plazo: PlazoElegido | null) {
      const antes = estado.plazo;
      const r0 = estado.respuestas;
      const delCuestionario = !!r0 && (r0.fecha !== null || r0.eleccion.pct != null);
      if (plazo ? antes?.pct === plazo.pct && antes.fecha === plazo.fecha : !antes && !delCuestionario) return;
      guardar((r) => r.guardarAjuste(PLAZO, plazo ? JSON.stringify(plazo) : ''));
      cambiar({ plazo }, false);
      if (!plazo && r0 && delCuestionario) {
        const respuestas: RespuestasGuardadas = { ...r0, fecha: null, eleccion: { ...r0.eleccion, pct: null } };
        guardar((r) => r.guardarAjuste(RESPUESTAS, JSON.stringify(respuestas)));
        cambiar({ respuestas }, false);
      }
      metaDeHoy();
    },
    /**
     * Tus datos, desde Perfil: el sexo, el año de nacimiento, la altura y la actividad. Las metas no
     * cambian: el control de cada semana mide el gasto de verdad.
     */
    ponerDatos(cambios: Partial<Pick<Perfil, 'sexo' | 'nacimiento' | 'alturaCm' | 'actividad'>>) {
      const antes = estado.perfil;
      if (!antes) return;
      const perfil: Perfil = { ...antes, ...cambios, actualizado: despuesDe(antes.actualizado) };
      guardar((r) => r.guardarPerfil(perfil));
      // El piso del reparto de la semana depende del sexo.
      cambiar({ perfil, ...(cambios.sexo !== undefined && cambios.sexo !== antes.sexo ? alDia({ ...estado, perfil }).estado : {}) }, false);
    },
    /**
     * Tu nombre, desde Editar perfil (vacío lo borra). El que trae Apple al entrar va con la hora más
     * vieja posible, como los hábitos de ejemplo: queda solo si no había ninguno, y cualquier nombre
     * que escribas, en cualquier teléfono, le gana.
     */
    ponerNombre(texto: string, deApple = false) {
      const valor = limpiarNombre(texto);
      if (deApple ? !valor || estado.nombre : valor === (estado.nombre?.valor ?? '')) return;
      const nombre: Nombre = { valor, actualizado: deApple ? DESDE_SIEMPRE : despuesDe(estado.nombre?.actualizado) };
      guardar((r) => r.guardarAjuste(NOMBRE, JSON.stringify(nombre)));
      cambiar({ nombre }, false);
    },
    /**
     * Lo que se leyó de Salud. Los hábitos automáticos de hoy y de ayer que llegaron a su meta se
     * encienden solos (encenderConSalud), y los días sin peso toman el de Salud.
     */
    ponerSalud(s: LoDeSalud) {
      const nuevos: Peso[] = [];
      for (const [fecha, kg] of s.pesos) {
        // El de Salud es el primero del día (convertir.ts): uno de Salud guardado con otro valor se corrige; uno a mano o de Ascent, no.
        const antes = estado.pesos.find((p) => p.fecha === fecha);
        if (kg < 20 || kg > 400 || (antes && (antes.origen !== 'salud' || antes.kg === Math.round(kg * 10) / 10))) continue;
        // Con la hora en que te pesaste y no la de ahora: si no, le ganaría a uno que anotaste después a mano en otro teléfono.
        const pesada = s.pesadoEn?.get(fecha);
        nuevos.push({ fecha, kg: Math.round(kg * 10) / 10, origen: 'salud', momento: despuesDe(antes?.momento, pesada === undefined ? momento() : new Date(pesada).toISOString()) });
      }
      for (const peso of nuevos) guardar((r) => r.guardarPeso(peso));
      const pesos = nuevos.length ? [...estado.pesos.filter((p) => !nuevos.some((n) => n.fecha === p.fecha)), ...nuevos].sort(porFecha((p) => p.fecha)) : estado.pesos;
      // Los valores se ven en las etiquetas del cielo: si cambian, se rearma.
      // Lo mínimo de sus noches queda en el teléfono, para los avisos mientras Salud no se pueda leer (D45).
      const guardadas = nochesParaGuardar(s.noches, s.dia);
      const nochesDeSalud = JSON.stringify(guardadas) === JSON.stringify(estado.nochesDeSalud) ? estado.nochesDeSalud : guardadas;
      if (nochesDeSalud !== estado.nochesDeSalud) guardar((r) => r.guardarNochesDeSalud(guardadas));
      cambiar({ salud: s, pesos, nochesDeSalud }, JSON.stringify(estado.salud?.valores ?? null) !== JSON.stringify(s.valores));
      rehacerElControlCon(nuevos);
      revisarEtapa();
      // Lo de ayer, entero: lo que llegó a la meta con Moss cerrada.
      if (s.ayer) encenderConSalud(s.ayer.dia);
      encenderConSalud(s.dia);
    },
    /** Salud no se pidió en este teléfono: no hay noches de Salud que esperar, y los avisos se arman con las de Moss (D45). */
    sinSalud() {
      // Noches de Salud guardadas hay solo si se pidió Salud: con ellas, el «no se pidió» es que no se pudo leer (en
      // segundo plano con el iPhone recién prendido, antes de desbloquearlo), y se quedan.
      if (estado.nochesDeSalud) return;
      guardar((r) => r.guardarNochesDeSalud([]));
      cambiar({ nochesDeSalud: [] }, false);
    },
    /**
     * Con Ascent vinculada, sus sesiones (sin vínculo, null): las pone ascent.ts cuando llegan. Mueven la meta de hoy, y con
     * ella sus estrellas de la comida.
     */
    ponerGimnasioDeAscent(gimnasio: GimnasioDeAscent | null) {
      // Llega igual en cada vuelta a Moss: sin cambios, no se rehace el día ni se reprograman los avisos.
      if (JSON.stringify(gimnasio) === JSON.stringify(gimnasioDeAscent)) return;
      gimnasioDeAscent = gimnasio;
      cambiar({ ...alDia(estado).estado, gimnasio }, false);
    },
    /**
     * Con Ascent vinculada, sus pesos (sin vínculo, ninguno): los pone ascent.ts cuando llegan. Si el control de hoy ya
     * corrió sin ellos, se vuelve a hacer, como con los de Salud, y se mira si llegaste.
     */
    ponerPesosDeAscent(pesos: readonly PesoCompartido[]) {
      const antes = pesosDeAscent;
      pesosDeAscent = pesos;
      rehacerElControlCon(pesoUnico([], pesos).filter((p) => !antes.some((a) => a.fecha === p.fecha && a.kg === p.kg)));
      revisarEtapa();
    },
    /**
     * Volver de las metas a mano a las de Moss: las del objetivo y el reparto con lo elegido (la fecha, el ritmo y la
     * proteína) o las de los cuidados, con el gasto que se venía midiendo.
     */
    metasDeMoss(): MetaGuardada | null {
      const ultima = estado.metas[estado.metas.length - 1];
      const perfil = estado.perfil;
      const pesoKg = pesoDeHoy();
      if (!ultima || !perfil || pesoKg === undefined) return null;
      const metas = metaDeAhora(ultima.gasto, perfil, pesoKg);
      return metas ? ponerMetaDesdeHoy(metas, ultima.gasto) : null;
    },
    /**
     * Las metas a mano, desde hoy: los gramos de cada macro (y las kcal, si se dan), con el gasto que
     * se venía midiendo. Por debajo del piso de calorías no se guardan (motivoParaNo).
     */
    ponerMetasAMano(macros: Omit<Macros, 'kcal'> & { kcal?: number }): MetaGuardada | null {
      const ultima = estado.metas[estado.metas.length - 1];
      if (!ultima) return null;
      const manual = metaManual(macros);
      if (estado.perfil && motivoParaNo(manual, estado.perfil.sexo)) return null;
      const meta: MetaGuardada = { ...manual, desde: estado.hoy, gasto: ultima.gasto, motivo: 'manual', momento: horaDeMeta(estado.hoy) };
      guardar((r) => r.guardarMeta(meta));
      ponerMetas([...estado.metas.filter((m) => m.desde !== meta.desde), meta].sort(porFecha((m) => m.desde)));
      return meta;
    },
    // ---------------------------------------------------------------- lo que se come
    /** Anotar lo comido (o lo planificado, en un día que no llegó). Devuelve los registros nuevos. */
    registrar,
    /**
     * Corregir un registro desde su ventana: la cantidad y sus valores, si fue a ojo, la comida o la
     * hora; o pasarlo a la otra versión del mismo alimento (de crudo a cocido).
     */
    cambiarRegistro(id: string, cambios: Partial<Pick<Registro, 'fuente' | 'ref' | 'nombre' | 'cantidad' | 'valores' | 'comida' | 'momento'>> & { estimado?: boolean }) {
      const r = estado.registros.get(id);
      if (!r || r.borrado) return;
      const { estimado, ...resto } = cambios;
      const { estimado: _antes, ...sinMarca } = r;
      const marca = (estimado ?? r.estimado) ? { estimado: true as const } : {};
      ponerComida('registros', [{ ...sinMarca, ...resto, ...marca, actualizado: momento() }]);
    },
    /** Devuelve lo borrado (para el aviso de deshacer). */
    borrarRegistro(id: string) {
      const x = borrarDe('registros', id);
      devueltoPor = devolverLoSugerido(id) ? id : null;
      return x;
    },
    /**
     * Lo comido que vuelve saca otra vez lo sugerido que su borrado había devuelto y, si lo había
     * devuelto todo (era lo último de esa vez), vuelve a correr lo que sigue.
     */
    deshacerBorrado(id: string) {
      const r = estado.registros.get(id);
      if (!r?.borrado) return;
      const vuelto = restaurado(r, momento());
      const correr = devueltoPor === id;
      devueltoPor = null;
      ponerComida('registros', [vuelto, ...(!vuelto.planificado && vuelto.dia <= estado.hoy ? alComer(vuelto.dia, vuelto.comida, vuelto.momento, [vuelto], { correr }) : [])]);
    },
    /** Una comida (o el día entero, sin `comida`) a otro día: a la misma hora y, si el día no llegó, planificada. */
    copiar(desde: { dia: ClaveDia; comida?: Comida }, hacia: { dia: ClaveDia; comida?: Comida }): Registro[] {
      const copia = copiar(estado.registros.values(), desde, hacia, { hoy: estado.hoy, ahora: momento(), nuevoId });
      ponerComida('registros', copia);
      return copia;
    },
    /**
     * Algunos alimentos de una misma comida a otra comida u otro día (mantener apretado: «Copiar a…»; «Mover
     * a…» es copiar y borrar lo de antes). Como `copiar`: si el día no llegó, planificados. Con `minutos`, a esa
     * hora del día de destino (la de la comida a la que van); si no, a la misma hora que tenían.
     */
    copiarRegistros(ids: readonly string[], hacia: { dia: ClaveDia; comida: Comida; minutos?: number }): Registro[] {
      const elegidos = ids.map((id) => estado.registros.get(id)).filter((r): r is Registro => !!r && !r.borrado);
      if (!elegidos.length) return [];
      const [primero] = elegidos;
      const p = partesDe(hacia.dia);
      const copia = copiar(elegidos.filter((r) => r.dia === primero.dia && r.comida === primero.comida), { dia: primero.dia, comida: primero.comida }, hacia, { hoy: estado.hoy, ahora: momento(), nuevoId })
        .map((r, i) => (hacia.minutos === undefined ? r : { ...r, momento: new Date(p.anio, p.mes, p.dia, 0, hacia.minutos, 0, i).toISOString() }));
      // Lo que queda comido es como anotarlo: lo que cambia al comer va en el mismo cambio.
      const comidos = copia.filter((r) => !r.planificado);
      ponerComida('registros', [...copia, ...(comidos.length ? alComer(hacia.dia, hacia.comida, comidos[0].momento, comidos) : [])]);
      return copia;
    },
    /**
     * Llegó el día: lo planificado a mano pasa a registrado. Devuelve cuántos. Lo que armó el plan se
     * anota de a una comida («Comí esto»): si no, se anotaría también la cena que todavía no se comió.
     * Como al anotar, lo sugerido de esas comidas se va; lo que sigue no corre: ya estaba a su hora.
     */
    confirmarPlanificados(dia: ClaveDia = estado.hoy): number {
      const hechos = confirmar(estado.registros.values(), dia, momento()).filter((r) => !r.plan);
      const sacados = new Map([...new Set(hechos.map((r) => r.comida))].flatMap((c) => {
        const de = hechos.filter((r) => r.comida === c);
        return alComer(dia, c, de[0].momento, de, { correr: false });
      }).map((r) => [r.id, r]));
      // Deshacer (volverAPlanificar) devuelve lo sugerido de todas esas comidas, no solo de la última.
      sacado = sacados.size ? { anotados: new Set(hechos.map((r) => r.id)), cambios: [...sacados.values()].map((d) => ({ antes: estado.registros.get(d.id)!, despues: d })), confirmados: [] } : null;
      ponerComida('registros', [...hechos, ...sacados.values()]);
      return hechos.length;
    },
    // ---------------------------------------------------------------- el plan de comidas
    planificar,
    /**
     * «Comí esto»: lo planificado de una comida pasa a anotado, con un toque. Devuelve los ids, para
     * deshacer. Hoy va a la hora en que lo dijiste y, con `cuando` (la del toque en el widget), a esa
     * hora, en cualquier día; lo planificado que sigue corre desde ahí.
     */
    confirmarComida(dia: ClaveDia, comida: Comida, cuando?: string): string[] {
      const ahora = momento();
      const hora = cuando ?? (dia === estado.hoy ? ahora : undefined);
      const hechos = confirmar(estado.registros.values(), dia, ahora, comida).map((r, i) => (hora ? { ...r, momento: new Date(Date.parse(hora) + i).toISOString() } : r));
      if (!hechos.length) return [];
      const confirmados = hechos.map((r) => estado.registros.get(r.id)!);
      ponerComida('registros', [...hechos, ...alComer(dia, comida, hechos[0].momento, hechos, { confirmados })]);
      return hechos.map((r) => r.id);
    },
    /** Deshacer «Comí esto»: vuelve a planificado, a la hora que tenía, y lo que corrió o se sacó, también. */
    volverAPlanificar(ids: readonly string[]) {
      const cuando = momento();
      const antes = new Map((sacado?.confirmados ?? []).map((r) => [r.id, r.momento]));
      ponerComida('registros', ids.flatMap((id) => {
        const r = estado.registros.get(id);
        return r && !r.borrado ? [{ ...r, planificado: true, momento: antes.get(id) ?? r.momento, actualizado: cuando }] : [];
      }));
      ids.forEach(devolverLoSugerido);
    },
    /**
     * «Otra» y «No me gusta»: la comida planificada pasa a ser otra, a la misma hora. Devuelve cómo
     * deshacerlo.
     */
    cambiarPlanificada(dia: ClaveDia, nueva: ComidaPlaneada, horaDe: (c: Comida) => number): () => void {
      const viejos = delDia(estado.registros.values(), dia).filter((r) => r.planificado && r.comida === nueva.comida);
      const cuando = momento();
      ponerComida('registros', viejos.map((r) => borrado(r, cuando)));
      const nuevos = planificar(dia, [nueva], horaDe, viejos.length ? { [nueva.comida]: Date.parse(viejos[0].momento) } : {});
      return () => {
        const despues = momento();
        ponerComida('registros', [...nuevos.map((r) => borrado(r, despues)), ...viejos.map((r) => restaurado(r, despues))]);
      };
    },
    /** Cómo comes (dieta, alergias, comidas, tiempo y lo que gusta o no): va en el perfil y sube con él. */
    ponerComer(comer: Preferencias) {
      const antes = estado.perfil;
      if (!antes) return;
      const perfil: Perfil = { ...antes, comer, actualizado: despuesDe(antes.actualizado) };
      guardar((r) => r.guardarPerfil(perfil));
      cambiar({ perfil }, false);
    },
    /** Los bloques de Inicio, en su orden y cuáles se ven. */
    ponerInicio(inicio: NonNullable<Estado['inicio']>) {
      guardar((r) => r.guardarAjuste(INICIO, JSON.stringify(inicio)));
      cambiar({ inicio }, false);
    },
    /** Las comidas que avisan; null los apaga. */
    ponerAvisos,
    ponerHorasDeComer,
    /** Por dónde va la entrada: si se cierra la app, se retoma ahí. */
    ponerAvanceDeEntrada(avance: unknown) {
      guardar((r) => r.guardarAjuste(AVANCE, JSON.stringify(avance)));
      cambiar({ avanceDeEntrada: avance }, false);
    },
    /** El aviso de un hábito; null lo saca. */
    ponerAvisoDeHabito(habito: string, aviso: Omit<AvisoDeHabito, 'habito'> | null) {
      const otros = (estado.avisos.habitos ?? []).filter((x) => x.habito !== habito);
      ponerAvisos({ habitos: aviso ? [...otros, { ...aviso, habito }] : otros });
    },
    ponerRecordatorios(comidas: Comida[] | null) {
      guardar((r) => r.guardarAjuste(RECORDATORIOS, JSON.stringify(comidas)));
      cambiar({ recordatorios: comidas }, false);
    },
    ponerSistema(sistema: Sistema) {
      guardar((r) => r.guardarAjuste(SISTEMA, sistema));
      cambiar({ sistema }, false);
    },
    /** La calidad de las animaciones; null vuelve a la automática. */
    ponerCalidad(calidad: Calidad | null) {
      guardar((r) => r.guardarAjuste(CALIDAD, calidad ?? ''));
      cambiar({ calidad }, false);
    },
    /** Los números de la comida: a la vista o no (solo las figuras y las barras). */
    /** Cuándo entrenás; null lo saca. */
    ponerEntreno(entreno: Entreno | null) {
      guardar((r) => r.guardarAjuste(ENTRENO, entreno ? JSON.stringify(entreno) : ''));
      cambiar({ entreno }, false);
    },
    /** Lo que esas palabras quieren decir, ya normalizadas («leche» → el id de la descremada). */
    ponerAlias(palabras: string, id: number) {
      if (estado.alias[palabras] === id) return;
      const alias = { ...estado.alias, [palabras]: id };
      guardar((r) => r.guardarAjuste(ALIAS, JSON.stringify(alias)));
      cambiar({ alias }, false);
    },
    /** Desde cuándo toma creatina; null, que no. */
    ponerCreatina(creatina: ClaveDia | null) {
      guardar((r) => r.guardarAjuste(CREATINA, creatina ?? ''));
      cambiar({ creatina }, false);
    },
    ponerVerEntreno(verEntreno: boolean) {
      guardar((r) => r.guardarAjuste(VER_ENTRENO, verEntreno ? '' : 'no'));
      cambiar({ verEntreno }, false);
    },
    /** A qué hora empieza el día (D32): si con el nuevo ya es otro día (o todavía es ayer), se arma ese. */
    ponerCorte(corte: number) {
      const elegido = corteDe(String(corte));
      guardar((r) => r.guardarAjuste(CORTE, String(elegido)));
      cambiar({ corte: elegido }, false);
      const hoy = diaLogico(ahora(), elegido, zona());
      if (estado.listo && hoy !== estado.hoy) cambiar(alDia({ ...estado, hoy }).estado, true);
    },
    /** Tu horario, o null para volver a tu hora de siempre. */
    ponerHorarioDeSueno(h: HorarioDeSueno | null) {
      guardar((r) => r.guardarAjuste(HORARIO_DE_SUENO, h ? JSON.stringify(h) : ''));
      cambiar({ horarioDeSueno: h }, false);
    },
    /** El despertador de Moss que está puesto, o null. Igual que el guardado, nada: así no se reprograman los avisos. */
    ponerDespertador(d: Despertador | null) {
      const nuevo = d && { hora: d.hora, minuto: d.minuto, dias: [...d.dias].sort((a, b) => a - b) };
      if (JSON.stringify(nuevo) === JSON.stringify(estado.despertador)) return;
      guardar((r) => r.guardarAjuste(DESPERTADOR, nuevo ? JSON.stringify(nuevo) : ''));
      cambiar({ despertador: nuevo }, false);
    },
    /**
     * El margen para dormirte: los minutos elegidos (MARGENES, en sinReloj.ts), o null para el de fábrica. Las
     * noches estimadas y sin confirmar de las últimas cuatro semanas se arman de nuevo con él: si no, la deuda
     * tardaría dos semanas en enterarse.
     */
    ponerLatencia(minutos: number | null) {
      const elegida = minutos === null ? null : latenciaDe(String(minutos));
      guardar((r) => r.guardarAjuste(LATENCIA, elegida === null ? '' : String(elegida)));
      cambiar({ latencia: elegida }, false);
      const desde = sumarDias(estado.hoy, -NOCHES_QUE_SE_REARMAN);
      ponerComida('noches', [...estado.noches.values()].flatMap((n) => {
        const hora = n.fecha >= desde && !n.borrado ? sinLasRestas(n.hora, margenParaDormirte(elegida)) : null;
        // Como lo que estima el teléfono solo (ponerHoraDeLaNoche): no le gana a lo confirmado en otro teléfono que todavía no llegó.
        return hora ? [{ ...n, hora, actualizado: despuesDe(n.actualizado, DESDE_SIEMPRE) }] : [];
      }));
    },
    /** Las noches de las últimas dos semanas ya se rehicieron con la regla nueva: no se vuelve a hacer. */
    marcarSuenoRehecho() {
      guardar((r) => r.guardarAjuste(SUENO_REHECHO, 'si'));
      cambiar({ suenoRehecho: true }, false);
    },
    /** Las noches de los últimos días ya se estimaron de nuevo con los despertares: no se vuelve a hacer. */
    marcarSuenoConDespertares() {
      guardar((r) => r.guardarAjuste(SUENO_CON_DESPERTARES, 'si'));
      cambiar({ suenoConDespertares: true }, false);
    },
    /** «Necesito dormir»: los minutos elegidos (NECESIDADES, en sueno.ts), o null para lo de tu edad. */
    ponerNecesidad(minutos: number | null) {
      const elegida = minutos === null ? null : necesidadDe(String(minutos));
      guardar((r) => r.guardarAjuste(NECESIDAD, elegida === null ? '' : String(elegida)));
      cambiar({ necesidad: elegida }, false);
    },
    /** Cómo se ven las calorías del día. */
    ponerKcal(kcal: EstiloDeKcal) {
      guardar((r) => r.guardarAjuste(KCAL, kcal));
      cambiar({ kcal }, false);
    },
    ponerNumeros(numeros: boolean) {
      guardar((r) => r.guardarAjuste(NUMEROS, numeros ? '' : 'no'));
      cambiar({ numeros }, false);
    },
    /** Mandar, sin la cuenta, lo que se busca y no se encuentra. */
    ponerMandarBusquedas(si: boolean) {
      guardar((r) => r.guardarAjuste(BUSQUEDAS, si ? 'si' : ''));
      cambiar({ mandarBusquedas: si }, false);
    },
    /** De cuál aparato sale la noche; null vuelve a la automática (la más precisa de cada noche). */
    ponerFuenteDelSueno(id: string | null) {
      guardar((r) => r.guardarAjuste(FUENTE_DEL_SUENO, id ?? ''));
      cambiar({ fuenteDelSueno: id }, false);
    },
    /**
     * Moss se abrió o se cerró. Al abrir queda un momento; al cerrar, ese momento se vuelve un rato.
     * Si se cerró sin avisar (el sistema la cerró), queda el momento. Lo de hace más de tres días se va.
     */
    anotarUso(que: 'abrir' | 'cerrar', en = ahora().getTime()) {
      const lista = estado.uso.filter(([, hasta]) => hasta >= en - DIAS_DE_USO * 86_400_000);
      const ultimo = lista[lista.length - 1];
      let uso: [number, number][];
      if (que === 'abrir') uso = [...lista, [en, en]];
      else if (ultimo && ultimo[0] === ultimo[1] && en >= ultimo[0]) uso = [...lista.slice(0, -1), [ultimo[0], en]];
      else return;
      guardar((r) => r.guardarAjuste(USO, JSON.stringify(uso)));
      cambiar({ uso }, false);
    },
    /**
     * Te despertaste a esta hora ese día, y Moss lo supo a esta otra (minutos desde la medianoche). Queda lo más temprano
     * que llegó: abrir Moss a las 7:40 y, después, la noche de Salud que terminó a las 7:10 dicen las 7:10. Cuándo se supo
     * queda el de la primera vez: lo que ya sonó no se corre. `soloAlAbrir`: solo lo dice haber abierto Moss; a la misma
     * hora, una señal de verdad (la noche de Salud, el despertador) se lo saca.
     */
    ponerDespertar(dia: ClaveDia, minutos: number, sabido: number, soloAlAbrir = false) {
      const antes = estado.despertares[dia];
      const igual = antes !== undefined && antes.despertar === minutos && (!antes.soloAlAbrir || soloAlAbrir);
      if (!esMinuto(minutos) || !Number.isFinite(sabido) || (antes !== undefined && antes.despertar < minutos) || igual) return;
      const nuevo: Despertar = { despertar: Math.round(minutos), sabido: antes?.sabido ?? Math.round(sabido), ...(soloAlAbrir ? { soloAlAbrir: true as const } : {}) };
      const despertares = recientes({ ...estado.despertares, [dia]: nuevo }, estado.hoy);
      guardar((r) => r.guardarAjuste(DESPERTARES, JSON.stringify(despertares)));
      cambiar({ despertares }, false);
    },
    /** Lo que contestaste a «¿Desayunas hoy?» ese día, con los botones del aviso. */
    ponerDesayuno(dia: ClaveDia, respuesta: RespuestaDelDesayuno) {
      if (estado.desayunos[dia] === respuesta) return;
      const desayunos = recientes({ ...estado.desayunos, [dia]: respuesta }, estado.hoy);
      guardar((r) => r.guardarAjuste(DESAYUNOS, JSON.stringify(desayunos)));
      cambiar({ desayunos }, false);
    },
    /**
     * Un pendiente, anotado ahora: es para mañana (diaDeLosPendientes). Sin texto, o con la lista de ese día llena,
     * no se anota y devuelve null.
     */
    ponerPendiente(texto: string): Pendiente | null {
      const para = diaDeLosPendientes(estado.hoy);
      const limpio = limpiarPendiente(texto);
      if (!limpio || pendientesLlenos(estado.pendientes, para)) return null;
      const nuevo: Pendiente = { id: nuevoId(), texto: limpio, hecho: false, para };
      ponerPendientes([...estado.pendientes, nuevo]);
      return nuevo;
    },
    quitarPendiente(id: string) {
      if (estado.pendientes.some((p) => p.id === id)) ponerPendientes(estado.pendientes.filter((p) => p.id !== id));
    },
    /** Tachar uno en Inicio, o volver a dejarlo sin hacer. */
    marcarPendiente(id: string, hecho: boolean) {
      if (estado.pendientes.some((p) => p.id === id && p.hecho !== hecho)) ponerPendientes(estado.pendientes.map((p) => (p.id === id ? { ...p, hecho } : p)));
    },
    ponerEnCanasta: (item: Item) => ponerCanasta([...canasta, item]),
    cambiarEnCanasta: (i: number, item: Item) => ponerCanasta(canasta.map((x, k) => (k === i ? item : x))),
    quitarDeCanasta: (i: number) => ponerCanasta(canasta.filter((_, k) => k !== i)),
    /** «Agregar»: lo de la canasta pasa de una vez a registros, y la canasta queda vacía. */
    agregarCanasta(donde: { comida: Comida; dia?: ClaveDia; momento?: string }): Registro[] {
      const nuevos = registrar(canasta, donde);
      if (nuevos.length) ponerCanasta([]);
      return nuevos;
    },
    /** Una receta o una comida guardada, nueva o editada. */
    guardarReceta(receta: Omit<Receta, 'id' | 'actualizado' | 'borrado'> & { id?: string }): Receta {
      const r: Receta = { ...receta, id: receta.id ?? nuevoId(), actualizado: momento() };
      ponerComida('recetas', [r]);
      return r;
    },
    borrarReceta: (id: string) => borrarDe('recetas', id),
    guardarPropio(alimento: Omit<AlimentoPropio, 'id' | 'actualizado' | 'borrado'> & { id?: string }): AlimentoPropio {
      const a: AlimentoPropio = { ...alimento, id: alimento.id ?? nuevoId(), actualizado: momento() };
      ponerComida('propios', [a]);
      return a;
    },
    borrarPropio: (id: string) => borrarDe('propios', id),
    ponerFavorito(fuente: Fuente, ref: string, favorito: boolean) {
      ponerComida('favoritos', [{ fuente, ref, favorito, actualizado: momento() }]);
    },
    /** Un vaso de 250 ml, o lo que se diga, hoy o el día y a la hora de un toque en un widget. */
    sumarAgua(ml = 250, donde: { dia?: ClaveDia; momento?: string } = {}): TomaDeAgua {
      const cuando = momento();
      const toma: TomaDeAgua = { id: nuevoId(), dia: donde.dia ?? estado.hoy, ml, momento: donde.momento ?? cuando, actualizado: cuando };
      ponerComida('agua', [toma]);
      return toma;
    },
    quitarAgua: (id: string) => borrarDe('agua', id),
    // ---------------------------------------------------------------- el cuerpo
    /**
     * Las medidas de un día: se suman a las que ya había ese día (no hace falta medir todo junto).
     * Lo que está fuera de lo posible no se guarda. Devuelve cómo quedó el día, o null si no había nada válido.
     */
    guardarMedidas(cm: Centimetros, fecha: ClaveDia = estado.hoy): Medidas | null {
      const validas = Object.fromEntries(SITIOS.flatMap((s) => (cm[s] !== undefined && medidaValida(s, cm[s]!) ? [[s, cm[s]]] : [])));
      if (!Object.keys(validas).length) return null;
      const antes = estado.medidas.get(fecha);
      const { borrado: _b, ...previas } = antes && !antes.borrado ? antes : { fecha };
      const dia: Medidas = { ...previas, ...validas, fecha, actualizado: momento() };
      ponerComida('medidas', [dia]);
      return dia;
    },
    /** Cómo dijiste que dormiste la noche que terminó `fecha` (de 1 a 5). */
    ponerCara(fecha: ClaveDia, cara: Cara) {
      const antes = estado.noches.get(fecha);
      ponerComida('noches', [{ ...(antes && !antes.borrado ? antes : {}), fecha, cara, actualizado: momento() }]);
    },
    /**
     * La hora del sueño de una noche sin reloj: la estimada, o la que confirmaste o corregiste. Con `sola`, la que estimó
     * el teléfono sin que tocaras nada: va con la hora de lo que reemplaza más un milisegundo (sin nada, la más vieja),
     * así nunca le gana a lo que hiciste a mano en otro teléfono y todavía no llegó, como la cara o la hora confirmada.
     */
    ponerHoraDeLaNoche(fecha: ClaveDia, hora: NonNullable<NochePropia['hora']>, sola = false) {
      const antes = estado.noches.get(fecha);
      // La estimación lee la noche y espera al movimiento: lo que confirmaste o corregiste mientras tanto queda. La
      // aceptada con «Sí» tal como se propuso, no, mientras se rehacen las noches de la regla de antes (rehacerLasNoches).
      const guardada = antes && !antes.borrado ? antes.hora : undefined;
      if (sola && guardada && guardada.origen !== 'estimada' && (estado.suenoRehecho || !aceptadaSinCambios(guardada))) return;
      ponerComida('noches', [{ ...(antes && !antes.borrado ? antes : {}), fecha, hora, actualizado: sola ? despuesDe(antes?.actualizado, DESDE_SIEMPRE) : momento() }]);
    },
    borrarMedidas(fecha: ClaveDia) {
      const x = estado.medidas.get(fecha);
      if (x && !x.borrado) ponerComida('medidas', [borrado(x, momento())]);
    },
    /** Un peso por día: si ese día ya tenía uno, queda el último. */
    anotarPeso(kg: number, origen: Peso['origen'], fecha: ClaveDia = estado.hoy) {
      const peso: Peso = { fecha, kg, origen, momento: despuesDe(estado.pesos.find((p) => p.fecha === fecha)?.momento) };
      guardar((r) => r.guardarPeso(peso));
      cambiar({ pesos: [...estado.pesos.filter((p) => p.fecha !== fecha), peso].sort(porFecha((p) => p.fecha)) }, false);
      revisarEtapa();
    },
    /**
     * Mezcla lo que bajó de la cuenta: de cada cosa gana la versión más nueva. Lo que llega y gana
     * se guarda sin quedar pendiente, y el día de hoy se vuelve a armar con eso, ya mismo. Cuando quedó
     * guardado, dice si cambió algo; si no se pudo guardar (o algo de antes quedó sin guardar), falla:
     * así lo bajado no se da por bajado.
     */
    mezclar(remoto: Datos): Promise<boolean> {
      const local: Datos = {
        habitos: estado.habitos, periodos: estado.periodos, dias: [...estado.dias.values()], marcas: [...estado.marcas.values()],
        logros: estado.logros, perfil: estado.perfil, nombre: estado.nombre, metas: estado.metas, pesos: estado.pesos, semilla: estado.semilla, ...listasDe(estado),
      };
      const sinGuardar = () => new Error('Lo bajado de la cuenta no se pudo guardar: se vuelve a pedir al abrir Moss');
      const g = ganadores(local, remoto);
      if (sinCambios(g)) return nubeSinGuardar ? Promise.reject(sinGuardar()) : Promise.resolve(false);
      const guardado = enCola((r) => r.guardarDeLaNube(g)).then(
        () => {
          if (nubeSinGuardar) throw sinGuardar();
          return true;
        },
        (error: unknown) => {
          nubeSinGuardar = true;
          throw error;
        },
      );
      const d = aplicar(local, g);
      const semilla = d.semilla ?? estado.semilla;
      const desde = sumarDias(estado.hoy, -DIAS_DE_MARCAS);
      const marcas = d.marcas.filter((m) => m.dia >= desde);
      const dias = new Map(d.dias.map((x) => [x.clave, x]));
      // Los días recientes se rearman con las marcas de todos los teléfonos: si dos marcaron cosas
      // distintas el mismo día sin conexión, el resumen que ganó tiene solo las de uno. Hoy lo rearma alDia.
      const tocados = new Set([...g.marcas.map((m) => m.dia), ...g.dias.map((x) => x.clave)]);
      for (const clave of tocados) {
        const dia = dias.get(clave);
        if (!dia || clave < desde || clave === estado.hoy) continue;
        const rehecho = rehacerDia(dia, marcas);
        if (mismoResumen(dia, rehecho)) continue;
        const arreglado: Dia = { ...rehecho, actualizado: despuesDe(dia.actualizado) };
        dias.set(clave, arreglado);
        guardar((r) => r.guardarDia(arreglado));
      }
      const comida = mapasDe(d);
      const { estado: nuevo } = alDia({
        hoy: estado.hoy,
        habitos: d.habitos,
        periodos: d.periodos,
        semilla,
        dias,
        marcas: new Map(marcas.map((m) => [claveDeMarca(m.habito, m.dia), m])),
        logros: d.logros,
        registros: comida.registros,
        metas: d.metas,
        perfil: d.perfil,
        pesos: d.pesos,
        respuestas: estado.respuestas,
        objetivos: estado.objetivos,
      });
      cambiar({ ...nuevo, semilla, perfil: d.perfil, nombre: d.nombre ?? null, metas: d.metas, pesos: d.pesos, ...comida }, true);
      revisarEtapa();
      return guardado;
    },
    /** Si ya es otro día (medianoche, o la app vuelve del fondo), arma el nuevo. */
    revisarDia(): boolean {
      const hoy = diaLogico(ahora(), estado.corte, zona());
      if (!estado.listo || hoy === estado.hoy) return false;
      cambiar(alDia({ ...estado, hoy }).estado, true);
      revisarControl();
      revisarEtapa();
      return true;
    },
    /** Para el panel de prueba: apaga todo lo de hoy. */
    reiniciarHoy() {
      for (const h of habitosDelDia(estado.habitos, estado.hoy)) {
        if (estado.marcas.get(claveDeMarca(h.id, estado.hoy))?.hecho) marcar(h.id, false, 'deshacer');
      }
    },
    /** Espera a que termine de guardarse lo pendiente (para los tests y antes de subir). */
    esperar: () => cola,
  };
}
