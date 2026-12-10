// El sueño (spec/sueno.md): las muestras de Salud de cada noche, armadas sin inventar nada.
// - Una sola fuente por noche: la que elegiste o, si no, la que mejor distingue el sueño de la
//   vigilia (spec/aparatos.md, «El orden»). Nunca se suman dos: contaría doble. Lo que dos fuentes
//   registraron del mismo sueño se reconoce y se cuenta una vez.
// - La noche es del día en que te despertás, y el día cambia a las 18: una siesta de la tarde es de
//   ese día y lo que termina a la noche ya es del siguiente.
// - El «en cama» del teléfono nunca cuenta como sueño: el teléfono mide su uso, no el sueño.
// - Una noche sin datos queda sin datos: no es un cero, no se rellena y no entra en los promedios.
// Lo que se calcula sale de lo que el reloj mide bien (cuánto dormiste, cuándo te dormiste y te
// despertaste); las etapas se muestran como una estimación y no entran en la calidad.

import type { Pesada } from './control';
import { sumarDias, type ClaveDia } from './fechas';
import { ritmoConRango } from './progreso';

/** Lo que guarda Salud (HKCategoryValueSleepAnalysis): en cama, dormido sin etapa, despierto y las tres etapas. */
export type Etapa = 'enCama' | 'dormido' | 'despierto' | 'nucleo' | 'profundo' | 'rem';
/**
 * De dónde viene: el reloj, otro aparato que escribe en Salud con su app (un anillo, Garmin), el
 * teléfono (el iPhone o una app que mide con él) o Moss, que estima la noche sin reloj.
 */
export type TipoDeFuente = 'reloj' | 'otra' | 'telefono' | 'moss';
export type Fuente = { id: string; nombre: string; tipo: TipoDeFuente };
/**
 * Una muestra: instantes en milisegundos, la diferencia de la zona horaria de ese momento en
 * minutos (−180 en Uruguay) y si se anotó a mano.
 */
export type Muestra = { etapa: Etapa; desde: number; hasta: number; fuente: string; zona: number; aMano?: boolean };

export type Tramo = { etapa: Exclude<Etapa, 'enCama'>; desde: number; hasta: number };
export type Confianza = 'alta' | 'media' | 'baja';

/** Cómo dijiste que dormiste a la mañana: de 1 (muy mal) a 5 (muy bien). */
export type Cara = 1 | 2 | 3 | 4 | 5;
export const esCara = (x: unknown): x is Cara => x === 1 || x === 2 || x === 3 || x === 4 || x === 5;
/** De dónde sale la hora de una noche sin reloj: la estimó el iPhone, la confirmaste, la corregiste o la escribiste. */
export type OrigenDeNoche = 'estimada' | 'confirmada' | 'corregida' | 'manual';
/**
 * Lo que Moss sabe de una noche y Salud no: la cara de la mañana y, sin reloj, la hora del sueño
 * (en ISO). Salud ya está en cada iPhone de la cuenta; esto sincroniza, así cambiar de teléfono no
 * lo pierde (supabase/moss/0005_noches.sql).
 */
export type NochePropia = {
  /** El día en que te despertás, como las noches de Salud. */
  fecha: ClaveDia;
  cara?: Cara;
  /**
   * `estimada` es lo que estimó el teléfono, con `quieto`, la ventana tranquila de esa noche (la última
   * actividad y la primera): con eso una noche se puede volver a armar si cambia la regla o tu margen
   * (sinLasRestas, en src/dominio/sinReloj.ts). Y `margen`, la mitad del rango de cada borde, en minutos,
   * para calibrarlo: queda en el teléfono (la cuenta no lo guarda), y sin él el rango sale de la confianza.
   * `despertares`, cada vez que agarraste el teléfono en medio de la noche y lo volviste a dejar: de agarrarlo a
   * volver a dormirte (DESPERTAR, en sinReloj.ts). Se restan de lo dormido y suben a la cuenta (0023_noches_despertares.sql).
   * Con `madrugada`, se restó un cuarto de hora más (MADRUGADA, en sinReloj.ts).
   */
  hora?: {
    dormirse: string; despertar: string; origen: OrigenDeNoche; confianza: Confianza;
    estimada?: {
      dormirse: string; despertar: string; quieto?: { desde: string; hasta: string }; margen?: { dormirse: number; despertar: number };
      despertares?: { desde: string; hasta: string; madrugada?: true }[];
    };
  };
  actualizado: string;
  borrado?: true;
};

export type Noche = {
  /** El día en que te despertás: la noche del martes al miércoles es del miércoles. */
  clave: ClaveDia;
  fuente: Fuente;
  /** Si la fuente separa etapas (el reloj desde watchOS 9). */
  conEtapas: boolean;
  /**
   * Los momentos, en minutos desde las 18 del día anterior a `clave`: las 23:41 son 341 y las 7:13, 793.
   * Son horas de reloj, cada una en la zona de su momento: si en la noche cambió la hora, `despertar`
   * se corre y los tramos no (van por el tiempo que pasó).
   */
  dormirse: number;
  despertar: number;
  /** El tiempo en cama, solo si alguna fuente lo escribió de verdad (si no, null). */
  enCama: { desde: number; hasta: number; minutos: number; fuente: Fuente } | null;
  /** Minutos dormidos de la noche, sin las siestas. */
  dormido: number;
  /** Despierto entre que te dormiste y que te despertaste, y cuántas veces por 5 minutos o más. */
  despierto: number;
  despertares: number;
  /** Las etapas estimadas; lo dormido sin etapa va aparte. */
  etapas: { nucleo: number; profundo: number; rem: number; sinEtapa: number };
  /** Los minutos dormidos en siestas de ese día: cuentan para la deuda, no para el horario. */
  siestas: number;
  tramos: Tramo[];
  /** Los intervalos dormidos, en milisegundos: ahí se miran la frecuencia, la variabilidad y la respiración. */
  intervalos: [number, number][];
  confianza: { duracion: Confianza; horario: Confianza; despertares: Confianza; etapas: Confianza | null; enCama: Confianza | null };
  /** Si todo lo de esa fuente se anotó a mano en Salud. */
  aMano?: true;
  /**
   * Las noches de Moss, sin reloj: de dónde sale la hora, qué tan segura estaba la estimación y, si
   * es una estimación, el rango (en minutos desde las 18, como `dormirse` y `despertar`). `despertares`, los que vio
   * el teléfono adentro de la noche, en minutos: ya están en `despierto`. `madrugada`, si se restó el cuarto de hora más
   * de un despertar de madrugada (MADRUGADA, en sinReloj.ts).
   */
  moss?: { origen: OrigenDeNoche; confianza: Confianza; rango: { dormirse: [number, number]; despertar: [number, number] } | null; despertares?: { desde: number; hasta: number; madrugada?: true }[] };
};

