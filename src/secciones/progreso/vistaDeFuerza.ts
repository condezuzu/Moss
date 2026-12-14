// Lo que muestra Progreso › Fuerza con Ascent vinculada (galería 69; spec/estudio/lista-del-vinculo.md, «Parte 1»): lo de
// hoy, tus últimas semanas (desde el 2/12/2026, con los kilos que mueves en vez de la fuerza estimada) y tus ejercicios; y la cintura, en Cuerpo. Las cuentas son de ultimasSemanas.ts; acá solo se juntan los datos de las dos
// apps. Sin un dato no se inventa nada: su línea no sale y, en su lugar, va un consejo.

import { reglasDeCuidados, type Estado } from '@/almacen/almacen';
import type { DeAscent } from '@/almacen/ascent';
import type { Clase, Linea } from '@/dominio/alrededorDelEntreno';
import { apagaLinea } from '@/dominio/cuidados';
import { puntosDelEjercicio } from '@/dominio/estancados';
import { diasEntre, sumarDias, type ClaveDia } from '@/dominio/fechas';
import { edadDe, MAYORIA_DE_EDAD, objetivoPermitido } from '@/dominio/metas';
import { CARGA_DE_FABRICA, claveDelEjercicio, esMultiarticular, type Bloque } from '@/dominio/musculos';
import { viabilidad } from '@/dominio/progreso';
import { SEMANAS_DE_LA_TENDENCIA, SEMANAS_DEL_FRENO, seEstaFrenando, tendenciaDeFuerza, type PuntoDeFuerza } from '@/dominio/progresoCompartido';
import {
  cambioDePeso, cambioDePesoEntre, cierreDe, cinturaReciente, coincidencias, estadoDelEjercicio, fuerzaEnConjunto, fuerzaPorSemana, kilosPorSemana, pesoPorSemana,
  resumenDeKilos, suenoPorSemana, ventana, type CambioDePeso, type Cierre, type Coincidencias, type EstadoDelEjercicio, type EstadoEnConjunto, type ResumenDeKilos,
} from '@/dominio/ultimasSemanas';
import { t } from '@/textos';
import { porQueNoCuenta, type Hoy } from '../ascent/vista';
import type { Persona, Sueno } from '../persona';

export type ClaveDeCarril = 'peso' | 'kilos' | 'sueno';
/** Un valor por semana, de la más vieja a esta; null en las que no hay. */
export type SerieSemanal = (number | null)[];
export type Carril = { clave: ClaveDeCarril; serie: SerieSemanal };

export type HoyDeFuerza = { momento: 'antes' | 'despues'; hora: number; sesion: string | null; linea: Linea };
export type SemanasDeFuerza = {
  fuerza: EstadoEnConjunto;
  peso: CambioDePeso;
  cierre: Cierre | null;
  /** Solo con la fuerza bajando. */
  coincide: Coincidencias | null;
  /** Los kilos por semana de las últimas 4 y cuánto cambiaron (lo pediste el 2/12: la fuerza estimada no se entendía). */
  kilos: ResumenDeKilos;
  /** Los que tienen datos, todos del mismo largo. */
  carriles: Carril[];
};
/** `serie`: null si los kilos no son todo lo que se levanta. */
/**
 * `ritmo`: cuánto sube por mes, en %, con el rango del 80 % de la tendencia (null si no se sabe). `frena`: el ritmo de las
 * últimas 6 semanas queda entero debajo del de las 12 de antes (seEstaFrenando).
 */
export type EjercicioDeFuerza = { e: Pick<Bloque, 'id' | 'ejercicio'>; estado: EstadoDelEjercicio; serie: SerieSemanal | null; ritmo: [number, number] | null; frena: boolean };
export type VistaDeFuerza = {
  hoy: HoyDeFuerza | null;
  /** Sin nada que mostrar hoy y sin entrenamientos: un consejo, si los cuidados lo permiten. */
  consejoDeHoy: boolean;
  /** null sin ningún dato. */
  semanas: SemanasDeFuerza | null;
  /** De lo que falta, lo que más sirve anotar. */
  falta: 'fuerza' | 'peso' | null;
  /** Los que ya dicen algo; vacío, todavía ninguno; null, sin sesiones que cuenten. */
  ejercicios: EjercicioDeFuerza[] | null;
};

