// Lo que muestra Progreso › Fuerza con Ascent vinculada (galería 69; spec/estudio/lista-del-vinculo.md, «Parte 1»): lo de
// hoy, tus últimas semanas y tus ejercicios. Las cuentas son de ultimasSemanas.ts; acá solo se juntan los datos de las dos
// apps. Sin un dato no se inventa nada: su línea no sale y, en su lugar, va un consejo.

import { reglasDeCuidados, type Estado } from '@/almacen/almacen';
import type { DeAscent } from '@/almacen/ascent';
import { SNACK_PREVIO, type Clase, type Linea } from '@/dominio/alrededorDelEntreno';
import { apagaLinea, type Reglas } from '@/dominio/cuidados';
import { puntosDelEjercicio } from '@/dominio/estancados';
import { sumarDias, type ClaveDia } from '@/dominio/fechas';
import { objetivoPermitido } from '@/dominio/metas';
import { CATALOGO, claveDelEjercicio, type Bloque } from '@/dominio/musculos';
import { SEMANAS_DE_LA_TENDENCIA, type PuntoDeFuerza } from '@/dominio/progresoCompartido';
import {
  cambioDePeso, cierreDe, coincidencias, estadoDelEjercicio, fuerzaEnConjunto, fuerzaPorSemana, pesoPorSemana, suenoPorSemana, ventana,
  type CambioDePeso, type Cierre, type Coincidencias, type EstadoDelEjercicio, type EstadoEnConjunto,
} from '@/dominio/ultimasSemanas';
import { t } from '@/textos';
import type { Hoy } from '../ascent/vista';
import type { Persona, Sueno } from '../persona';

export type ClaveDeCarril = 'peso' | 'fuerza' | 'sueno';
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
  /** Los que tienen datos, todos del mismo largo. */
  carriles: Carril[];
};
export type EjercicioDeFuerza = { e: Pick<Bloque, 'id' | 'ejercicio'>; estado: EstadoDelEjercicio; serie: SerieSemanal };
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

/**
 * Con un trastorno de la alimentación, el embarazo o la lactancia no se habla del peso ni de la cintura, y tampoco se
 * recomienda pesarse.
 */
export const callarElPeso = (c: Reglas | null) => !!c?.cuidados.length && (!c.pesoMeta || c.etapa !== null || c.apagar.includes('pesarse'));

type ConPuntos = { e: Pick<Bloque, 'id' | 'ejercicio'>; puntos: PuntoDeFuerza[] };

/** Los ejercicios que dicen cómo viene la fuerza: los multiarticulares con sesiones que cuentan o, sin ninguno, todos. */
export function ejerciciosConFuerza(h: Pick<Hoy, 'hoy' | 'sesiones'>): ConPuntos[] {
  const desde = sumarDias(h.hoy, -7 * SEMANAS_DE_LA_TENDENCIA);
  const sesiones = h.sesiones.filter((s) => s.fecha > desde && s.fecha <= h.hoy);
  const vistos = new Map<string, Pick<Bloque, 'id' | 'ejercicio'>>();
  for (const s of sesiones) for (const b of s.bloques) vistos.set(claveDelEjercicio(b), { id: b.id, ejercicio: b.ejercicio });
  const todos = [...vistos.values()].map((e) => ({ e, puntos: puntosDelEjercicio(sesiones, e, h.hoy) })).filter((x) => x.puntos.length > 0);
  const grandes = todos.filter((x) => x.e.id && CATALOGO[x.e.id]?.multiarticular && x.puntos.length >= SESIONES_POR_EJERCICIO);
  return grandes.length ? grandes : todos;
}

const DE_ANTES: readonly Clase[] = ['previa', 'previaLiviana', 'snackPrevio', 'ayunasLarga'];
const DE_DESPUES: readonly Clase[] = ['reponer', 'despuesPronto', 'despues', 'antesDeDormir'];
/** Una sesión de Ascent a menos de esto de la hora de la recomendación es esa misma. */
const MISMA_SESION = 90;

/**
 * Lo de hoy, con la recomendación que ya da Comida (lineasDeHoy): acá no se suma ninguna, así las dos pantallas dicen lo
 * mismo. Con el entrenamiento de hoy en Ascent, lo de antes ya pasó; sin él, no se afirma que entrenó. `ahora`, en
 * minutos: si ya pasó el rato para el snack, tampoco se dice.
 */
export function hoyDeFuerza(h: Pick<Hoy, 'sesion'>, lineas: Iterable<Linea>, ahora: number): HoyDeFuerza | null {
  const hecha = h.sesion?.como === 'hecha';
  const todas = [...lineas].filter((l) => l.clase !== 'snackPrevio' || ahora < l.hora - SNACK_PREVIO[0]);
  const linea = (hecha ? DE_DESPUES : DE_ANTES).flatMap((c) => todas.filter((l) => l.clase === c))[0];
  if (!linea) return null;
  const s = h.sesion;
  const nombrada = s && s.nombre !== t('ascent.gimnasio.nombre') && (hecha || Math.abs(s.inicio - linea.hora) <= MISMA_SESION);
  return { momento: hecha ? 'despues' : 'antes', hora: linea.hora, sesion: nombrada ? s.nombre : null, linea };
}