const MIN = 60_000;
/**
 * Despierto hasta una hora en el medio sigue siendo la misma noche (lo pediste el 18/11/2026): de tu primer
 * dormirte a tu último despertar, con ese rato contado como despierto. Con más, lo que sigue es otra cosa: una
 * siesta, salvo que los dos tramos sean largos (EPISODIO_LARGO).
 */
export const HUECO_DE_LA_MISMA_NOCHE = 60;
/** El sueño partido: dos episodios de 3 horas o más del mismo día son una noche, aunque estés despierto más de una hora entre ellos. */
const EPISODIO_LARGO = 180;
/**
 * Lo que dura menos de 3 horas (EPISODIO_LARGO) y termina de las 12 a las 24 es una siesta, aunque sea lo único de ese
 * día en Salud: no es la noche. Dormir 2 horas y despertarte a las 6 sí lo es, y 3 horas o más de día también (quien
 * trabaja de noche).
 */
const MEDIODIA = 12 * 60;
/**
 * De las fuentes que registraron el mismo sueño, la de la noche tiene que tenerlo casi entero: con menos de dos
 * tercios de lo que registró la que más, vio solo un tramo (el anillo vio toda la noche y otra app, solo la última
 * parte). Es una convención.
 */
const CASI_ENTERA = 2 / 3;
/** El «en cama» que se mira para una noche: el que se le acerca a 2 horas o menos. */
const CERCA_DE_LA_NOCHE = 120;
/** Una siesta, desde 15 minutos dormidos. */
const SIESTA_MINIMA = 15;
/** Despierto menos de 5 minutos no es un despertar: es un cambio de etapa. */
const DESPERTAR_MINIMO = 5;
/** El día del sueño cambia a las 18 (lo que termina después ya es del día siguiente). */
const CAMBIO_DE_DIA = 18 * 60;
const DORMIDO: readonly Etapa[] = ['dormido', 'nucleo', 'profundo', 'rem'];
const ETAPAS: readonly Etapa[] = ['nucleo', 'profundo', 'rem'];

const claveDelSueno = (fin: number, zona: number): ClaveDia => new Date(fin + (zona + 24 * 60 - CAMBIO_DE_DIA) * MIN).toISOString().slice(0, 10);
/** Las 18 del día anterior a la clave, en milisegundos: el cero de los minutos de esa noche. */
export const ceroDe = (clave: ClaveDia, zona: number) => Date.parse(clave + 'T00:00:00.000Z') - (24 * 60 - CAMBIO_DE_DIA) * MIN - zona * MIN;

/** La unión de intervalos, ordenada y sin encimarse. */
function unir(intervalos: [number, number][]): [number, number][] {
  const r: [number, number][] = [];
  for (const [a, b] of intervalos.filter(([x, y]) => y > x).sort((x, y) => x[0] - y[0])) {
    const ultimo = r[r.length - 1];
    if (ultimo && a <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], b);
    else r.push([a, b]);
  }
  return r;
}
const largo = (intervalos: [number, number][]) => intervalos.reduce((s, [a, b]) => s + (b - a), 0) / MIN;
/** Lo de `a` que no toca `b`. */
function restar(a: [number, number][], b: [number, number][]): [number, number][] {
  let r = a;
  for (const [x, y] of b) {
    r = r.flatMap(([p, q]) => {
      const partes: [number, number][] = y <= p || x >= q ? [[p, q]] : [[p, Math.min(q, x)], [Math.max(p, y), q]];
      return partes.filter(([m, n]) => n > m);
    });
  }
  return r;
}

/**
 * Lo dormido de una fuente, sin repetir: entre dos revisiones se queda la última (las muestras ya
 * vienen así de Salud) y lo que tiene etapa, o está despierto, gana a lo «dormido» sin etapa que se
 * le encima: se corta, no se descarta.
 */
function dormidoDe(muestras: Muestra[]): Muestra[] {
  const conEtapa = unir(muestras.filter((m) => ETAPAS.includes(m.etapa) || m.etapa === 'despierto').map((m) => [m.desde, m.hasta]));
  return muestras.flatMap((m) => {
    if (!DORMIDO.includes(m.etapa)) return [];
    if (m.etapa !== 'dormido' || !conEtapa.length) return [m];
    const propio: [number, number] = [m.desde, m.hasta];
    return restar([propio], conEtapa).map(([desde, hasta]) => ({ ...m, desde, hasta }));
  });
}

type Episodio = { desde: number; hasta: number; dormido: number; muestras: Muestra[] };

/** Los episodios de una fuente: lo dormido separado por una hora o menos, con lo despierto de adentro. */
function episodios(muestras: Muestra[]): Episodio[] {
  const dormido = dormidoDe(muestras).sort((a, b) => a.desde - b.desde);
  const grupos: Muestra[][] = [];
  let fin = -Infinity;
  for (const m of dormido) {
    if (m.desde - fin > HUECO_DE_LA_MISMA_NOCHE * MIN) grupos.push([]);
    grupos[grupos.length - 1].push(m);
    fin = Math.max(fin, m.hasta);
  }
  return grupos.map((g) => {
    const desde = g[0].desde, hasta = Math.max(...g.map((m) => m.hasta));
    const despierto = muestras.filter((m) => m.etapa === 'despierto' && m.desde < hasta && m.hasta > desde);
    return { desde, hasta, dormido: largo(unir(g.map((m) => [m.desde, m.hasta]))), muestras: [...g, ...despierto] };
  });
}

/** Las marcas que escriben sueño en Salud (spec/aparatos.md). */
export type Marca =
  | 'appleWatch' | 'oura' | 'google' | 'whoop' | 'polar' | 'garmin' | 'withings' | 'ringconn' | 'ultrahuman' | 'amazfit' | 'xiaomi'
  | 'huawei' | 'coros' | 'suunto' | 'eightSleep' | 'anillo' | 'otra' | 'telefono' | 'moss';
/** Por la app que escribe en Salud (su identificador o su nombre): los aparatos escriben desde su app del iPhone. */
const MARCAS: [Marca, RegExp][] = [
  ['oura', /oura/i], ['google', /fitbit|google/i], ['whoop', /whoop/i], ['polar', /polar/i], ['garmin', /garmin/i],
  ['withings', /withings|health ?mate/i], ['ringconn', /ringconn/i], ['ultrahuman', /ultrahuman/i], ['amazfit', /amazfit|zepp|huami/i],
  ['xiaomi', /xiaomi|mi ?fit/i], ['huawei', /huawei/i], ['coros', /coros/i], ['suunto', /suunto/i], ['eightSleep', /eight ?sleep/i],
  // Los demás anillos: su app corre en el iPhone, pero mide un aparato, no el teléfono.
  ['anillo', /qring|colmi|evie|movano|circular|\brings?\b|darings?|moyoung|anillo/i],
];
/** La marca de un aparato o una app, por su identificador y su nombre; sin reconocerla, `otra` o `telefono`. */
export function marcaDe(f: Pick<Fuente, 'id' | 'nombre' | 'tipo'>): Marca {
  if (f.tipo === 'reloj') return 'appleWatch';
  if (f.tipo === 'moss') return 'moss';
  return MARCAS.find(([, r]) => r.test(`${f.id} ${f.nombre}`))?.[0] ?? (f.tipo === 'telefono' ? 'telefono' : 'otra');
}