const MAXIMO_DE_EJERCICIOS = 3;
/** Con menos puntos que estos, una línea no dice nada. */
const PUNTOS_DEL_CARRIL = 3;
/** Las mismas sesiones que hacen falta para que un ejercicio cuente en la fuerza en conjunto. */
const SESIONES_POR_EJERCICIO = 3;
/** Las pesadas de más atrás no cambian nada (13 semanas, y las 6 anteriores a cada pesada), y con años de ellas tardaba. */
const DIAS_DE_PESADAS = 180;

/**
 * Con un trastorno de la alimentación, el embarazo o la lactancia no se habla del peso ni de la cintura, y tampoco se
 * recomienda pesarse. Las reglas piden alguna pesada de Moss: con cuidados marcados y sin ellas, no se sabe qué callar.
 */
export function callarElPeso(e: Estado): boolean {
  if (!e.cuidados?.marcados.length) return false;
  const c = reglasDeCuidados(e);
  return !c || (c.cuidados.length > 0 && (!c.pesoMeta || c.etapa !== null || c.apagar.includes('pesarse')));
}

/**
 * Además, con «sin déficit» (en otro teléfono, un trastorno de la alimentación llega solo así), las metas de un
 * profesional o antes de los 18, no se dice si el peso va bien ni se lo relaciona con la fuerza, tampoco en un ejemplo.
 */
export function sinJuzgarElPeso(e: Estado): boolean {
  if (e.perfil?.sinDeficit || callarElPeso(e) || (e.perfil && edadDe(e.perfil, e.hoy) < MAYORIA_DE_EDAD)) return true;
  return !!e.cuidados?.marcados.length && !!reglasDeCuidados(e)?.manuales;
}

const SIN_PESO: CambioDePeso = { estado: 'noSeSabe', kg: null, porSemana: null };

const inicioDelObjetivo = (e: Estado) => e.inicioDelObjetivo ?? e.metas[0]?.desde;

/**
 * `conElCuerpo`: se levanta el propio peso y los kilos son solo el lastre. Pasar de 10 a 5 kg con más repeticiones
 * parecería perder la mitad de la fuerza, aunque haya subido.
 */
type ConPuntos = { e: Pick<Bloque, 'id' | 'ejercicio'>; puntos: PuntoDeFuerza[]; conElCuerpo: boolean };

const seLevantaElCuerpo = (b: Bloque) => {
  const carga = b.carga ?? (b.id ? CARGA_DE_FABRICA[b.id] : undefined);
  return carga === 'lastre' || carga === 'corporal';
};

const enLasSemanas = (h: Pick<Hoy, 'hoy' | 'sesiones'>) => {
  const desde = sumarDias(h.hoy, -7 * SEMANAS_DE_LA_TENDENCIA);
  return h.sesiones.filter((s) => s.fecha > desde && s.fecha <= h.hoy);
};

/** Los ejercicios con algún 1RM estimado en las últimas 12 semanas. */
export function ejerciciosConFuerza(h: Pick<Hoy, 'hoy' | 'sesiones'>): ConPuntos[] {
  const sesiones = enLasSemanas(h);
  const vistos = new Map<string, Omit<ConPuntos, 'puntos'>>();
  for (const b of sesiones.flatMap((s) => s.bloques)) {
    const clave = claveDelEjercicio(b);
    vistos.set(clave, { e: { id: b.id, ejercicio: b.ejercicio }, conElCuerpo: seLevantaElCuerpo(b) || !!vistos.get(clave)?.conElCuerpo });
  }
  return [...vistos.values()].map((x) => ({ ...x, puntos: puntosDelEjercicio(sesiones, x.e, h.hoy) })).filter((x) => x.puntos.length > 0);
}