const conDatos = (serie: SerieSemanal) => serie.filter((x) => x !== null).length >= PUNTOS_DEL_CARRIL;

type Entradas = { e: Estado; d: DeAscent; sueno: Sueno; persona: Persona; lineas: Iterable<Linea> };

export function calcularFuerza(h: Hoy, { e, d, sueno, persona, lineas }: Entradas): VistaDeFuerza {
  const { hoy } = h;
  const reglas = reglasDeCuidados(e);
  const cuidados = reglas?.cuidados.length ? reglas : null;
  // Las reglas piden alguna pesada. Con cuidados marcados y sin ellas no se sabe qué callar: no va ningún consejo.
  const sinReglas = !reglas && !!e.cuidados?.marcados.length;
  // Sin pesadas propias, el peso es el del ejemplo: tampoco va.
  const sinPeso = persona.deEjemplo || callarElPeso(cuidados);
  const callar = sinPeso || !!e.perfil?.sinDeficit || !!cuidados?.manuales;

  const { semanas, conObjetivo } = ventana(hoy, e.inicioDelObjetivo ?? e.metas[0]?.desde);
  const ejercicios = ejerciciosConFuerza(h);
  const puntos = ejercicios.map((x) => x.puntos);
  const fuerza = fuerzaEnConjunto(puntos, { semanas, entrenado: h.entrenado });
  const peso: CambioDePeso = sinPeso ? { estado: 'noSeSabe', kg: null, porSemana: null } : cambioDePeso(persona.tendencia, persona.pesos, hoy, semanas);

  // Las que se fueron juntando con Ascent vinculada y las de Salud o de Moss, sin las que no son seguras.
  const noches = new Map<ClaveDia, number>(Object.entries(d.noches));
  if (!sueno.deEjemplo) for (const n of sueno.noches) if (n.confianza.duracion !== 'baja') noches.set(n.clave, n.dormido);

  const series: Carril[] = [
    { clave: 'peso', serie: sinPeso ? [] : pesoPorSemana(persona.tendencia, hoy, semanas) },
    { clave: 'fuerza', serie: fuerzaPorSemana(puntos, semanas) },
    { clave: 'sueno', serie: suenoPorSemana(noches, hoy, semanas) },
  ];
  // Las líneas empiezan todas en la misma semana: la primera en la que alguna tiene un dato.
  const llenos = series.filter((c) => conDatos(c.serie));
  const primera = Math.min(...llenos.map((c) => c.serie.findIndex((x) => x !== null)));
  const carriles = llenos.map((c) => ({ ...c, serie: c.serie.slice(primera) }));
  const hay = (clave: ClaveDeCarril) => carriles.some((c) => c.clave === clave);

  const conEstado = ejercicios
    .map((x) => ({ ...x, estado: estadoDelEjercicio(x.puntos, h.entrenado) }))
    .sort((a, b) => b.puntos.length - a.puntos.length)
    .filter((x) => x.estado !== 'noSeSabe')
    .slice(0, MAXIMO_DE_EJERCICIOS)
    .map((x) => ({ e: x.e, estado: x.estado, serie: fuerzaPorSemana([x.puntos], SEMANAS_DE_LA_TENDENCIA) }));

  const deHoy = hoyDeFuerza(h, lineas, h.minuto(h.ahora));
  return {
    hoy: deHoy,
    consejoDeHoy: !deHoy && !d.sesiones.length && e.verEntreno && !sinReglas && (cuidados ? !apagaLinea('ayunasLarga', cuidados) : !e.perfil?.sinDeficit),
    semanas: carriles.length ? {
      fuerza,
      peso,
      cierre: cierreDe({
        fuerza, peso, conObjetivo, callar,
        objetivo: e.perfil ? objetivoPermitido(e.perfil) : 'mantener',
        pesoKg: persona.pesoHoy,
        estado: persona.progreso.estado,
        ritmoDelPlan: persona.progreso.ritmoPlan,
      }),
      coincide: fuerza === 'baja'
        ? coincidencias({ hoy, tendencia: sinPeso ? new Map() : persona.tendencia, pesadas: sinPeso ? [] : persona.pesos, noches })
        : null,
      carriles,
    } : null,
    falta: !hay('fuerza') ? 'fuerza' : !hay('peso') && !sinReglas && !callarElPeso(cuidados) ? 'peso' : null,
    ejercicios: ejercicios.length ? conEstado : null,
  };
}