/**
 * Qué tan bien distingue cada marca el sueño de la vigilia (la especificidad contra polisomnografía y
 * cuánto se equivoca en el total; spec/aparatos.md, «El orden»). El Apple Watch y Oura empatan: de
 * fábrica gana el reloj, que escribe sin abrir ninguna app. Las que no se validaron van juntas, y
 * después las apps del teléfono.
 */
export const NIVEL_DE_LA_MARCA: Record<Marca, number> = {
  appleWatch: 91, oura: 90, google: 80, whoop: 70, polar: 60, garmin: 50, withings: 50,
  ringconn: 40, ultrahuman: 40, amazfit: 40, xiaomi: 40, huawei: 40, coros: 40, suunto: 40, eightSleep: 40, anillo: 40, otra: 40,
  telefono: 30, moss: 10,
};

/**
 * El orden de las fuentes para una noche: la que elegiste, después por marca (con etapas antes que
 * sin etapas, si empatan). Lo anotado a mano en Salud va después de las apps del teléfono.
 */
function prioridad(fuente: Fuente, muestras: Muestra[], elegida?: string): number {
  if (fuente.id === elegida) return 100;
  if (muestras.every((m) => m.aMano)) return 20;
  return NIVEL_DE_LA_MARCA[marcaDe(fuente)] + (muestras.some((m) => ETAPAS.includes(m.etapa)) ? 0.5 : 0);
}

/**
 * Dos episodios de fuentes distintas son el mismo sueño si se encima al menos la mitad del más corto,
 * o si empiezan y terminan a 90 minutos o menos: contra la polisomnografía, los aparatos se
 * equivocan en más que eso en el total.
 */
const MISMO_SUENO = 90;
function mismoSueno(a: Episodio, b: Episodio): boolean {
  const encima = Math.min(a.hasta, b.hasta) - Math.max(a.desde, b.desde);
  if (encima >= 0.5 * Math.min(a.hasta - a.desde, b.hasta - b.desde)) return true;
  return Math.abs(a.desde - b.desde) <= MISMO_SUENO * MIN && Math.abs(a.hasta - b.hasta) <= MISMO_SUENO * MIN;
}

/** Los episodios de un día, de todas las fuentes, juntados por sueño. */
function porSueno(delDia: Map<string, Episodio[]>): { id: string; e: Episodio }[][] {
  const grupos: { id: string; e: Episodio }[][] = [];
  for (const [id, lista] of delDia) {
    for (const e of lista) {
      const juntos = grupos.filter((g) => g.some((x) => x.id !== id && mismoSueno(x.e, e)));
      const nuevo = [...juntos.flat(), { id, e }];
      for (const g of juntos) grupos.splice(grupos.indexOf(g), 1);
      grupos.push(nuevo);
    }
  }
  return grupos;
}

/** Las noches desde las muestras de todas las fuentes, una por día, de la más vieja a la más nueva. */
export function armarNoches(muestras: Muestra[], fuentes: Fuente[], elegida?: string): Noche[] {
  // Por día del sueño y por fuente, los episodios.
  const porDia = new Map<ClaveDia, Map<string, Episodio[]>>();
  for (const fuente of fuentes) {
    const propias = muestras.filter((m) => m.fuente === fuente.id);
    for (const e of episodios(propias)) {
      const clave = claveDelSueno(e.hasta, e.muestras[0].zona);
      const delDia = porDia.get(clave) ?? new Map<string, Episodio[]>();
      delDia.set(fuente.id, [...(delDia.get(fuente.id) ?? []), e]);
      porDia.set(clave, delDia);
    }
  }
  const enCamaTodas = muestras.filter((m) => m.etapa === 'enCama');
  const noches: Noche[] = [];
  for (const [clave, delDia] of porDia) {
    const nivel = (id: string) => prioridad(fuentes.find((f) => f.id === id)!, delDia.get(id)!.flatMap((e) => e.muestras), elegida);
    const elegir = (g: { id: string; e: Episodio }[]) => [...g].sort((a, b) => nivel(b.id) - nivel(a.id) || b.e.dormido - a.e.dormido)[0];
    // El sueño más largo del día que puede ser una noche es la noche; de las fuentes que lo registraron se usa una sola.
    const suenos = porSueno(delDia);
    // Lo que registró cada fuente de un sueño, con todos sus tramos: la noche partida del reloj suma sus dos partes.
    const deLaFuente = (g: { id: string; e: Episodio }[], id: string) => g.reduce((s, x) => s + (x.id === id ? x.e.dormido : 0), 0);
    const masDormido = (g: { id: string; e: Episodio }[]) => Math.max(...g.map((x) => deLaFuente(g, x.id)));
    const despertarDe = (g: { e: Episodio }[]) => {
      const { hasta, muestras: [{ zona }] } = g.reduce((a, b) => (b.e.hasta > a.e.hasta ? b : a)).e;
      return (((hasta / MIN + zona) % 1440) + 1440) % 1440;
    };
    const puedeSerLaNoche = (g: { id: string; e: Episodio }[]) => masDormido(g) >= EPISODIO_LARGO || despertarDe(g) < MEDIODIA;
    const elDeLaNoche = suenos.filter(puedeSerLaNoche).sort((a, b) => masDormido(b) - masDormido(a))[0];
    // Solo siestas (el anillo cargó de noche): ese día Salud no tiene noche, y queda la de Moss.
    if (!elDeLaNoche) continue;
    const { id, e: principal } = elegir(elDeLaNoche.filter((x) => deLaFuente(elDeLaNoche, x.id) >= CASI_ENTERA * masDormido(elDeLaNoche)));
    const fuente = fuentes.find((f) => f.id === id)!;
    const lista = delDia.get(id)!;
    const deLaNoche = lista.filter((e) => e === principal || (principal.dormido >= EPISODIO_LARGO && e.dormido >= EPISODIO_LARGO));
    let desde = Math.min(...deLaNoche.map((e) => e.desde)), hasta = Math.max(...deLaNoche.map((e) => e.hasta));
    // Un tramo que otra fuente registró pegado a la noche, sin encimarse (ahí la fuente de la noche no tiene nada),
    // también es la noche: así no queda como siesta y no cuenta doble.
    const deOtras = [...delDia].flatMap(([otra, es]) => (otra === id ? [] : es));
    const pegado = () => deOtras.find((e) => !deLaNoche.includes(e)
      && ((e.desde >= hasta && e.desde - hasta <= HUECO_DE_LA_MISMA_NOCHE * MIN) || (e.hasta <= desde && desde - e.hasta <= HUECO_DE_LA_MISMA_NOCHE * MIN)));
    for (let otro = pegado(); otro; otro = pegado()) {
      deLaNoche.push(otro);
      desde = Math.min(desde, otro.desde);
      hasta = Math.max(hasta, otro.hasta);
    }
    // Las siestas, de cualquier fuente, cada una una vez: las que no son parte de la noche ni se le enciman.
    const siestas = suenos
      .filter((g) => !g.some((x) => deLaNoche.includes(x.e)) && g.every((x) => x.e.hasta <= desde || x.e.desde >= hasta))
      .map((g) => elegir(g).e.dormido)
      .filter((d) => d >= SIESTA_MINIMA)
      .reduce((s, d) => s + d, 0);
    noches.push(resumir(clave, fuente, deLaNoche, siestas, enCamaTodas, fuentes));
  }
  return noches.sort((a, b) => (a.clave < b.clave ? -1 : 1));
}