/** Los que mejor dicen cómo viene la fuerza: los multiarticulares con sesiones que cuentan o, sin ninguno, todos. */
export function losQueMasDicen(todos: ConPuntos[]): ConPuntos[] {
  const grandes = todos.filter((x) => esMultiarticular(x.e.id) && x.puntos.length >= SESIONES_POR_EJERCICIO);
  return grandes.length ? grandes : todos;
}

const DE_ANTES: readonly Clase[] = ['comerAntes'];
const DE_DESPUES: readonly Clase[] = ['reponer', 'despuesPronto', 'despues', 'antesDeDormir'];
/** Una sesión de Ascent a menos de esto de la hora de la recomendación es esa misma. */
const MISMA_SESION = 90;
/** Comer antes se dice hasta media hora antes de empezar: después ya no da el rato. */
const PARA_COMER_ANTES = 30;
/** Como en Comida: lo de después sale desde un rato antes de terminar. */
const ANTES_DE_TERMINAR = 15;

/**
 * Lo de hoy, con la recomendación que ya da Comida (lineasDeHoy): acá no se suma ninguna, así las dos pantallas dicen lo
 * mismo. Con el entrenamiento de hoy en Ascent, lo de antes ya pasó; sin él, no se afirma que entrenó, y mientras
 * entrena no se dice nada: la sesión que todavía corre también llega, sin los minutos. Con dos por delante, la primera.
 * `ahora`, en minutos: si ya pasó el rato para el snack, tampoco se dice.
 */
export function hoyDeFuerza(h: Pick<Hoy, 'sesion'>, lineas: Iterable<Linea>, ahora: number): HoyDeFuerza | null {
  const s = h.sesion;
  const hecha = s?.como === 'hecha';
  if (hecha && ahora < s.inicio + s.minutos - ANTES_DE_TERMINAR) return null;
  const clases = hecha ? DE_DESPUES : DE_ANTES;
  const [linea] = [...lineas]
    .filter((l) => clases.includes(l.clase) && (l.clase !== 'comerAntes' || ahora < l.hora - PARA_COMER_ANTES))
    .sort((a, b) => (hecha ? 0 : a.hora - b.hora) || clases.indexOf(a.clase) - clases.indexOf(b.clase));
  if (!linea) return null;
  const nombrada = s && s.nombre !== t('ascent.gimnasio.nombre') && (hecha || Math.abs(s.inicio - linea.hora) <= MISMA_SESION);
  return { momento: hecha ? 'despues' : 'antes', hora: linea.hora, sesion: nombrada ? s.nombre : null, linea };
}

const conDatos = (serie: SerieSemanal) => serie.filter((x) => x !== null).length >= PUNTOS_DEL_CARRIL;

type Entradas = { e: Estado; d: DeAscent; sueno: Sueno; persona: Persona; lineas: Iterable<Linea> };