/**
 * Qué tan confiable es cada cosa según la marca: la duración y el horario, bien en las que distinguen
 * mejor la vigilia; los despertares, a medias en las tres mejores. Lo anotado a mano, como un diario.
 */
function confianzaDe(fuente: Fuente, aMano: boolean): { duracion: Confianza; despertares: Confianza } {
  if (aMano) return { duracion: 'media', despertares: 'baja' };
  const nivel = NIVEL_DE_LA_MARCA[marcaDe(fuente)];
  return { duracion: nivel >= 60 ? 'alta' : nivel >= 40 ? 'media' : 'baja', despertares: nivel >= 80 ? 'media' : 'baja' };
}

function resumir(clave: ClaveDia, fuente: Fuente, deLaNoche: Episodio[], siestas: number, enCamaTodas: Muestra[], fuentes: Fuente[]): Noche {
  const muestras = deLaNoche.flatMap((e) => e.muestras);
  const zona = muestras[0].zona;
  const cero = ceroDe(clave, zona);
  const aMin = (ms: number) => (ms - cero) / MIN;
  const dormidas = muestras.filter((m) => DORMIDO.includes(m.etapa));
  const intervalos = unir(dormidas.map((m) => [m.desde, m.hasta]));
  const inicio = intervalos[0][0], fin = intervalos[intervalos.length - 1][1];
  // La hora de despertarse, en la zona de la última muestra: la noche del cambio de hora no queda una hora corrida.
  const cambio = dormidas.reduce((a, b) => (b.hasta > a.hasta ? b : a)).zona - zona;
  const aReloj = (ms: number) => aMin(ms) + cambio;
  const dormido = largo(intervalos);
  const huecos: number[] = [];
  for (let i = 1; i < intervalos.length; i++) huecos.push((intervalos[i][0] - intervalos[i - 1][1]) / MIN);
  const etapa = (e: Etapa) => largo(unir(dormidas.filter((m) => m.etapa === e).map((m) => [m.desde, m.hasta])));
  const etapas = { nucleo: etapa('nucleo'), profundo: etapa('profundo'), rem: etapa('rem'), sinEtapa: etapa('dormido') };
  const conEtapas = etapas.nucleo + etapas.profundo + etapas.rem > 0;
  // En cama: solo si alguna fuente lo escribió, cerca de este sueño; primero la misma fuente.
  const cerca = enCamaTodas.filter((m) => m.hasta > inicio - CERCA_DE_LA_NOCHE * MIN && m.desde < fin + CERCA_DE_LA_NOCHE * MIN);
  const deLaMisma = cerca.filter((m) => m.fuente === fuente.id);
  const usadas = deLaMisma.length ? deLaMisma : cerca;
  const camaI = unir(usadas.map((m) => [m.desde, m.hasta]));
  const fuenteCama = usadas.length ? fuentes.find((f) => f.id === usadas[0].fuente) ?? null : null;
  const enCama = camaI.length && fuenteCama
    ? { desde: aMin(Math.min(camaI[0][0], inicio)), hasta: aReloj(Math.max(camaI[camaI.length - 1][1], fin)), minutos: largo(camaI), fuente: fuenteCama }
    : null;
  // El hipnograma: lo despierto de adentro y cada etapa (o lo dormido sin etapa), en orden.
  const tramos: Tramo[] = [
    ...dormidas.map((m) => ({ etapa: m.etapa as Tramo['etapa'], desde: aMin(m.desde), hasta: aMin(m.hasta) })),
    ...unir(huecos.length ? intervalos.slice(1).map((x, i): [number, number] => [intervalos[i][1], x[0]]) : []).map(([a, b]) => ({ etapa: 'despierto' as const, desde: aMin(a), hasta: aMin(b) })),
  ].sort((a, b) => a.desde - b.desde);
  const aMano = muestras.every((m) => m.aMano);
  const { duracion, despertares } = confianzaDe(fuente, aMano);
  return {
    clave, fuente, conEtapas,
    dormirse: aMin(inicio), despertar: aReloj(fin), enCama,
    dormido, despierto: Math.max(0, (fin - inicio) / MIN - dormido), despertares: huecos.filter((h) => h >= DESPERTAR_MINIMO).length,
    etapas, siestas, tramos, intervalos,
    confianza: {
      duracion,
      horario: duracion,
      despertares,
      etapas: conEtapas ? 'baja' : null,
      enCama: enCama ? (enCama.fuente.tipo === 'telefono' ? 'baja' : 'media') : null,
    },
    ...(aMano ? { aMano: true as const } : {}),
  };
}

/**
 * Qué tan precisa es una noche (spec/aparatos.md, «Los niveles de precisión»): 0 sin datos; 1
 * estimada con el teléfono o anotada a mano; 2 medida sin etapas (o por una app del teléfono); 3 con
 * etapas; 4 con etapas y lo que el aparato mide de noche. El 5, las conexiones directas, es para
 * después de la v1.
 */
export function nivelDeLaNoche(n: Noche | null, conLoDeLaNoche = false): 0 | 1 | 2 | 3 | 4 {
  if (!n) return 0;
  if (n.moss || n.aMano) return 1;
  if (!n.conEtapas || n.fuente.tipo === 'telefono') return 2;
  return conLoDeLaNoche ? 4 : 3;
}

/**
 * Los días que solo tienen «en cama» (el teléfono, sin el reloj): no es sueño medido y no entra en
 * nada, pero se muestra aparte, con confianza baja, en vez de dejar el día vacío.
 */