export function calcularFuerza(h: Hoy, { e, d, sueno, persona, lineas }: Entradas): VistaDeFuerza {
  const { hoy } = h;
  const reglas = reglasDeCuidados(e);
  const cuidados = reglas?.cuidados.length ? reglas : null;
  // Los cuidados no se sincronizan: en otro teléfono llegan solo como «sin déficit». Y sin reglas no se sabe qué callar.
  const sinConsejos = cuidados ? false : !!e.cuidados?.marcados.length || !!e.perfil?.sinDeficit;
  // Sin pesadas propias, el peso es el del ejemplo: tampoco va.
  const sinPeso = persona.deEjemplo || callarElPeso(e);
  const callar = sinPeso || sinJuzgarElPeso(e);
  const pesadas = persona.pesos.filter((p) => p.fecha >= sumarDias(hoy, -DIAS_DE_PESADAS));

  const { semanas, conObjetivo } = ventana(hoy, inicioDelObjetivo(e));
  const todos = ejerciciosConFuerza(h);
  const ejercicios = losQueMasDicen(todos);
  const puntos = losQueMasDicen(todos.filter((x) => !x.conElCuerpo)).map((x) => x.puntos);
  const fuerza = fuerzaEnConjunto(puntos, { semanas, entrenado: h.entrenado });
  // La línea del peso puede verse igual, sola: lo que se calla es unirlo con la fuerza.
  const peso = callar ? SIN_PESO : cambioDePeso(persona.tendencia, pesadas, hoy, semanas);

  // Las que se fueron juntando con Ascent vinculada y las de Salud o de Moss, sin las que no son seguras.
  const noches = new Map<ClaveDia, number>(Object.entries(d.noches));
  if (!sueno.deEjemplo) for (const n of sueno.noches) if (n.confianza.duracion !== 'baja') noches.set(n.clave, n.dormido);

  const series: Carril[] = [
    { clave: 'peso', serie: sinPeso ? [] : pesoPorSemana(persona.tendencia, pesadas, hoy, semanas) },
    { clave: 'kilos', serie: kilosPorSemana(d.sesiones, hoy, semanas) },
    { clave: 'sueno', serie: suenoPorSemana(noches, hoy, semanas) },
  ];
  // Las líneas empiezan todas en la misma semana: la primera en la que alguna tiene un dato.
  const llenos = series.filter((c) => conDatos(c.serie));
  const primera = Math.min(...llenos.map((c) => c.serie.findIndex((x) => x !== null)));
  const carriles = llenos.map((c) => ({ ...c, serie: c.serie.slice(primera) }));
  const hay = (clave: ClaveDeCarril) => carriles.some((c) => c.clave === clave);

  // El freno mira 18 semanas: las 6 últimas contra las 12 de antes.
  const paraElFreno = h.sesiones.filter((s) => s.fecha > sumarDias(hoy, -7 * (SEMANAS_DE_LA_TENDENCIA + SEMANAS_DEL_FRENO)) && s.fecha <= hoy);
  const conEstado = ejercicios
    .map((x) => ({ ...x, estado: estadoDelEjercicio(x.puntos, h.entrenado, !x.conElCuerpo) }))
    .sort((a, b) => b.puntos.length - a.puntos.length)
    .filter((x) => x.estado !== 'noSeSabe')
    .slice(0, MAXIMO_DE_EJERCICIOS)
    .map((x) => ({
      e: x.e, estado: x.estado, serie: x.conElCuerpo ? null : fuerzaPorSemana([x.puntos], SEMANAS_DE_LA_TENDENCIA),
      // Con el peso del cuerpo, los kilos del lastre no son todo lo que se levanta: su % por mes engañaría.
      ritmo: x.conElCuerpo ? null : tendenciaDeFuerza(x.puntos, { hoy: 0, entrenado: h.entrenado }).rango,
      frena: !x.conElCuerpo && seEstaFrenando(puntosDelEjercicio(paraElFreno, x.e, hoy), 0),
    }));

  // Recién vinculada, los datos de Ascent todavía no llegaron: no se sabe qué falta. Y «anota las repeticiones» va solo si
  // es eso: con series de más de 10, por ejemplo, la fuerza tampoco se estima.
  const llego = d.llego !== null;
  const hechas = enLasSemanas(h).flatMap((s) => s.bloques.flatMap((b) => b.series));
  const faltanReps = llego && !todos.length && (!hechas.length || porQueNoCuenta(hechas) === 'sinReps');

  const deHoy = hoyDeFuerza(h, lineas, h.minuto(h.ahora));
  return {
    hoy: deHoy,
    consejoDeHoy: !deHoy && llego && !d.sesiones.length && e.verEntreno && !sinConsejos && (!cuidados || !apagaLinea('comerAntes', cuidados)),
    semanas: carriles.length ? {
      fuerza,
      peso,
      cierre: cierreDe({
        fuerza, peso, conObjetivo, callar,
        objetivo: e.perfil ? objetivoPermitido(e.perfil) : 'mantener',
        pesoKg: persona.pesoHoy,
        estado: persona.progreso.estado,
        ritmoDelPlan: persona.progreso.ritmoPlan,
        ritmo: persona.progreso.ritmo,
        rango: persona.progreso.rango,
      }),
      coincide: fuerza === 'baja'
        ? coincidencias({ hoy, tendencia: callar ? new Map() : persona.tendencia, pesadas: callar ? [] : pesadas, noches })
        : null,
      carriles,
      kilos: resumenDeKilos(carriles.find((c) => c.clave === 'kilos')?.serie ?? []),
    } : null,
    falta: faltanReps ? 'fuerza' : llego && !hay('peso') && !sinConsejos && !callarElPeso(e) ? 'peso' : null,
    ejercicios: ejercicios.length ? conEstado : null,
  };
}