export function soloEnCama(muestras: Muestra[], fuentes: Fuente[], noches: Noche[]): Map<ClaveDia, { minutos: number; fuente: Fuente }> {
  const conNoche = new Set(noches.map((n) => n.clave));
  const porDia = new Map<ClaveDia, { intervalos: [number, number][]; fuente: Fuente }>();
  for (const x of muestras) {
    const fuente = fuentes.find((f) => f.id === x.fuente);
    const clave = claveDelSueno(x.hasta, x.zona);
    if (x.etapa !== 'enCama' || !fuente || conNoche.has(clave)) continue;
    const dia = porDia.get(clave) ?? { intervalos: [], fuente };
    dia.intervalos.push([x.desde, x.hasta]);
    porDia.set(clave, dia);
  }
  return new Map([...porDia].map(([clave, d]) => [clave, { minutos: largo(unir(d.intervalos)), fuente: d.fuente }]));
}

// ------------------------------------------------------------ las últimas dos semanas

/** Las noches de los últimos `dias` hasta `hasta` (incluida), con null donde no hay datos. */
export function ultimasNoches(noches: Noche[], hasta: ClaveDia, dias: number): (Noche | null)[] {
  const porClave = new Map(noches.map((n) => [n.clave, n]));
  const fin = Date.parse(hasta + 'T00:00:00.000Z');
  return Array.from({ length: dias }, (_, i) => porClave.get(new Date(fin - (dias - 1 - i) * 24 * 60 * MIN).toISOString().slice(0, 10)) ?? null);
}

/**
 * Lo que se puede necesitar dormir a cada edad, en minutos, y lo de fábrica: de 18 a 64, de 7 a 9 h y 8 de
 * fábrica (AASM y SRS 2015: 7 o más; NSF 2015: 7 a 9); desde los 65, de 7 a 9 y 7 y media (NSF: 7 a 8); antes
 * de los 18, de 8 a 10 y 9 (AASM 2016: de 13 a 18 años, 8 a 10 h; NSF 2015: 8 a 10).
 */
export function rangoDeNecesidad(edad: number): { desde: number; hasta: number; fabrica: number } {
  if (edad < 18) return { desde: 8 * 60, hasta: 10 * 60, fabrica: 9 * 60 };
  return { desde: 7 * 60, hasta: 9 * 60, fabrica: edad >= 65 ? 7.5 * 60 : 8 * 60 };
}

/** Lo que necesitás dormir: lo que elegiste («Necesito dormir»), dentro de lo de tu edad; sin elegir, lo de fábrica. */
export function necesidad(edad: number, elegida?: number | null): number {
  const r = rangoDeNecesidad(edad);
  return elegida ? Math.min(r.hasta, Math.max(r.desde, elegida)) : r.fabrica;
}

/** Lo que se puede elegir en «Necesito dormir», de media hora en media hora: todo lo de todas las edades. */
export const NECESIDADES = [420, 450, 480, 510, 540, 570, 600] as const;
/** Lo que se puede elegir a esta edad. */
export const necesidadesPara = (edad: number): number[] => {
  const r = rangoDeNecesidad(edad);
  return NECESIDADES.filter((m) => m >= r.desde && m <= r.hasta);
};

/** Lo mínimo para cada cosa: el horario desde 5 noches previas, la deuda con 5 de 14, la regularidad con 8 de 14. */
export const MINIMOS = { horarioDeLaCalidad: 5, deuda: 5, regularidad: 8, loTuyo: 7, finDeSemana: 2, semana: 4 };

/** Lo despierto que el reloj ve de menos: de 10 a 21 minutos (Robbins 2024; Schyvens 2025). */
const LO_QUE_EL_RELOJ_NO_VE = 15;
/** El rango del 80 % es ±1,28 veces la duda (σ), si el error fuera normal. */
export const Z_DEL_80 = 1.28;

const medidas = (noches: (Noche | null)[]) => noches.filter((n): n is Noche => !!n && n.confianza.horario !== 'baja');
const mediana = (xs: number[]) => {
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
};
const mediaYDesvio = (xs: number[]): [number, number] => {
  const media = xs.reduce((s, x) => s + x, 0) / xs.length;
  return [media, Math.sqrt(xs.reduce((s, x) => s + (x - media) ** 2, 0) / xs.length)];
};
const limitar = (x: number) => Math.min(1, Math.max(0, x));

export type Regularidad = 'muyRegular' | 'regular' | 'irregular' | 'muyIrregular';
export type Horario = {
  /** El promedio de la hora de dormirte y de despertarte (en minutos desde las 18) y cuánto se corre cada una. */
  dormirse: number;
  despertar: number;
  desvioDormirse: number;
  desvioDespertar: number;
  noches: number;
  regularidad: Regularidad;
  /**
   * La mitad o más de las noches son de Moss, sin reloj: la regularidad es aproximada (el error de cada noche
   * estimada agranda el ±), y el texto lo dice.
   */
  aprox: boolean;
  /** Cuánto más tarde queda la mitad del sueño las noches de viernes y sábado (null si no hay noches para comparar). */
  finDeSemana: number | null;
};

/** El error de la hora de una noche estimada sin reloj en un borde (σ, de su rango del 80 %); las demás, cero. */
function ruidoDe(n: Noche, borde: 'dormirse' | 'despertar'): number {
  const r = n.moss?.origen === 'estimada' ? n.moss.rango : null;
  return r ? (r[borde][1] - r[borde][0]) / 2 / Z_DEL_80 : 0;
}

/**
 * El horario de las últimas dos semanas: a qué hora te dormís y te despertás, y cuánto se corre (el
 * desvío estándar). Hasta 30 minutos es muy regular; hasta una hora, regular; hasta hora y media,
 * irregular. Con menos de 8 noches medidas, null. Si la mitad o más son de Moss, es aproximada: el error de
 * cada noche estimada suma al desvío (desvío² ≈ el de verdad² + error², Fischer 2021), así que se resta, y no
 * dice irregular salvo que pase de hora y media aun así.
 */
export function horario(noches: (Noche | null)[]): Horario | null {
  const lista = medidas(noches);
  if (lista.length < MINIMOS.regularidad) return null;
  const [dormirse, desvioDormirse] = mediaYDesvio(lista.map((n) => n.dormirse));
  const [despertar, desvioDespertar] = mediaYDesvio(lista.map((n) => n.despertar));
  const peor = Math.max(desvioDormirse, desvioDespertar);
  const aprox = 2 * lista.filter((n) => n.moss).length >= lista.length;
  const sinRuido = (desvio: number, borde: 'dormirse' | 'despertar') =>
    Math.sqrt(Math.max(0, desvio ** 2 - lista.reduce((s, n) => s + ruidoDe(n, borde) ** 2, 0) / lista.length));
  const peorSinRuido = Math.max(sinRuido(desvioDormirse, 'dormirse'), sinRuido(desvioDespertar, 'despertar'));
  const regularidad: Regularidad = peor <= 30 ? 'muyRegular'
    : aprox ? (peorSinRuido > 90 ? 'muyIrregular' : 'regular')
      : peor <= 60 ? 'regular' : peor <= 90 ? 'irregular' : 'muyIrregular';
  // El fin de semana: las noches que terminan sábado y domingo contra las que terminan de lunes a viernes.
  const dia = (n: Noche) => new Date(n.clave + 'T00:00:00.000Z').getUTCDay();
  const mitad = (n: Noche) => (n.dormirse + n.despertar) / 2;
  const fin = lista.filter((n) => dia(n) === 6 || dia(n) === 0);
  const semana = lista.filter((n) => dia(n) >= 1 && dia(n) <= 5);
  const promedio = (xs: Noche[]) => xs.reduce((s, n) => s + mitad(n), 0) / xs.length;
  return {
    dormirse, despertar, desvioDormirse, desvioDespertar, noches: lista.length, regularidad, aprox,
    finDeSemana: fin.length >= MINIMOS.finDeSemana && semana.length >= MINIMOS.semana ? promedio(fin) - promedio(semana) : null,
  };
}

export type Deuda = {
  /** La deuda de las dos semanas, en minutos. */
  minutos: number;
  /** Lo que faltó por noche, con los mismos pesos (lo que sobró resta); y lo que dormiste por noche, con las siestas. */
  porNoche: number;
  duermes: number;
  noches: number;
  de: number;
};
/**
 * Lo que una noche puede pagar, en minutos (spec/estudio/deuda-y-melatonina.md, 1.5 y «Relectura del 2/12/2026»): lo que
 * sobra paga hasta una hora. Es una regla prudente de Moss, no un dato medido (así lo dice «Cómo se calcula»): lo medido
 * es que recuperarse lleva varias noches (Banks 2010; Kitamura 2016). Lo que falta suma entero: el tope de 3 horas (2 si
 * la estimó el teléfono) se sacó el 28/11/2026, cuando pediste que cuente todo.
 */
export const TOPES_DE_UNA_NOCHE = { sobra: 60 } as const;
/**
 * En cuántas noches una noche pierde casi dos tercios de su peso: 7, la constante con que sube y baja la deuda
 * en el modelo validado que la publica (7,00 días, con error estándar 1,67; Ramakrishnan 2016, Sleep 39(1):249–262).
 */
const NOCHES_DEL_PESO = 7;
/** Los estudios de «Cómo se calcula» de la deuda (releídos el 2/12/2026): la clave de sus textos (sueno.deudaComo.estudios) y su enlace. */
export const ESTUDIOS_DE_LA_DEUDA = [
  { clave: 'vanDongen', url: 'https://doi.org/10.1093/sleep/26.2.117' },
  { clave: 'ramakrishnan', url: 'https://doi.org/10.5665/sleep.5358' },
  { clave: 'banks', url: 'https://doi.org/10.1093/sleep/33.8.1013' },
  { clave: 'kitamura', url: 'https://doi.org/10.1038/srep35812' },
] as const;
/** Cuánto pesa la noche `i` de `n`, de la más vieja a anoche: anoche 1, y cada noche de antes, e^(−1/7) de la siguiente. */
const pesoDeLaNoche = (i: number, n: number) => Math.exp(-(n - 1 - i) / NOCHES_DEL_PESO);

/**
 * Si la noche entra en la deuda: la de Moss siempre, también la poco segura (lo pediste el 28/11/2026: si no, justo las
 * noches cortas quedaban afuera), y la de un aparato con confianza media o alta.
 */
export const cuentaParaLaDeuda = (n: Noche | null): n is Noche => !!n && (!!n.moss || n.confianza.duracion !== 'baja');

/** Lo que le faltó a una noche para tu necesidad (negativo si sobró, con su tope): lo que entra en la deuda. */
export function faltaDeLaNoche(noche: Noche, necesidadMin: number): number {
  return Math.max(-TOPES_DE_UNA_NOCHE.sobra, necesidadMin - noche.dormido - noche.siestas);
}

/**
 * La deuda de las últimas dos semanas (rehecha el 17/11/2026; spec/sueno.md, «Las cuentas»): lo que faltó para
 * tu necesidad cada noche, con sus topes (faltaDeLaNoche), y las noches pesando e^(−i/7): anoche 1, la anterior
 * 0,87… hasta 0,16 hace 13 noches. Suman 6,5, y son los pesos que publica Rise en su calculadora. Las siestas
 * cuentan. Una noche sin datos no cuenta como si hubieras dormido lo que necesitas: es el promedio con pesos de
 * las noches medidas, llevado a la suma de los pesos de las 14. Nunca menos de 0. Hacen falta 5 noches de 14.
 */
export function deudaDeSueno(noches: (Noche | null)[], necesidadMin: number): Deuda | null {
  const n = noches.length;
  const peso = (i: number) => pesoDeLaNoche(i, n);
  const total = noches.reduce((s, _, i) => s + peso(i), 0);
  let falta = 0;
  let dormido = 0;
  let pesos = 0;
  let contadas = 0;
  noches.forEach((noche, i) => {
    if (!cuentaParaLaDeuda(noche)) return;
    falta += peso(i) * faltaDeLaNoche(noche, necesidadMin);
    dormido += peso(i) * (noche.dormido + noche.siestas);
    pesos += peso(i);
    contadas++;
  });
  if (contadas < MINIMOS.deuda) return null;
  return { minutos: Math.max(0, (falta / pesos) * total), porNoche: falta / pesos, duermes: dormido / pesos, noches: contadas, de: n };
}

/** Una noche en la cuenta de la deuda, para mirarla noche por noche. */
export type NocheDeLaDeuda = {
  noche: Noche | null;
  /** Lo que dormiste, con las siestas; sin datos, null. */
  dormido: number | null;
  /** Lo que faltó para lo que necesitas (negativo si sobró), sin topes; sin datos, null. */
  falta: number | null;
  /** Lo que entra en la deuda, con los topes de una noche (faltaDeLaNoche); null si la noche no cuenta. */
  entra: number | null;
  /** Cuánto pesa esa noche, de 0 a 1: anoche, 1. */
  peso: number;
};

/**
 * La cuenta de la deuda noche por noche (lo pediste el 17/11/2026, para compararla con otra app): las mismas
 * noches, los mismos topes y los mismos pesos que deudaDeSueno, de la más vieja a anoche. El promedio con pesos
 * de `entra` (las noches que cuentan), por la suma de todos los pesos, es la deuda.
 */
export function nochesDeLaDeuda(noches: (Noche | null)[], necesidadMin: number): NocheDeLaDeuda[] {
  return noches.map((noche, i) => {
    const dormido = noche ? noche.dormido + noche.siestas : null;
    return {
      noche,
      dormido,
      falta: dormido === null ? null : necesidadMin - dormido,
      entra: cuentaParaLaDeuda(noche) ? faltaDeLaNoche(noche, necesidadMin) : null,
      peso: pesoDeLaNoche(i, noches.length),
    };
  });
}