// ------------------------------------------------------------ la cintura, en Cuerpo

export type FraseDeLaCintura = 'mismoPeso' | 'menos' | 'mas' | 'igual';
export type CierreDeLaCintura = 'menosGrasa' | 'vaConSubir' | 'parteDeSubir';
export type VistaDeLaCintura = {
  frase: FraseDeLaCintura | null;
  cierre: CierreDeLaCintura | null;
  /** Cuánto cambió, sin signo, y la última medida, en centímetros. */
  cambio: number;
  ultima: number;
  desde: ClaveDia;
  hasta: ClaveDia;
  /** Un lugar por día, así la línea respeta las fechas; null en los días sin medida. */
  serie: SerieSemanal;
};

/**
 * La cintura de las últimas 8 semanas. El peso se compara entre la primera medida y la última, y no hasta hoy: si no,
 * «mismo peso» hablaría de otros días. El cierre calla lo mismo que el de Fuerza. null sin dos medidas o si se calla.
 */
export function vistaDeLaCintura(e: Estado, persona: Pick<Persona, 'medidas' | 'tendencia' | 'pesos' | 'pesoHoy' | 'perfil'>): VistaDeLaCintura | null {
  if (callarElPeso(e)) return null;
  const c = cinturaReciente(persona.medidas, e.hoy);
  if (!c) return null;
  const [desde, hasta] = [c.puntos[0].fecha, c.puntos[c.puntos.length - 1].fecha];
  const pesadas = persona.pesos.filter((p) => p.fecha >= sumarDias(e.hoy, -DIAS_DE_PESADAS));
  const peso = cambioDePesoEntre(persona.tendencia, pesadas, desde, hasta);
  const porFecha = new Map(c.puntos.map((p) => [p.fecha, p.cm]));
  const frase = c.estado === 'noSeSabe' ? null : c.estado === 'menos' && peso.estado === 'igual' ? 'mismoPeso' : c.estado;

  let cierre: CierreDeLaCintura | null = null;
  if (!sinJuzgarElPeso(e)) {
    const subiendo = objetivoPermitido(persona.perfil) === 'subir' && peso.estado === 'sube' && ventana(e.hoy, inicioDelObjetivo(e)).conObjetivo;
    const ritmo = peso.porSemana !== null && persona.pesoHoy ? (peso.porSemana / persona.pesoHoy) * 100 : null;
    if (c.estado === 'menos' && (peso.estado === 'baja' || peso.estado === 'igual')) cierre = 'menosGrasa';
    else if (c.estado === 'mas' && subiendo) cierre = 'parteDeSubir';
    // A un ritmo que Fuerza recomendaría bajar, acá no se dice que va bien.
    else if (c.estado === 'igual' && subiendo && ritmo !== null && viabilidad('subir', ritmo, persona.pesoHoy!) === 'viable') cierre = 'vaConSubir';
  }
  return {
    frase, cierre, cambio: Math.abs(c.cambio), ultima: c.puntos[c.puntos.length - 1].cm, desde, hasta,
    serie: Array.from({ length: diasEntre(desde, hasta) + 1 }, (_, i) => porFecha.get(sumarDias(desde, i)) ?? null),
  };
}