/**
 * La deuda como se dice, a la media hora: el número es aproximado (media hora de diferencia en lo que
 * necesitas lo cambia en más de 3 horas). Menos de 15 minutos es 0: sin deuda.
 */
export const redondearDeuda = (minutos: number) => Math.max(0, Math.round(minutos / 30) * 30);

/**
 * La deuda en una palabra, al lado del número (lo decidiste el 17/11/2026): sin deuda en 0; baja con menos de
 * 5 horas; media de 5 a 10; alta desde 10. Son los tramos de Rise, que busca menos de 5 h: no hay un corte
 * clínico de deuda alta, así que es una convención.
 */
export type JuicioDeLaDeuda = 'sinDeuda' | 'baja' | 'media' | 'alta';
export const TRAMOS_DE_LA_DEUDA = { media: 5 * 60, alta: 10 * 60 } as const;
export function juicioDeLaDeuda(d: Pick<Deuda, 'minutos'>): JuicioDeLaDeuda {
  const minutos = redondearDeuda(d.minutos);
  if (minutos === 0) return 'sinDeuda';
  return minutos < TRAMOS_DE_LA_DEUDA.media ? 'baja' : minutos < TRAMOS_DE_LA_DEUDA.alta ? 'media' : 'alta';
}

/**
 * Lo que hace falta para proponer otra necesidad: las noches medidas de las últimas 4 semanas (14 como mínimo),
 * su percentil 75 y media hora o más de diferencia con la de ahora.
 */
export const PARA_PROPONER_LA_NECESIDAD = { dias: 28, noches: 14, percentil: 0.75, diferencia: 30 } as const;

/**
 * Una necesidad para proponerte, en minutos, desde tu historial (17/11/2026), o null si no hay con qué o es la
 * que ya tienes: el percentil 75 de lo que dormiste las noches medidas de las últimas 4 semanas, a la media
 * hora, si cae dentro de lo de tu edad. Fuera de eso no propone nada: a quien duerme 5 h 30 no se le dice que
 * necesita 7. Es una convención, no un método validado: no hay ninguno para medir en casa cuánto necesita
 * dormir alguien. El promedio se queda corto si hay deuda (casi todos duermen menos de lo que necesitan) y las
 * noches libres exageran (el rebote); el percentil 75 queda entre los dos
 * (spec/estudio/deuda-y-melatonina.md, 2.3). Moss la propone y nunca la cambia sola.
 */
export function necesidadPropuesta(noches: readonly Noche[], hoy: ClaveDia, edad: number, actual: number): number | null {
  const p = PARA_PROPONER_LA_NECESIDAD;
  const dormidas = ultimasNoches([...noches], hoy, p.dias).filter(cuentaParaLaDeuda).map((n) => n.dormido + n.siestas).sort((a, b) => a - b);
  if (dormidas.length < p.noches) return null;
  const lugar = p.percentil * (dormidas.length - 1);
  const abajo = Math.floor(lugar);
  const percentil = dormidas[abajo] + (dormidas[Math.min(abajo + 1, dormidas.length - 1)] - dormidas[abajo]) * (lugar - abajo);
  const propuesta = Math.round(percentil / 30) * 30;
  const r = rangoDeNecesidad(edad);
  return propuesta >= r.desde && propuesta <= r.hasta && Math.abs(propuesta - actual) >= p.diferencia ? propuesta : null;
}

/**
 * Poco sueño por semanas (lo pediste el 22/10/2026): con al menos 10 noches medidas de las últimas
 * 14 y un promedio de menos de 6 horas (con las siestas), Moss sugiere hablarlo con un médico. Antes de
 * los 18, menos de 7 (una convención: a esa edad se recomiendan de 8 a 10). Es una sugerencia, no un
 * diagnóstico: Moss estima, no diagnostica.
 */
export const POCO_SUENO = { noches: 10, minutos: 6 * 60, antesDeLos18: 7 * 60 };
export function pocoSuenoSostenido(noches: (Noche | null)[], edad?: number): boolean {
  const medidas = noches.filter((n): n is Noche => !!n && n.confianza.duracion !== 'baja');
  if (medidas.length < POCO_SUENO.noches) return false;
  const umbral = edad !== undefined && edad < 18 ? POCO_SUENO.antesDeLos18 : POCO_SUENO.minutos;
  return medidas.reduce((s, n) => s + n.dormido + n.siestas, 0) / medidas.length < umbral;
}

/**
 * Bajando de peso y durmiendo poco (punto 9 de spec/estudio/lista-del-vinculo.md, 10/12/2026): dormir más puede ayudarte
 * a cuidar tu músculo. Con margen: en 14 días y 10 personas, con menos tiempo en la cama perdieron menos grasa y más masa
 * magra (Nedeltcheva 2010); otro ensayo no vio más pérdida magra (Wang 2018). Solo con 5 de las últimas 7 noches de menos
 * de 6 h (con las siestas, como la deuda), medidas o confirmadas, y el peso bajando en las últimas 4 semanas: todo el rango de su ritmo por debajo de cero
 * (ritmoConRango, con al menos 3 semanas con pesadas). Con un trastorno de la alimentación no va: lo decide quien lo muestra.
 */
export const PARA_EL_MUSCULO = { noches: 7, cortas: 5, minutos: 6 * 60, semanas: 4 };
export function dormirParaElMusculo(noches: readonly Noche[], pesadas: readonly Pesada[], hoy: ClaveDia): boolean {
  const desde = sumarDias(hoy, -PARA_EL_MUSCULO.noches);
  const cortas = noches.filter((n) => n.clave > desde && n.clave <= hoy && n.confianza.duracion !== 'baja' && n.dormido + n.siestas < PARA_EL_MUSCULO.minutos);
  if (cortas.length < PARA_EL_MUSCULO.cortas) return false;
  const ritmo = ritmoConRango(pesadas, hoy, PARA_EL_MUSCULO.semanas);
  return ritmo !== null && ritmo.hasta < 0;
}

/**
 * Las últimas 14 noches de un reloj o un anillo, sin las anotadas a mano ni las de confianza baja, aunque sean de hace
 * semanas: de esas sale lo que sueles estar despierto en la noche (despiertoDeLaNoche). Son también las que se guardan
 * para los avisos (nochesParaGuardar, en src/salud/convertir.ts).
 */
export const lasDelAparato = (noches: readonly Noche[]): Noche[] => noches
  .filter((n) => !n.moss && !n.aMano && (n.fuente.tipo === 'reloj' || n.fuente.tipo === 'otra') && n.confianza.duracion !== 'baja')
  .sort((a, b) => (a.clave < b.clave ? -1 : 1))
  .slice(-14);

/**
 * Lo que sueles estar despierto adentro de la noche, en minutos: con al menos 7 noches de un reloj o un anillo
 * (de las últimas 14 que hay), su mediana más lo que el reloj no ve. Sin eso, nada (desde el 17/11/2026): solo
 * con el teléfono no se mide, y restarle media hora fija a todos sumaba más de 3 horas de deuda. Lo usan la
 * noche sin reloj (nocheDeMoss, en sinReloj.ts) y la hora de acostarte (horaDeDormir, en avisos.ts).
 */
export function despiertoDeLaNoche(noches: readonly Noche[]): number {
  const conAparato = lasDelAparato(noches);
  // Un aparato que nunca escribe un rato despierto no dice que no lo hubo: no lo ve.
  if (conAparato.length < MINIMOS.loTuyo || conAparato.every((n) => n.despierto === 0)) return 0;
  return Math.round(mediana(conAparato.map((n) => n.despierto))) + LO_QUE_EL_RELOJ_NO_VE;
}

// ------------------------------------------------------------ la calidad

export type Calidad = {
  puntos: number;
  /**
   * Cada parte con lo que suma; `horario` es null mientras no hay 5 noches para comparar, y
   * `continuidad`, en las noches sin reloj: el teléfono no sabe cuánto estuviste despierto.
   */
  partes: { duracion: number; horario: number | null; continuidad: number | null };
  /** Sin el horario o sin la continuidad, el total se reescala a 100 y es parcial. */
  parcial: boolean;
  palabra: 'excelente' | 'buena' | 'regular' | 'baja';
};
export const MAXIMOS = { duracion: 50, horario: 30, continuidad: 20 };

/**
 * La calidad de una noche, de 0 a 100, en tres partes que se pueden explicar:
 * - la duración contra tu necesidad (50): nada con 4 horas, todo al llegar;
 * - el horario (30): cuánto se corrieron tu hora de dormirte y de despertarte de las de siempre (la
 *   mediana de las noches anteriores): todo hasta media hora, nada desde hora y media;
 * - la continuidad (20): los minutos despierto (todo hasta 20, nada desde 60) y los despertares
 *   (todo con uno, nada con cuatro).
 * Las etapas, el tiempo en cama y el corazón no entran: el reloj los mide con menos acierto.
 */
export function calidadDeNoche(noche: Noche, necesidadMin: number, anteriores: (Noche | null)[]): Calidad | null {
  if (noche.confianza.duracion === 'baja') return null;
  const duracion = MAXIMOS.duracion * limitar((noche.dormido - 240) / Math.max(1, necesidadMin - 240));
  const previas = medidas(anteriores).filter((n) => n.clave < noche.clave);
  let horarioP: number | null = null;
  if (previas.length >= MINIMOS.horarioDeLaCalidad) {
    const d = (Math.abs(noche.dormirse - mediana(previas.map((n) => n.dormirse))) + Math.abs(noche.despertar - mediana(previas.map((n) => n.despertar)))) / 2;
    horarioP = MAXIMOS.horario * limitar((90 - d) / 60);
  }
  const continuidad = noche.moss ? null : 10 * limitar((60 - noche.despierto) / 40) + 10 * limitar((4 - noche.despertares) / 3);
  const suma = duracion + (horarioP ?? 0) + (continuidad ?? 0);
  const maximo = MAXIMOS.duracion + (horarioP === null ? 0 : MAXIMOS.horario) + (continuidad === null ? 0 : MAXIMOS.continuidad);
  const puntos = Math.round((suma / maximo) * 100);
  return {
    puntos,
    partes: { duracion: Math.round(duracion), horario: horarioP === null ? null : Math.round(horarioP), continuidad: continuidad === null ? null : Math.round(continuidad) },
    parcial: horarioP === null || continuidad === null,
    palabra: puntos >= 85 ? 'excelente' : puntos >= 70 ? 'buena' : puntos >= 50 ? 'regular' : 'baja',
  };
}

/**
 * Una noche que parece cortada (la batería, el reloj que se sacó): menos de la mitad de lo que
 * solés dormir y despertarte más de dos horas antes que siempre. Se pregunta; no se descarta sola.
 */
export function pareceIncompleta(noche: Noche, anteriores: (Noche | null)[]): boolean {
  const previas = medidas(anteriores).filter((n) => n.clave < noche.clave);
  if (previas.length < MINIMOS.horarioDeLaCalidad) return false;
  return noche.dormido < 0.5 * mediana(previas.map((n) => n.dormido)) && noche.despertar < mediana(previas.map((n) => n.despertar)) - 120;
}

// ------------------------------------------------------------ lo que mide el reloj de noche

/** Un valor del reloj (frecuencia cardíaca, variabilidad, respiración) en un instante, en milisegundos. */
export type Medida = { en: number; valor: number };
export type Vital = { valor: number; lecturas: number; comparado: 'usual' | 'mas' | 'menos' | null; usual: number | null };
export type TipoDeVital = 'frecuencia' | 'variabilidad' | 'respiracion';

/**
 * Cuántas lecturas hacen falta: una cada media hora de frecuencia, dos de respiración y una de
 * variabilidad, que el Apple Watch mide cada ~4 horas (spec/aparatos.md): se muestra cuántas son.
 */
const LECTURAS: Record<TipoDeVital, (horas: number) => number> = { frecuencia: (h) => Math.max(1, Math.floor(h * 2)), variabilidad: () => 1, respiracion: () => 2 };
/** Desde cuánto de diferencia con lo tuyo se dice «más» o «menos»: en lpm, en %, en respiraciones. */
const DIFERENCIA: Record<TipoDeVital, (usual: number) => number> = { frecuencia: () => 3, variabilidad: (u) => u * 0.15, respiracion: () => 1 };

/**
 * Un valor de la noche: el promedio de lo medido mientras dormías, de la misma fuente, contra lo
 * tuyo (la mediana de tus noches anteriores, con al menos 7). Sin lecturas suficientes, null.
 */
export function vitalDeNoche(tipo: TipoDeVital, lecturas: Medida[], noche: Pick<Noche, 'intervalos'>, anteriores: number[]): Vital | null {
  const dentro = lecturas.filter((m) => noche.intervalos.some(([a, b]) => m.en >= a && m.en <= b)).map((m) => m.valor);
  const horas = largo(noche.intervalos) / 60;
  if (dentro.length < LECTURAS[tipo](horas)) return null;
  const valor = dentro.reduce((s, x) => s + x, 0) / dentro.length;
  if (anteriores.length < MINIMOS.loTuyo) return { valor, lecturas: dentro.length, comparado: null, usual: null };
  const usual = mediana(anteriores.slice(-28));
  const umbral = DIFERENCIA[tipo](usual);
  return { valor, lecturas: dentro.length, usual, comparado: valor > usual + umbral ? 'mas' : valor < usual - umbral ? 'menos' : 'usual' };
}
