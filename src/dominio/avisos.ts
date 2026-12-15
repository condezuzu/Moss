// Los avisos (lo pediste el 23/10/2026): la hora de dormir como Rise, los de cada hábito y los de
// las comidas, con un máximo por día. El 26/10 sumaste el horario de comidas (avisa a la hora de comer,
// para comer ordenado) y pesarse a la mañana. El 2/11 los quisiste simples: cada uno dice una sola
// cosa, y nada de lo que ya pasó. Pocos y útiles: Moss nunca insiste. Acá van códigos; el texto, sin
// culpa, sale de textoDelAviso con las palabras de src/textos.
// - El plan de cada día sale de lo que elegiste y de las horas de siempre, no de lo que ya hiciste:
//   no cambia en el día, así que al reprogramar (cada vez que se abre Moss o se anota algo) lo que
//   ya sonó no vuelve a sonar y el máximo no se pasa. Lo hecho y lo anotado solo sacan avisos.
// - Nada se junta: entre dos avisos hay al menos 20 minutos. Si dos caen más cerca, el que importa
//   menos espera (como mucho 45 minutos: más tarde ya no viene al caso, y no suena).
// - No avisa lo que ya pasó: un hábito hecho, una comida anotada o una posterior (con la cena anotada,
//   la merienda ya fue), entrenar si la sesión de hoy ya empezó o ya entrenaste con Ascent.
// - El máximo cuenta las veces que suena. Si sobran, quedan primero el de dormir (el que más depende
//   de la hora), después los de hábitos (se eligen uno por uno) y al final los de comidas (un respaldo:
//   casi siempre ya se anotó); entre iguales, el más temprano. Lo que falta (loQueFalta.ts) va aparte,
//   con su propio tope.
// - Las horas son de reloj, en minutos desde la medianoche del día, sin instantes ni zonas: un
//   cambio de hora no corre nada. La noche es del día en que empieza: un aviso a las 0:15 de esa
//   noche es 1455. Cada día se agrupa aparte.
// - Lo que conviene hacer (el 3/11, como Rise: comer antes de entrenar, el café, la última comida
//   grande, las luces...) lo arma loQueConviene.ts y entra acá, en el mismo máximo, con su prioridad.
// - El día que sigue tu despertar (el 16/11: «pesarte» sonó antes de que te despertaras): con
//   Sueno.despertarReal, nada de la mañana suena hasta saber a qué hora te despertaste ese día (salvo la deuda, que
//   desde el 27/11 queda programada para un rato después de tu hora de siempre), y la noche se arma con esa hora. Lo
//   nuevo de la mañana y de la noche lo arma sigueElDespertar.ts y entra como lo que conviene.
// - Las noches que no se pueden leer (27/11/2026: las de un reloj o un anillo están solo en Salud, que con el iPhone
//   bloqueado no deja leer): el teléfono guarda lo mínimo de ellas y arma todo igual (D45). Solo la primera vez, antes de
//   haberlas guardado, va Sueno.sinLeer: no se arma nada de lo que sale de ellas (deLasNoches), ni con las horas de
//   fábrica, y el teléfono deja lo que ya tenía programado con ellas.
// - Una sola cuenta de la noche, la de horasDeSueno, para Sueño, los avisos, los widgets y Ascent. Desde el 10/12/2026
//   (el error A de spec/estudio/lista-del-vinculo.md) la hora de acostarte sale de tu despertar o de tu horario, y no
//   de tu periodo de melatonina: el periodo sale del punto medio de tus noches, así que siguiéndolo la hora se
//   adelantaba sola cada noche (de las 0:20 a las 19:15 en seis semanas). El periodo solo se informa.
// - Sugieren, no mandan (lo pediste el 18/11/2026, en lugar del título que decía qué hacer): el dato primero (tu
//   periodo de melatonina, cuánto falta, tu deuda) y, si hace falta, una sugerencia suave con su porqué.

import { CON_HORA, horasCorridas, PRIMERA_HORA, ULTIMA_HORA, type Comida } from './comidas';
import { claveDeMarca, type Marca } from './dias';
import { diaDeLaSemana, diasEntre, minutosEnElDia, sumarDias, type ClaveDia, type DiaSemana } from './fechas';
import { tocaElDia, type Fuente, type Habito } from './habitos';
import type { Conviene } from './loQueConviene';
import type { FaltaConHora, Falta } from './loQueFalta';
import type { PeriodoDeMelatonina } from './melatonina';
import type { DelDespertar } from './sigueElDespertar';
import { DESPUES_MIN, DIAS } from './recordatorios';

/** Lo que pasa en el día y puede llamar al aviso de un hábito: anotar una comida o entrenar con Ascent. */
export type Evento = Exclude<Comida, 'snack'> | 'entrenamiento';

/** De qué sale la hora del aviso de un hábito, en minutos. */
export type Cuando =
  | { tipo: 'hora'; minutos: number }
  | { tipo: 'despertar'; despues: number }
  | { tipo: 'dormir'; antes: number }
  | { tipo: 'evento'; evento: Evento; despues: number };

export type AvisoDeHabito = {
  habito: string;
  cuando: Cuando;
  /** Los días de la semana en que avisa; vacío, todos los del hábito. Un día que el hábito no toca nunca avisa. */
  dias: DiaSemana[];
  /** Lo escribe el usuario, hasta 120 letras; sin él, la interfaz usa el nombre del hábito. */
  mensaje?: string;
};

/** Lo que se eligió: todo opcional y apagado de fábrica. */
export type Avisos = {
  /** El de la hora de dormir, y cuántos minutos antes (30 de fábrica). */
  dormir?: { encendido: boolean; antes?: number };
  habitos?: AvisoDeHabito[];
  /** Las comidas que avisan si a su hora de siempre no se anotaron (recordatorios.ts). */
  comidas?: Comida[];
  /**
   * El horario de comidas, para comer ordenado: cada comida elegida avisa a tu hora de comer (horaDeComida: una sola
   * lista, horasDeComer en recordatorios.ts), si todavía no se anotó. Vacío, apagado.
   */
  horario?: Comida[];
  /** Pesarse a la mañana, al rato de despertarse: el día del control o, con `todos`, cada día. */
  pesarse?: { encendido: boolean; todos?: boolean };
  /** Cuántas veces puede sonar por día, como mucho (6 de fábrica). */
  maximoPorDia?: number;
  /** Lo que falta (loQueFalta.ts): apagado de fábrica, como lo demás de «Más avisos». */
  falta?: { encendido: boolean };
  /** Lo que conviene hacer (loQueConviene.ts), cada uno con su interruptor y apagado de fábrica. */
  antesDeEntrenar?: { encendido: boolean };
  despuesDeEntrenar?: { encendido: boolean };
  cafe?: { encendido: boolean };
  ultimaComida?: { encendido: boolean };
  entrenarTarde?: { encendido: boolean };
  luces?: { encendido: boolean };
  /** Solo con Ascent vinculada. */
  recuperacion?: { encendido: boolean };
  /** Según el deporte (segunElDeporte.ts): la víspera del partido y dos días antes de una carrera larga. */
  partido?: { encendido: boolean };
  carrera?: { encendido: boolean };
  /**
   * El día que sigue tu despertar (sigueElDespertar.ts): la deuda al despertarte y lo de la noche. Los nombres son
   * los de lo guardado: `melatonina` es tu periodo de melatonina; `revoluciones`, bajar el ritmo; y `descarga`,
   * anotar lo que tienes en la cabeza, con «Lo que hay que hacer hoy» a la mañana siguiente (un solo interruptor).
   */
  deuda?: { encendido: boolean };
  melatonina?: { encendido: boolean };
  revoluciones?: { encendido: boolean };
  descarga?: { encendido: boolean };
  gafas?: { encendido: boolean };
};

/** Lo del sueño que usan los avisos. */
export type Sueno = {
  /**
   * Lo de siempre de la noche que termina ese día, en minutos desde las 18 del anterior: habitualDe
   * (sinReloj.ts), que mira solo las noches de antes y así no cambia en el día.
   */
  habitual: (noche: ClaveDia) => { dormirse: number; despertar: number } | null;
  /**
   * A qué hora te dormiste la noche que terminó ese día, en minutos desde las 18 del anterior, si se sabe: con lo de
   * siempre, el tope de lo que la noche se adelanta (horasDeSueno), así se corre de a poco cada noche.
   */
  anoche?: (noche: ClaveDia) => number | null;
  /** La alarma de la mañana de cada día de la semana, si se sabe, en minutos desde la medianoche: gana a lo de siempre. */
  alarmas?: Alarmas;
  /** Tu horario, si lo elegiste en Sueño: gana a lo de siempre, y la alarma gana a su despertar. */
  horario?: HorarioDeSueno | null;
  /** Lo que hace falta dormir (necesidad, en sueno.ts). */
  necesidad: number;
  /** La deuda de las dos semanas (deudaDeSueno), en minutos; null mientras no hay. */
  deuda: number | null;
  /**
   * Tu margen para dormirte desde que te acuestas, en minutos (margenParaDormirte, en sinReloj.ts: 15 de
   * fábrica o el que elegiste en Sueño › Afinar). La hora de acostarte es la de dormirte menos esto.
   */
  latencia?: number;
  /**
   * Lo que se suele estar despierto adentro de la noche, en minutos (despiertoDeLaNoche, en sueno.ts): para
   * dormir lo que hace falta, de dormirse a despertarse tiene que pasar eso más. Sin saberlo, nada.
   */
  despierto?: number;
  /**
   * El día que sigue tu despertar: a qué hora te despertaste de verdad ese día, en minutos desde la medianoche, o
   * null mientras no se sabe (lo primero que llegue: el final de la noche en Salud, el despertador, el atajo o
   * abrir Moss de mañana). Con esto, lo de la mañana espera al despertar y la noche se arma con él.
   */
  despertarReal?: (dia: ClaveDia) => number | null;
  /**
   * Cuándo lo supo Moss, en la misma cuenta: el teléfono se entera un rato después (abres Moss, llega la noche de Salud
   * o corre la tarea de segundo plano), y lo de la mañana no puede sonar antes de saberlo. Sin esto, al despertar.
   */
  despertarSabido?: (dia: ClaveDia) => number | null;
  /** Si del despertar de ese día solo se sabe que abriste Moss (soloAlAbrir, en sigueElDespertar.ts): no corre las comidas. */
  soloAlAbrir?: (dia: ClaveDia) => boolean;
  /**
   * Tu periodo de melatonina de la noche que empieza ese día (periodoDeMelatonina, en melatonina.ts: en minutos
   * desde las 18 de ese día), o null si no alcanzan las noches. Solo se informa: no mueve la hora de acostarte.
   */
  periodo?: (dia: ClaveDia) => PeriodoDeMelatonina | null;
  /**
   * Hay noches, pero ahora no se pueden leer y todavía no hay guardadas (las de Salud, con el iPhone bloqueado, la primera
   * vez con la versión del 27/11/2026): lo que sale de ellas no se arma, ni con las horas de fábrica, porque lo pone el
   * teléfono con lo que ya tenía programado.
   */
  sinLeer?: boolean;
  /**
   * La deuda que se sabe para la noche de ese día, la que nombra el aviso de acostarte: la de hoy con la noche de hoy;
   * la de los días que vienen todavía no se sabe (null), y ese aviso no dice un número. Sin esto, `deuda` todos los días.
   */
  deudaDe?: (dia: ClaveDia) => number | null;
};

/**
 * Si Moss se entera de tu despertar más de dos horas después, la deuda, pesarse y «¿Ya anotaste el desayuno?» ya no son
 * «al despertarte»: no suenan. «¿Desayunas hoy?» sí pregunta. Es una convención.
 */
export const MANANA_QUE_SE_PASO = 120;

/** Lo de la mañana suena desde dos minutos después de saber que te despertaste, como lo de después de un evento. */
export const AL_SABERLO = 2;

/**
 * Cuándo puede empezar lo de la mañana: al despertarte o, si Moss se enteró después, un momento después de saberlo.
 * null mientras no se sabe.
 */
export function inicioDeLaManana(dia: ClaveDia, s: Sueno, despertar: number | null): number | null {
  if (despertar === null) return null;
  const sabido = s.despertarSabido?.(dia) ?? null;
  return sabido !== null && sabido + AL_SABERLO > despertar ? sabido + AL_SABERLO : despertar;
}

/**
 * Un aviso: el de dormir, el de un hábito, el de una comida (sin anotar o a su hora), el de pesarse, lo que
 * falta o lo que conviene hacer (comer antes de entrenar, el café, la última comida grande...).
 */
export type Aviso = {
  /**
   * 'dormir', 'comida:cena', 'horario:cena', 'pesarse', 'falta:proteina', 'habito:<id>:<n>' (el n-ésimo aviso
   * de ese hábito, desde 0), los de lo que conviene ('antesDeEntrenar:0', 'cafe', 'ultimaComida', 'luces', 'partido'...)
   * o los del día que sigue tu despertar ('deuda', 'desayuno', 'despertar:cena', 'melatonina', 'pendientes'...).
   */
  id: string;
  /** Su hora, en minutos desde la medianoche del día; lo de la noche puede pasar de 1440. */
  minutos: number;
  tipo: 'dormir' | 'habito' | 'comida' | 'horario' | 'pesarse' | 'falta'
    | 'antesDeEntrenar' | 'despuesDeEntrenar' | 'cafe' | 'ultimaComida' | 'entrenarTarde' | 'luces' | 'recuperacion' | 'partido' | 'carrera'
    | 'deuda' | 'desayuno' | 'melatonina' | 'revoluciones' | 'descarga' | 'gafas' | 'pendientes';
  /** En los de lo que conviene: qué dice (loQueConviene.ts). */
  conviene?: Conviene;
  /** En los del día que sigue tu despertar: qué dice (sigueElDespertar.ts). */
  despertar?: DelDespertar;
  /** Los avisos de ese día que este deja sin sentido: el de comer antes de entrenar reemplaza la hora de esa comida. */
  reemplaza?: readonly string[];
  /**
   * Ya no hace falta (entrenaste a otra hora) o todavía no se sabe qué decir (la recuperación de esa mañana):
   * no suena, pero guarda su lugar en el máximo.
   */
  sobra?: true;
  /** Desde qué minuto sobra, si se sabe: si es antes de su hora, le deja el lugar a lo primero que reemplazaba. */
  sobraDesde?: number;
  /** En el de lo que falta: qué, cuánto y la idea. */
  falta?: Falta;
  /** En el de pesarse, si ese día es el del control: el texto lo dice. */
  control?: boolean;
  habito?: string;
  comida?: Comida;
  mensaje?: string;
  /** En el de dormir, la hora de acostarte (en la misma cuenta que `minutos`), para el texto. */
  dormirA?: number;
  /** En el de dormir, a qué hora te despertarías y cuánto dormirías. */
  despertarA?: number;
  duerme?: number;
  /** En el de dormir, la deuda en minutos (a la media hora), la noche que el texto la nombra (nombraLaDeuda). */
  deuda?: number;
  /** En el de dormir, si tu sesión de Ascent terminó a menos de 2 h de acostarte (entrenasteCercaDeLaCama). */
  entrenaste?: true;
  /**
   * En el de una comida sin anotar, la hora de esa comida ese día: lo que se anota desde el aviso va a esa hora y no a la
   * del aviso, que llega 45 minutos después (si no, la hora de siempre se atrasaba sola).
   */
  hora?: number;
  /**
   * Llega sin sonar ni prender la pantalla (pasivo, en iOS): el desayuno programado de antes, mientras Moss no sabe que te
   * despertaste. Así llega siempre y no despierta a nadie.
   */
  silencioso?: true;
};

/** Desde esta deuda, en minutos, una noche de cada cuatro el aviso la nombra (y Fuerza, después de entrenar). */
export const DEUDA_QUE_SE_NOMBRA = 60;

/**
 * Si el aviso de acostarte nombra la deuda esa noche: con una hora o más, una noche de cada cuatro. Sale del día
 * y nada más: reprogramar no lo cambia.
 */
export function nombraLaDeuda(dia: ClaveDia, deuda: number | null): boolean {
  const n = diasEntre('2026-01-05', dia);
  return (deuda ?? 0) >= DEUDA_QUE_SE_NOMBRA && ((n % 4) + 4) % 4 === 0;
}

/** Lo que suena: un aviso, que dice una sola cosa. */
export type Notificacion = { dia: ClaveDia; minutos: number; aviso: Aviso };

/** Lo que sale de tus noches: la hora de acostarte y lo que cuenta desde ella, tu periodo de melatonina y la deuda. */
const DE_LAS_NOCHES: ReadonlySet<Aviso['tipo']> = new Set<Aviso['tipo']>(['dormir', 'deuda', 'melatonina', 'revoluciones', 'gafas', 'descarga', 'luces', 'cafe', 'ultimaComida', 'entrenarTarde']);

/**
 * Si un aviso sale de tus noches, también el de un hábito antes de dormirte (con `ajustes`, los avisos de hábitos de
 * ahora). Mientras no se pueden leer (Sueno.sinLeer), el teléfono deja el que ya tenía programado (programar.ts).
 */
export function deLasNoches(a: Pick<Aviso, 'id' | 'tipo' | 'habito'>, ajustes: Pick<Avisos, 'habitos'>): boolean {
  if (a.tipo !== 'habito') return DE_LAS_NOCHES.has(a.tipo);
  const n = Number(a.id.slice(a.id.lastIndexOf(':') + 1));
  return (ajustes.habitos ?? []).filter((r) => r.habito === a.habito)[n]?.cuando.tipo === 'dormir';
}

/** Entre dos avisos, al menos esto. */
export const SEPARACION = 20;
/** Lo que puede esperar un aviso para no pisarse con otro: más tarde ya no viene al caso. */
export const ATRASO_MAXIMO = 45;
// Con el horario de comidas, cuatro se llenaban solo con comer: seis deja lugar a los hábitos.
export const MAXIMO_POR_DIA = 6;
/** Pesarse, al rato de despertarse: antes de desayunar, como se pesa en el control. */
export const PESARSE_DESPUES = 10;
/** Y siempre al menos esto antes del desayuno de siempre. */
export const ANTES_DEL_DESAYUNO = 15;
/** Sin noches para saber cuándo se despierta: a las 8. */
const PESARSE_SIN_SUENO = 8 * 60;
/**
 * Los de un hábito al despertarse o antes de dormirse, sin noches para saberlo: como si se
 * despertara a las 7:30 y se durmiera a las 23. El de la hora de dormir, en cambio, no suena.
 */
export const DESPERTAR_SIN_SUENO = 7 * 60 + 30;
export const DORMIR_SIN_SUENO = 23 * 60;
export const ANTES_DE_DORMIR = 30;
/** Lo que se adelanta la hora de dormir por la deuda, como mucho. */
export const PAGO_MAXIMO = 30;
/**
 * Nunca más que esto antes de la hora de siempre: se adelanta de a poco, de 5 minutos por noche (Dewald-Kaufmann
 * 2013) a 15 o 20 (la AASM). Lo aprobaste el 10/12/2026 (el punto 3 de spec/estudio/lista-del-vinculo.md).
 */
export const ADELANTO_MAXIMO = 15;

/**
 * Tu horario (lo pediste el 30/11/2026: el punto 3 de spec/estudio/lista-del-vinculo.md): a qué hora quieres
 * dormirte o despertarte, entre semana y el fin de semana, en minutos desde la medianoche.
 */
export type HorarioDeSueno = { que: 'dormirse' | 'despertar'; semana: number; finDe: number };

/** El despertador de Moss (AlarmKit, iOS 26): su hora y los días que se repite (0 es domingo); sin días, suena una vez. */
export type Despertador = { hora: number; minuto: number; dias: DiaSemana[] };

/** Las horas que pueden ser despertarte, en minutos del día: un despertador a la tarde es para otra cosa. */
export const HORAS_DE_DESPERTARTE: [number, number] = [3 * 60, 12 * 60];

/**
 * La alarma de la mañana de cada día de la semana. La de una vez lleva su fecha (`unaVez`) y vale solo esa mañana: la
 * semana de los avisos mira ocho mañanas, y el mismo día de la semana siguiente no suena.
 */
export type Alarmas = Partial<Record<DiaSemana, number>> & { unaVez?: ClaveDia };

/**
 * Sus mañanas, para Sueno.alarmas: los días que se repite; el de una vez, la próxima vez que suena después de `ahora`
 * (en la cuenta de `hoy`, minutosEnElDia). Fuera de HORAS_DE_DESPERTARTE, ninguna.
 */
export function alarmasDelDespertador(d: Despertador | null, hoy: ClaveDia, ahora: number): Alarmas | undefined {
  if (!d) return undefined;
  const m = d.hora * 60 + d.minuto;
  if (m < HORAS_DE_DESPERTARTE[0] || m > HORAS_DE_DESPERTARTE[1]) return undefined;
  if (d.dias.length) return Object.fromEntries(d.dias.map((x) => [x, m]));
  const unaVez = sumarDias(hoy, m > ahora ? 0 : m + 1440 > ahora ? 1 : 2);
  return { [diaDeLaSemana(unaVez)]: m, unaVez };
}

/**
 * Lo fuerte de entrenar, que termine 2 h antes de la cama: lo intenso que termina 2 a 4 h antes no cambia el sueño
 * (Frimpong 2021) y en la hora de antes, quizá sí (Stutz 2019). En noches reales, desde 4 h antes no se ve nada (Leota
 * 2025, que recomienda 4 h).
 */
export const FIN_DE_LO_FUERTE = 120;
/**
 * Si tu sesión de Ascent de hoy terminó a menos de FIN_DE_LO_FUERTE de tu hora de acostarte (punto 12 de
 * spec/estudio/lista-del-vinculo.md, 10/12/2026): un rato tranquilo antes de la cama. Las dos horas en minutos del día.
 */
export const entrenasteCercaDeLaCama = (terminaste: number | null | undefined, cama: number | null) =>
  terminaste != null && cama !== null && cama - terminaste < FIN_DE_LO_FUERTE;

/** La hora de tu horario para la noche que termina `manana`: el fin de semana es la que termina sábado o domingo. */
export function delHorario(h: HorarioDeSueno, manana: ClaveDia): number {
  const d = diaDeLaSemana(manana);
  return d === 0 || d === 6 ? h.finDe : h.semana;
}
/**
 * Lo que la hora de siempre de dormirte se corre por cada minuto que te despertaste más tarde que siempre. La mitad
 * es una convención (D8 de spec/estudio/momentos.md): el inicio de la melatonina sigue a la hora de despertarte
 * (Burgess y Eastman 2005), pero no hay un estudio de cuánto lo corre una sola mañana tarde.
 */
export const CORRE_CON_EL_DESPERTAR = 0.5;
export const MENSAJE_MAXIMO = 120;

const DIA = 24 * 60;
/** Las noches cuentan desde las 18 del día anterior (sueno.ts): la medianoche es su minuto 360. */
const LAS_18 = 18 * 60;
const MEDIANOCHE = DIA - LAS_18;
/** Lo de una comida nunca pasa de las 23:30, como en recordatorios.ts. */
const ULTIMO_DE_COMIDA = 23 * 60 + 30;
const aCinco = (x: number) => Math.round(x / 5) * 5;

/**
 * La hora de dormirse esta noche, como la arma Rise (lo que hace falta dormir, la deuda y el reloj
 * del cuerpo), simplificada: la hora de despertarse mañana menos la necesidad, menos lo que se suele
 * estar despierto en la noche (la necesidad es de sueño, y adentro de la noche hay un rato despierto),
 * menos un tercio de la deuda (hasta media hora: es una convención; en el laboratorio, una falta de
 * cerca de una hora por noche se recuperó en unas cuatro noches con 12 h en la cama, Kitamura y otros,
 * 2016), y nunca más de 15 minutos antes de lo de siempre o de la noche de antes, lo que sea más temprano
 * (ADELANTO_MAXIMO): antes de la hora habitual hay un rato en que el cuerpo no se duerme (la «zona prohibida»,
 * Lavie 1986), así que se corre de a poco, una noche detrás de otra. Con
 * `meta` (la hora a la que quieres dormirte, de tu horario), esa en lugar de la cuenta, con el mismo tope. En
 * minutos desde las 18, como las noches, y de a 5 minutos. Sin hora de despertarse ni meta, null: no hay
 * aviso. Es una estimación.
 */
export function horaDeDormir(d: { despertar: number | null; necesidad: number; deuda: number | null; habitual: number | null; despierto?: number; meta?: number }): number | null {
  const pago = Math.min(PAGO_MAXIMO, Math.max(0, d.deuda ?? 0) / 3);
  const hora = d.meta ?? (d.despertar === null ? null : d.despertar - d.necesidad - (d.despierto ?? 0) - pago);
  if (hora === null) return null;
  return aCinco(d.habitual === null ? hora : Math.max(hora, d.habitual - ADELANTO_MAXIMO));
}

/**
 * A qué hora se despierta ese día, a qué hora dormirse esa noche y a qué hora ir a la cama para eso
 * (D33: dormirse menos lo que tardás), en minutos desde la medianoche del día (pasada la medianoche,
 * más de 1440). La mañana de hoy sale de la alarma o de lo de siempre (tu horario es lo que quieres, no cuándo
 * te despiertas); la de mañana, de la alarma, de tu horario o de lo de siempre. La noche, de la mañana siguiente y
 * de la deuda de hoy, que se rehace al reprogramar, o de la hora a la que quieres dormirte. `despierto` es lo de la
 * noche que no es sueño (Sueno.despierto), para lo que dormirías (duerme).
 *
 * Tu periodo de melatonina (Sueno.periodo) se informa y no mueve la noche (el error A, arriba). `deAPoco`: con tu
 * horario, si la hora de esta noche quedó en el tope (15 minutos antes de lo de siempre) y no en la que quieres.
 */
export function horasDeSueno(dia: ClaveDia, s: Sueno): {
  despertar: number | null; dormir: number | null; acostarse: number | null; despertarManana: number | null; despierto: number;
  periodo: { inicio: number; desde: number; hasta: number } | null; deAPoco: boolean;
} {
  // La mañana de un día, en la cuenta de su noche (desde las 18 del anterior).
  const manana = (clave: ClaveDia, conHorario: boolean): number | null => {
    const delDia = s.alarmas?.unaVez === undefined || s.alarmas.unaVez === clave ? s.alarmas?.[diaDeLaSemana(clave)] : undefined;
    const alarma = delDia ?? (conHorario && s.horario?.que === 'despertar' ? delHorario(s.horario, clave) : undefined);
    return alarma != null ? alarma + MEDIANOCHE : (s.habitual(clave)?.despertar ?? null);
  };
  const deSiempre = manana(dia, false);
  // Con el día que sigue tu despertar, la mañana es la de verdad y, mientras no se sabe, ninguna.
  const real = s.despertarReal ? s.despertarReal(dia) : undefined;
  const hoy = real === undefined ? deSiempre : real === null ? null : real + MEDIANOCHE;
  const siguiente = sumarDias(dia, 1);
  const despiertaManana = manana(siguiente, true);
  const despierto = s.despierto ?? 0;
  // Despertarte más tarde que siempre corre la hora de siempre de dormirte, que pone el límite de lo que la noche se
  // adelanta: con un despertar tarde, dormirte temprano cuesta.
  const tarde = hoy !== null && real != null && deSiempre !== null ? Math.max(0, hoy - deSiempre) * CORRE_CON_EL_DESPERTAR : 0;
  // Si anoche te dormiste antes que siempre (por ejemplo, a la hora de Moss), el tope sale de ahí: de a poco, cada noche.
  // Sin lo de siempre todavía (pocas noches), también.
  const anoche = s.anoche?.(dia) ?? null;
  const habitual = s.habitual(siguiente)?.dormirse;
  const deSiempreDormirse = habitual == null ? anoche : anoche === null ? habitual : Math.min(habitual, anoche);
  const periodo = s.periodo?.(dia) ?? null;
  // «Quiero dormirme a las…»: en la cuenta de la noche, como las demás horas.
  const elegida = s.horario?.que === 'dormirse' ? delHorario(s.horario, siguiente) : null;
  const meta = elegida === null ? undefined : elegida >= LAS_18 ? elegida - LAS_18 : elegida + MEDIANOCHE;
  const cuenta = { despertar: despiertaManana, necesidad: s.necesidad, deuda: s.deuda, despierto, meta };
  const dormir = horaDeDormir({ ...cuenta, habitual: deSiempreDormirse == null ? null : deSiempreDormirse + tarde });
  const sinTope = s.horario ? horaDeDormir({ ...cuenta, habitual: null }) : null;
  return {
    despertar: hoy === null ? null : aCinco(hoy - MEDIANOCHE),
    dormir: dormir === null ? null : dormir + LAS_18,
    acostarse: dormir === null ? null : aCinco(dormir + LAS_18 - (s.latencia ?? 0)),
    despertarManana: despiertaManana === null ? null : aCinco(despiertaManana + LAS_18),
    despierto,
    periodo: periodo && { inicio: periodo.inicio + LAS_18, desde: periodo.desde + LAS_18, hasta: periodo.hasta + LAS_18 },
    deAPoco: dormir !== null && sinTope !== null && sinTope < dormir,
  };
}

/**
 * Lo que dormirías esa noche, en minutos: de la hora de dormirte a la de despertarte mañana (horasDeSueno),
 * menos lo que se suele estar despierto adentro. Es lo que dicen el aviso de dormir y Perfil: con deuda o lo
 * de siempre tarde, no es la necesidad.
 */
export const duerme = (h: { dormir: number | null; despertarManana: number | null; despierto?: number }): number | null =>
  h.dormir === null || h.despertarManana === null ? null : h.despertarManana - h.dormir - (h.despierto ?? 0);

// El horario y pesarse se eligen como un hábito: valen lo mismo. Anotar la comida es lo más usado de Moss, y las comidas
// sin anotar valen como el horario (14/12/2026: con la noche prendida, abrir Moss a la mañana dejaba afuera el almuerzo),
// salvo la que ya avisa a su hora: ahí es el respaldo (RESPALDO).
// Lo que conviene (3/11): lo de entrenar va antes que los hábitos (solo los días de entreno, y dice qué
// comer y cuándo); lo que cuenta hacia atrás desde la cama, después, en este orden: lo más general, lo último.
// La víspera del partido y la carrera larga, como lo de entrenar: son un día y dicen qué comer.
const CATEGORIA: Record<Aviso['tipo'], number> = {
  dormir: 0, antesDeEntrenar: 1, despuesDeEntrenar: 1, recuperacion: 1, partido: 1, carrera: 1, horario: 2, habito: 2, pesarse: 2,
  comida: 2, entrenarTarde: 3, ultimaComida: 4, cafe: 5, luces: 6, falta: 8,
  // El día que sigue tu despertar: la deuda, el desayuno y lo que hay que hacer hoy valen como pesarse y el horario;
  // la melatonina, como lo primero que cuenta desde la cama; lo demás de la noche, como las luces.
  deuda: 2, desayuno: 2, pendientes: 2, melatonina: 3, revoluciones: 6, descarga: 6, gafas: 6,
};
const RESPALDO = 7;
const porHora = (a: Aviso, b: Aviso) => a.minutos - b.minutos || CATEGORIA[a.tipo] - CATEGORIA[b.tipo] || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const redondo = <T extends { minutos: number }>(a: T): T => ({ ...a, minutos: Math.round(a.minutos) });
const valido = (a: Aviso) => Number.isFinite(a.minutos) && a.minutos >= 0;

/** Cuánto importa cada uno: lo de su tipo, salvo lo que reemplaza a otro (avisosDelDia). */
type Importancia = (a: Aviso) => number;
const porTipo: Importancia = (a) => CATEGORIA[a.tipo];

/** Lo que entra en el máximo. Lo de después de un evento guarda su lugar como un hábito, aunque todavía no se sepa su hora. */
function elegir(avisos: Aviso[], conEvento: string[], maximo: number, categoria = porTipo): { avisos: Aviso[]; eventos: Set<string> } {
  type Lugar = { categoria: number; minutos: number; aviso?: Aviso; evento?: string };
  const lugares: Lugar[] = [
    ...avisos.map((aviso) => ({ categoria: categoria(aviso), minutos: aviso.minutos, aviso })),
    ...conEvento.map((evento) => ({ categoria: CATEGORIA.habito, minutos: Number.MAX_SAFE_INTEGER, evento })),
  ];
  const quedan = lugares.sort((a, b) => a.categoria - b.categoria || a.minutos - b.minutos).slice(0, maximo);
  return { avisos: quedan.flatMap((l) => (l.aviso ? [l.aviso] : [])), eventos: new Set(quedan.flatMap((l) => (l.evento ? [l.evento] : []))) };
}

/**
 * El momento más cercano a esta hora que está a SEPARACION de todo lo que ya suena. Si lo que estorba viene
 * después, un rato antes, si entra: leer 45 minutos antes de dormir no puede sonar después de «a la cama».
 * Lo que recién se supo (después de un evento, lo que falta) solo puede esperar.
 */
function hueco(minutos: number, puestos: readonly { minutos: number }[], soloDespues = false): number {
  const orden = [...puestos].sort((a, b) => a.minutos - b.minutos);
  const libre = (m: number) => orden.every((p) => Math.abs(p.minutos - m) >= SEPARACION);
  if (libre(minutos)) return minutos;
  const siguiente = orden.find((p) => p.minutos > minutos && p.minutos - minutos < SEPARACION);
  if (!soloDespues && siguiente && libre(siguiente.minutos - SEPARACION)) return siguiente.minutos - SEPARACION;
  let m = minutos;
  for (const p of orden) if (Math.abs(p.minutos - m) < SEPARACION) m = p.minutos + SEPARACION;
  return m;
}

/** Cada uno a su hora; si no entra, el que importa menos espera. Lo de después de entrenar nunca se adelanta: no terminaste. */
function acomodar(avisos: Aviso[], categoria = porTipo): Aviso[] {
  const puestos: Aviso[] = [];
  for (const a of [...avisos].sort((x, y) => categoria(x) - categoria(y) || porHora(x, y))) {
    const minutos = hueco(a.minutos, puestos, a.tipo === 'despuesDeEntrenar');
    if (Math.abs(minutos - a.minutos) <= ATRASO_MAXIMO) puestos.push({ ...a, minutos });
  }
  return puestos.sort(porHora);
}

/**
 * El hábito de entrenar: el de los primeros hábitos o uno que se llame así, con el nombre entero: «Ejercicios
 * de respiración» o «Entrenar al perro» no son entrenar, y siguen avisando los días de entreno.
 */
const DE_ENTRENAR = /^(entrenar|entreno|entrenamiento|ir a entrenar|ir al gimnasio|gimnasio|gym|ir al gym|ejercicio|hacer ejercicio|workout|work out|training|exercise|go to the gym)$/i;
export const esDeEntrenar = (h: Habito) => h.icono === 'dumbbell' || DE_ENTRENAR.test(h.nombre.trim());
/** En este orden: anotada una, la de antes ya pasó. El snack va aparte: puede ser a cualquier hora. */
const ORDEN_DE_COMIDAS: readonly Comida[] = ['desayuno', 'almuerzo', 'merienda', 'cena'];
/** Una comida y las de después: anotada cualquiera, esa ya pasó (con la cena anotada, la merienda ya fue). */
export const yLasDeDespues = (c: Comida): Comida[] => {
  const i = ORDEN_DE_COMIDAS.indexOf(c);
  return i < 0 ? [c] : ORDEN_DE_COMIDAS.slice(i);
};

export type DelDia = {
  dia: ClaveDia;
  ajustes: Avisos;
  habitos: readonly Habito[];
  /** Sin sueño no hay el de dormir, y los de un hábito con la hora de despertarse o de dormirse usan las de fábrica. */
  sueno: Sueno | null;
  /** Tu hora de comer cada comida, en minutos desde la medianoche (horasDeComer, en recordatorios.ts). */
  horaDeComida: (c: Comida) => number;
  /**
   * A qué hora empieza el día (D32), en minutos desde la medianoche. El aviso de un hábito a una hora de
   * antes es de la noche de ese día: con el corte a las 4, leer a las 0:30 es la 1470, y mira la marca de ese día.
   */
  corte?: number;
  /**
   * Las marcas del almacén, por claveDeMarca: un hábito hecho no avisa. Con `momento`, lo marcado antes de que sonara
   * nunca sonó, y no atrasa a nadie.
   */
  marcas?: ReadonlyMap<string, Pick<Marca, 'hecho'> & Partial<Pick<Marca, 'momento'>>>;
  /** Las comidas ya anotadas ese día, sin lo planificado: no avisan. */
  anotadas?: ReadonlySet<Comida>;
  /**
   * Cuándo se anotó cada una, en minutos de la cuenta del día: la hora en que se anotó, no la que dice que se comió
   * (`eventos`, que puede ser de antes). Como con `marcas`, lo anotado antes de que sonara su aviso nunca sonó, y no
   * atrasa a nadie. Sin la hora, como anotada desde siempre.
   */
  cuandoSeAnoto?: Partial<Record<Comida, number>>;
  /** El día de la semana del control (control.ts): ese día, pesarse avisa aunque no sea cada día. */
  diaDelControl?: DiaSemana;
  /** Si ya se pesó ese día: pesarse no avisa. */
  pesado?: boolean;
  /**
   * Lo que ya pasó ese día, en minutos desde la medianoche: cuándo se anotó cada comida (la primera
   * vez) y cuándo terminó el entrenamiento de Ascent.
   */
  eventos?: Partial<Record<Evento, number>>;
  /** Hoy, los minutos de ahora en la cuenta de ese día: lo de antes ya sonó o ya no sirve. */
  ahora?: number;
  /** Las sesiones del horario de ese día (sesionesDelDia): si ya empezó, «Entrenar» no avisa. */
  sesiones?: readonly { inicio: number; minutos: number }[];
  /** Lo que falta, ya calculado (loQueFaltaHoy). Solo hoy, y aparte del máximo. */
  faltas?: readonly FaltaConHora[];
  /** Lo que conviene hacer ese día, ya armado (loQueConviene): entra en el máximo, y lo que reemplaza no suena. */
  conviene?: readonly Aviso[];
  /** Hoy, cuándo terminó tu sesión de Ascent (terminasteEnAscent), en minutos del día; sin sesión, null. */
  terminaste?: number | null;
  /**
   * Hoy tocaste el aviso del desayuno: ya preguntó. Con solo el teléfono, abrir Moss desde el de silencio pone ahí tu
   * despertar, y por las horas parecería que llegó mientras dormías.
   */
  desayunoTocado?: boolean;
};

/**
 * El desayuno, al menos esto después de despertarte (lo pediste el 30/11/2026: «pasan los 30 minutos después de
 * despertarme y ahí me dice: ¿ya registraste el desayuno?»).
 */
export const DESAYUNO_DESPUES = 30;
/**
 * El almuerzo, la merienda y la cena se corren con tu despertar hasta esto, para cada lado. El tope es una convención:
 * el almuerzo suele depender del trabajo, y un despertar muy tarde no lo corre entero.
 */
export const CORRE_LAS_COMIDAS = 90;

/** Tu despertar de siempre ese día (el despertador de Moss o lo de siempre), sin el de hoy; null si no se sabe. */
export const despertarDeSiempre = (dia: ClaveDia, s: Sueno): number | null =>
  horasDeSueno(dia, { ...s, despertarReal: undefined, periodo: undefined }).despertar;

/**
 * La hora del desayuno de un día que empezó a `despertar`: a la distancia de siempre entre despertarte y desayunar, y
 * no antes de 30 minutos. Sin tu despertar de siempre, a tu hora de desayunar, y tampoco antes de 30 minutos.
 */
export const horaDelDesayuno = (despertar: number, deSiempre: number | null, desayuno: number): number =>
  deSiempre !== null ? despertar + Math.max(DESAYUNO_DESPUES, desayuno - deSiempre) : Math.max(despertar + DESAYUNO_DESPUES, desayuno);

/**
 * Cuánto corre tu despertar de hoy el almuerzo, la merienda y la cena: lo que te despertaste más temprano o más tarde
 * que siempre, hasta 90 minutos (lo pediste el 30/11/2026). null si no las corre: sin saber a qué hora te despertaste
 * hoy ni la de siempre, o si solo lo dice abrir Moss.
 */
function corridaDelDespertar(dia: ClaveDia, s: Sueno | null): number | null {
  const hoy = s?.despertarReal?.(dia) ?? null;
  const deSiempre = s && hoy !== null && !s.soloAlAbrir?.(dia) ? despertarDeSiempre(dia, s) : null;
  return hoy !== null && deSiempre !== null ? Math.max(-CORRE_LAS_COMIDAS, Math.min(CORRE_LAS_COMIDAS, hoy - deSiempre)) : null;
}

/**
 * Tus horas de comer de ese día: el almuerzo, la merienda y la cena, corridas con tu despertar (corridaDelDespertar). El
 * desayuno sale de tu despertar (horaDelDesayuno) y el snack no se corre. Como lo corrido por lo anotado, de las 5:00 a
 * las 23:45 (horasCorridas).
 */
export function horasDeHoy(dia: ClaveDia, s: Sueno | null, horaDeComida: (c: Comida) => number): (c: Comida) => number {
  const corre = corridaDelDespertar(dia, s) ?? 0;
  return (c) => {
    const base = horaDeComida(c);
    if (c === 'desayuno' || c === 'snack' || corre === 0) return base;
    return Math.max(Math.min(base, PRIMERA_HORA), Math.min(Math.max(base, ULTIMA_HORA), base + corre));
  };
}

/**
 * El desayuno en silencio ya preguntó: llegó a su hora fija (la de tu despertar de siempre) contigo despierto y antes de
 * que Moss supiera tu despertar, que lo habría cambiado. Sale de las horas y no del centro de notificaciones, que pierde
 * el aviso al tocarlo.
 */
export function desayunoEnSilencioPregunto(dia: ClaveDia, s: Sueno, horaDeComida: (c: Comida) => number, despertar: number): boolean {
  const deSiempre = despertarDeSiempre(dia, s);
  const llega = Math.round(horaDelDesayuno(deSiempre ?? DESPERTAR_SIN_SUENO, deSiempre, horaDeComida('desayuno')));
  const sabido = s.despertarSabido?.(dia) ?? null;
  return sabido !== null && llega <= sabido && llega >= despertar;
}

/**
 * «¿Ya anotaste el desayuno?» el día que sigue tu despertar: a la hora del desayuno contada desde que te despertaste
 * (horaDelDesayuno), no antes de que Moss lo sepa, y no si lo supo más de dos horas después. Mientras no lo sabe, queda
 * programado de antes a tu hora de siempre y llega en silencio: así llega aunque Moss no se entere, y no despierta a nadie.
 * Si ese llegó contigo despierto, ya preguntó; si llegó mientras dormías, pregunta otra vez. Pasada la hora del almuerzo,
 * ya no viene al caso.
 */
function desayunoQueSigue(op: DelDia, despertar: number | null, inicio: number | null): Aviso | null {
  if (!op.sueno) return null;
  const deSiempre = despertarDeSiempre(op.dia, op.sueno);
  const desayuno = op.horaDeComida('desayuno');
  const aviso = { id: 'comida:desayuno', tipo: 'comida' as const, comida: 'desayuno' as const };
  if (despertar === null) {
    // Sin noches ni despertador, como los avisos sin sueño: despertarse a las 7:30.
    return { ...aviso, minutos: horaDelDesayuno(deSiempre ?? DESPERTAR_SIN_SUENO, deSiempre, desayuno), silencioso: true };
  }
  const minutos = Math.max(horaDelDesayuno(despertar, deSiempre, desayuno), inicio ?? despertar);
  const yaPregunto = !!op.desayunoTocado || desayunoEnSilencioPregunto(op.dia, op.sueno, op.horaDeComida, despertar);
  const tarde = (inicio ?? despertar) - despertar > MANANA_QUE_SE_PASO || minutos >= horasDeHoy(op.dia, op.sueno, op.horaDeComida)('almuerzo');
  return { ...aviso, minutos, hora: minutos, ...(yaPregunto || tarde ? { sobra: true as const } : {}) };
}

/**
 * Lo que suena un día. Cuáles entran en el máximo sale solo de lo elegido y de las horas de siempre. A la
 * hora de acomodarlos, lo que ya pasó sigue ocupando su lugar (ya sonó, y lo de después no puede volver a
 * correrse); lo hecho antes de su hora, no: si ya entrenaste, entrenar no atrasa la merienda.
 */
export function avisosDelDia(op: DelDia): Notificacion[] {
  const { dia, ajustes } = op;
  const semana = diaDeLaSemana(dia);
  const horas = op.sueno ? horasDeSueno(dia, op.sueno) : { despertar: null, dormir: null, acostarse: null, despertarManana: null, despierto: 0, periodo: null };
  const fijos: Aviso[] = [];
  const conEvento: { aviso: Omit<Aviso, 'minutos'>; evento: Evento; despues: number }[] = [];
  // El día que sigue tu despertar: pesarse lo pone sigueElDespertar.ts, después de la deuda, y mientras no se sabe a
  // qué hora te despertaste no suena nada de la mañana.
  const sigue = !!op.sueno?.despertarReal;
  const esperaElDespertar = sigue && horas.despertar === null;
  // Lo de «al despertarte» de un hábito, no antes de que Moss sepa que te despertaste.
  const inicio = sigue && op.sueno ? inicioDeLaManana(dia, op.sueno, horas.despertar) : horas.despertar;

  // Un rato antes de la hora de acostarte, que ya descuenta lo que tardás en dormirte.
  if (ajustes.dormir?.encendido && horas.acostarse !== null) {
    const dormidas = duerme(horas);
    const deuda = op.sueno?.deudaDe ? op.sueno.deudaDe(dia) : (op.sueno?.deuda ?? null);
    fijos.push({
      id: 'dormir', tipo: 'dormir', minutos: horas.acostarse - (ajustes.dormir.antes ?? ANTES_DE_DORMIR), dormirA: horas.acostarse,
      ...(horas.despertarManana !== null && dormidas !== null ? { despertarA: horas.despertarManana, duerme: dormidas } : {}),
      // La deuda es aproximada: se dice a la media hora, como en Sueño (redondearDeuda, en sueno.ts).
      ...(nombraLaDeuda(dia, deuda) ? { deuda: Math.round((deuda ?? 0) / 30) * 30 } : {}),
      ...(entrenasteCercaDeLaCama(op.terminaste, horas.acostarse) ? { entrenaste: true as const } : {}),
    });
  }
  const vistos = new Map<string, number>();
  for (const r of ajustes.habitos ?? []) {
    const n = vistos.get(r.habito) ?? 0;
    vistos.set(r.habito, n + 1);
    const h = op.habitos.find((x) => x.id === r.habito);
    if (!h || !tocaElDia(h, dia) || (r.dias.length > 0 && !r.dias.includes(semana))) continue;
    // Por letras, no por unidades de UTF-16: un emoji no queda partido.
    const mensaje = Array.from(r.mensaje?.trim() ?? '').slice(0, MENSAJE_MAXIMO).join('').trim();
    const aviso = { id: `habito:${r.habito}:${n}`, tipo: 'habito' as const, habito: r.habito, ...(mensaje ? { mensaje } : {}) };
    const c = r.cuando;
    if (c.tipo === 'evento') conEvento.push({ aviso, evento: c.evento, despues: c.despues });
    else if (c.tipo === 'hora') fijos.push({ ...aviso, minutos: c.minutos < (op.corte ?? 0) ? c.minutos + DIA : c.minutos });
    else if (c.tipo === 'despertar') { if (!esperaElDespertar) fijos.push({ ...aviso, minutos: Math.max(inicio ?? 0, (horas.despertar ?? DESPERTAR_SIN_SUENO) + c.despues) }); }
    else if (c.tipo === 'dormir') { if (horas.acostarse !== null || !op.sueno?.sinLeer) fijos.push({ ...aviso, minutos: (horas.acostarse ?? DORMIR_SIN_SUENO) - c.antes }); }
  }
  // Hoy, lo que falta corre con la última comida que anotaste (lo pediste el 29/10/2026): desayunar
  // hora y media tarde corre el aviso del almuerzo y el de la cena lo mismo. Corre con cualquiera de las
  // cuatro, elegida o no, contra tu hora de comer, que es la misma a la que va lo que se anota tarde (como en
  // loQueConviene.ts). Lo que ya sonó no se mueve, y nada sale del horario.
  // El día que sigue tu despertar: si tu despertar ya corre las demás (horasDeHoy), el desayuno anotado no las vuelve a
  // correr; si no desayunas, la primera que anotes las corre. Si no las corre (solo lo dice abrir Moss), el desayuno sí.
  // El almuerzo, la merienda y la cena, corridas con tu despertar de hoy (horasDeHoy).
  const corridasPorElDespertar = sigue && corridaDelDespertar(dia, op.sueno) !== null;
  const anotadasHoy = Object.fromEntries(Object.entries(op.eventos ?? {}).filter(([k]) => k !== 'entrenamiento' && !(corridasPorElDespertar && k === 'desayuno'))) as Partial<Record<Comida, number>>;
  const horaDeHoy = horasDeHoy(dia, op.sueno, op.horaDeComida);
  const base: Partial<Record<Comida, number>> = Object.fromEntries(CON_HORA.map((c) => [c, horaDeHoy(c)]));
  const corridas = horasCorridas(base, anotadasHoy, true);
  const conHorario = (c: Comida) => !!ajustes.horario?.includes(c);
  const horario = (ajustes.horario ?? []).map((c) => [c, corridas[c]] as [Comida, number]).filter(([, m]) => Number.isFinite(m));
  const deLaManana = (c: Comida) => esperaElDespertar && c === 'desayuno';
  for (const [comida, minutos] of horario) if (!deLaManana(comida)) fijos.push({ id: `horario:${comida}`, tipo: 'horario', comida, minutos });
  // El desayuno en silencio no suena: va aparte del máximo y no corre a nadie (al final).
  let enSilencio: Aviso | null = null;
  for (const comida of ajustes.comidas ?? []) {
    if (sigue && comida === 'desayuno') {
      const desayuno = desayunoQueSigue(op, horas.despertar, inicio);
      if (desayuno?.silencioso) enSilencio = desayuno;
      else if (desayuno) fijos.push(desayuno);
      continue;
    }
    const enHorario = conHorario(comida) ? corridas[comida] : undefined;
    const hora = corridas[comida] ?? horaDeHoy(comida);
    const minutos = Math.min(ULTIMO_DE_COMIDA, hora + DESPUES_MIN);
    // Con la comida muy tarde, preguntaría antes de su hora.
    if (minutos <= hora) continue;
    // Con una comida tarde en el horario, el de «sin anotar» sonaría con el de su hora o antes: alcanza con ese.
    if (enHorario !== undefined && minutos - enHorario <= SEPARACION) continue;
    fijos.push({ id: `comida:${comida}`, tipo: 'comida', comida, minutos, hora });
  }
  if (ajustes.pesarse?.encendido && !sigue) {
    const control = op.diaDelControl === semana;
    if (control || ajustes.pesarse.todos) {
      // Al rato de despertarte y antes de desayunar (lo pediste el 29/10/2026): si desayunás enseguida,
      // un cuarto de hora antes del desayuno de siempre, pero nunca antes de despertarte.
      const alDespertar = horas.despertar !== null ? horas.despertar + PESARSE_DESPUES : PESARSE_SIN_SUENO;
      const desayuno = op.horaDeComida('desayuno') - ANTES_DEL_DESAYUNO;
      const minutos = Math.max(horas.despertar ?? 0, Math.min(alDespertar, desayuno));
      fijos.push({ id: 'pesarse', tipo: 'pesarse', minutos, ...(control ? { control: true } : {}) });
    }
  }

  // Lo que conviene entra con los demás; lo que deja sin sentido (la hora del almuerzo, si el de antes de
  // entrenar ya dice cuándo almorzar y qué) no suena. Y vale al menos lo que valía lo que reemplaza: la última
  // comida grande es ahora la hora de la cena, y si no entrara en el máximo, la cena quedaría sin aviso.
  // Si dejó de hacer falta antes de su hora (entrenaste a otra hora), le deja su lugar a lo primero que
  // reemplazaba: la hora del almuerzo vuelve a sonar como siempre, y el máximo cuenta lo mismo. Sale de cuándo
  // dejó de hacer falta, no de la hora de ahora: reprogramar más tarde no lo cambia.
  const deja = (a: Aviso) => !!a.sobra && a.sobraDesde !== undefined && a.sobraDesde < a.minutos && fijos.some((f) => f.id === a.reemplaza?.[0]);
  const vuelven = new Set((op.conviene ?? []).filter(deja).flatMap((a) => a.reemplaza?.slice(0, 1) ?? []));
  const conviene = (op.conviene ?? []).filter((a) => !deja(a));
  const reemplazados = new Set((op.conviene ?? []).flatMap((a) => a.reemplaza ?? []).filter((id) => !vuelven.has(id)));
  const vale = new Map(conviene.map((a) => [a.id, Math.min(CATEGORIA[a.tipo], ...fijos.filter((f) => a.reemplaza?.includes(f.id)).map(porTipo))]));
  const categoria: Importancia = (a) => vale.get(a.id) ?? (a.tipo === 'comida' && a.comida && conHorario(a.comida) ? RESPALDO : CATEGORIA[a.tipo]);
  const delDia = [...fijos.filter((a) => !reemplazados.has(a.id)), ...conviene];

  const maximo = Math.max(0, Math.floor(ajustes.maximoPorDia ?? MAXIMO_POR_DIA));
  const plan = elegir(delDia.map(redondo).filter(valido), conEvento.map((e) => e.aviso.id), maximo, categoria);

  const yaEntreno = (a: Aviso) => {
    const h = a.habito ? op.habitos.find((x) => x.id === a.habito) : undefined;
    if (!h || !esDeEntrenar(h)) return false;
    return op.eventos?.entrenamiento != null || (op.sesiones ?? []).some((s) => s.inicio <= a.minutos);
  };
  const anotada = (c: Comida): number => {
    if (!op.anotadas?.has(c)) return Infinity;
    const minutos = op.cuandoSeAnoto?.[c] ?? NaN;
    return Number.isFinite(minutos) ? minutos : -Infinity;
  };
  // Cuándo dejó de hacer falta, en la cuenta del día: sin hacer, nunca; hecho sin saber cuándo, desde siempre. Un
  // hábito, al marcarlo; una comida, al anotarla a ella o a una de después (con la cena anotada, la merienda ya fue); y
  // pesarse, después de desayunar, ya no es lo mismo: al pesarte o al anotar el desayuno.
  const marcado = (a: Aviso): number => {
    if (a.comida) return Math.min(...yLasDeDespues(a.comida).map(anotada));
    if (a.tipo === 'pesarse') return op.pesado ? -Infinity : anotada('desayuno');
    const marca = a.habito ? op.marcas?.get(claveDeMarca(a.habito, dia)) : undefined;
    if (!marca?.hecho) return Infinity;
    const minutos = marca.momento ? minutosEnElDia(new Date(marca.momento), dia) : NaN;
    return Number.isFinite(minutos) ? minutos : -Infinity;
  };
  // `hasta`: lo hecho antes de ese minuto ya no hace falta; sin él, todo lo hecho.
  const falta = (a: Aviso, hasta = Infinity) => !a.sobra && !(marcado(a) < hasta) && !yaEntreno(a);
  // Anotar una comida lleva su hora a la hora en que se comió (horasCorridas). Sus avisos, que ya no suenan, ocupan el
  // lugar que tenían antes de anotarla, con lo anotado hasta entonces: si no, contarían como sonados ahí y volverían a
  // correr lo que ya sonó cerca.
  const antesDeAnotarla = (a: Aviso): Aviso => {
    const c = a.comida;
    if (!c || (a.id !== `horario:${c}` && a.id !== `comida:${c}`) || anotadasHoy[c] === undefined) return a;
    const cuando = anotada(c);
    const antes = Number.isFinite(cuando)
      ? horasCorridas(base, Object.fromEntries(Object.entries(anotadasHoy).filter(([x]) => anotada(x as Comida) < cuando)), true)[c]
      : undefined;
    return antes === undefined ? a : redondo({ ...a, minutos: a.tipo === 'horario' ? antes : Math.min(ULTIMO_DE_COMIDA, antes + DESPUES_MIN) });
  };
  const enSuLugar = plan.avisos.map(antesDeAnotarla);
  // Nada suena más tarde que en el plan entero, con lo hecho y lo que no suena adentro: lo que sonó un rato antes
  // porque después venía algo que importa más no vuelve a sonar a su hora si eso se hace después, y si se hizo antes,
  // suena igual a esa hora. Lo hecho antes de su hora sí deja de atrasar a los que esperaban.
  const enElPlan = new Map(acomodar(enSuLugar, categoria).map((a) => [a.id, a.minutos]));
  // Lo de después de un evento y lo que falta buscan su hueco entre todo lo acomodado, también lo que ya
  // sonó y después se hizo: así, al reprogramar, cada uno sale siempre en el mismo lugar.
  const lugares = (hasta: number, sono: (a: Aviso) => boolean) => acomodar(enSuLugar.filter((a) => falta(a, hasta) || sono(a)), categoria)
    .map((a) => ({ ...a, minutos: Math.min(a.minutos, enElPlan.get(a.id) ?? a.minutos) }));
  // Lo hecho sonó si llegó a su lugar antes de que lo marcaras: el que tenía en ese momento, con lo marcado antes. Si lo
  // marcaste antes, nunca sonó y no atrasa a nadie, ni antes ni después de su hora (si no, lo que esperaba sonaría dos veces).
  const sonaron = new Map<string, boolean>();
  const sonoAntes = (a: Aviso): boolean => {
    const m = marcado(a);
    const sono = sonaron.get(a.id)
      ?? (lugares(m, (b) => (Number.isFinite(marcado(b)) && marcado(b) < m ? sonoAntes(b) : b.minutos <= m)).find((b) => b.id === a.id)?.minutos ?? Infinity) <= m;
    sonaron.set(a.id, sono);
    return sono;
  };
  // Lo que ya sonó: lo hecho, si sonó antes de que lo marcaras (lo de después de un evento, en el lugar que tiene); lo
  // demás, o lo marcado sin saber cuándo, si ya pasó su hora.
  const yaPaso = (a: Aviso, sonoAlMarcarlo = sonoAntes) => {
    if (op.ahora === undefined) return false;
    const m = marcado(a);
    return Number.isFinite(m) && m <= op.ahora ? sonoAlMarcarlo(a) : a.minutos <= op.ahora;
  };
  const puestos = lugares(Infinity, (a) => yaPaso(a));
  const quedan = puestos.filter((a) => falta(a));
  // Lo que se supo antes busca su hueco primero: lo de después de una comida anotada más tarde (con una foto de antes,
  // su hora puede caer cerca) no corre lo que ya sonó. Sin saber cuándo, en el orden de siempre.
  const seSupo = (e: Evento) => (e === 'entrenamiento' ? (op.eventos?.entrenamiento ?? Infinity) : anotada(e));
  const porCuandoSeSupo = !op.cuandoSeAnoto ? conEvento : [...conEvento].sort((x, y) => {
    const a = seSupo(x.evento), b = seSupo(y.evento);
    return a < b ? -1 : a > b ? 1 : 0;
  });
  for (const e of porCuandoSeSupo) {
    const paso = op.eventos?.[e.evento];
    if (paso == null) continue;
    // «En el momento» es dos minutos después: al reprogramar (un segundo y medio después de anotar,
    // más lo que se espera al permiso) ya puede ser el minuto siguiente, y lo de ese minuto se pierde.
    const aviso = redondo({ ...e.aviso, minutos: paso + Math.max(2, e.despues) });
    if (!valido(aviso) || !plan.eventos.has(aviso.id)) continue;
    const puesto = { ...aviso, minutos: hueco(aviso.minutos, puestos, true) };
    const suena = falta(puesto);
    if (suena || yaPaso(puesto, (a) => a.minutos <= marcado(a))) puestos.push(puesto);
    if (suena) quedan.push(puesto);
  }
  // Lo que falta va aparte del máximo, con su propio tope: busca su hueco, sin correr a nadie. Si tendría
  // que esperar mucho, un rato antes: a la noche, más tarde ya es hora de acostarse. Sale de las horas y no
  // de ahora: lo que ya sonó un rato antes no vuelve a programarse después.
  for (const f of op.faltas ?? []) {
    const despues = hueco(f.minutos, puestos, true);
    const minutos = despues - f.minutos > SEPARACION ? hueco(f.minutos - SEPARACION, puestos, true) : despues;
    // El snack de la tarde lleva su comida: tocarlo la anota, y anotarla lo saca.
    const puesto = redondo({ id: `falta:${f.falta.snack ? 'snack' : f.falta.que}`, tipo: 'falta' as const, minutos, falta: f.falta, ...(f.falta.snack ? { comida: 'snack' as const } : {}) });
    puestos.push(puesto);
    quedan.push(puesto);
  }
  if (enSilencio && valido(enSilencio) && falta(enSilencio)) quedan.push(redondo(enSilencio));
  return quedan
    .filter((a) => op.ahora === undefined || a.minutos > op.ahora)
    .sort(porHora)
    .map((aviso) => ({ dia, minutos: aviso.minutos, aviso }));
}

/**
 * Lo que suena desde ahora: lo que falta de hoy y los 6 días siguientes, como recordatorios.ts, más
 * lo de anoche que todavía no sonó (pasada la medianoche, el de dormir de ayer). Se rehace cada vez
 * que se abre Moss o se anota algo: si no se abre en una semana, para solo.
 */
export function avisosDeLaSemana(op: Omit<DelDia, 'dia' | 'anotadas' | 'cuandoSeAnoto' | 'eventos' | 'ahora' | 'pesado' | 'sesiones' | 'faltas' | 'conviene' | 'terminaste' | 'desayunoTocado'> & {
  hoy: ClaveDia;
  /** Los minutos de ahora, desde la medianoche. */
  ahora: number;
  anotadasHoy?: ReadonlySet<Comida>;
  cuandoSeAnotoHoy?: Partial<Record<Comida, number>>;
  eventosHoy?: Partial<Record<Evento, number>>;
  pesadoHoy?: boolean;
  faltasHoy?: readonly FaltaConHora[];
  /** Las sesiones del horario de cada día (sesionesDelDia). */
  sesionesDe?: (dia: ClaveDia) => readonly { inicio: number; minutos: number }[];
  /** Lo que conviene de cada día (loQueConviene), con lo de hoy si es hoy. */
  convieneDe?: (dia: ClaveDia) => readonly Aviso[];
  /** Cuándo terminó hoy tu sesión de Ascent (terminasteEnAscent), en minutos del día; sin sesión, null. */
  terminasteHoy?: number | null;
  /** Hoy tocaste el aviso del desayuno (DelDia.desayunoTocado). */
  desayunoTocadoHoy?: boolean;
}): Notificacion[] {
  const { hoy, ahora, anotadasHoy, cuandoSeAnotoHoy, eventosHoy, pesadoHoy, faltasHoy, sesionesDe, convieneDe, terminasteHoy, desayunoTocadoHoy, ...comun } = op;
  const de = (dia: ClaveDia) => ({ ...comun, dia, sesiones: sesionesDe?.(dia), conviene: convieneDe?.(dia) });
  return [
    ...avisosDelDia({ ...de(sumarDias(hoy, -1)), ahora: ahora + DIA }),
    ...avisosDelDia({ ...de(hoy), ahora, anotadas: anotadasHoy, cuandoSeAnoto: cuandoSeAnotoHoy, eventos: eventosHoy, pesado: pesadoHoy, faltas: faltasHoy, terminaste: terminasteHoy, desayunoTocado: desayunoTocadoHoy }),
    ...Array.from({ length: DIAS - 1 }, (_, i) => avisosDelDia(de(sumarDias(hoy, i + 1)))).flat(),
  ];
}

/** «23:20» de unos minutos en la cuenta de un día (lo de la noche pasa de 1440). */
export const horaDeReloj = (minutos: number) => {
  const m = ((Math.round(minutos) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Si esa hora es la una (01:00 a 01:59): en español va «a la 01:30», en singular, y no «a las». */
export const esALaUna = (minutos: number) => horaDeReloj(minutos).startsWith('01:');

/** Lo que hace falta para escribir un aviso: las palabras y lo que no está en él. */
export type ParaElTexto = {
  t: (clave: string, valores?: Record<string, string | number>) => string;
  /** El nombre del hábito. */
  habito: (id: string) => string;
  /** Lo que el plan dejó para esa comida de ese día, en pocas palabras: «pollo a la plancha, arroz». */
  plan: (dia: ClaveDia, comida: Comida) => string;
  /** «8 h» o «1 h 30 min». */
  duracion: (minutos: number) => string;
};

const ACOSTARTE = 'recordatorios.acostarte';

/**
 * El de acostarte (reescrito el 18/11/2026, sin mandar): el título dice tu hora y el cuerpo, cuánto falta y cuánto
 * dormirías. La noche que nombra la deuda, que a tu hora ayuda a bajarla.
 */
function textoDeAcostarte(a: Aviso, h: ParaElTexto): { titulo: string; texto: string } {
  const cama = a.dormirA ?? a.minutos;
  const falta = Math.round(cama - a.minutos);
  const tiempo = falta <= 0 ? h.t(`${ACOSTARTE}.en.ya`) : [15, 30, 45, 60].includes(falta) ? h.t(`${ACOSTARTE}.en.${falta}`) : h.t(`${ACOSTARTE}.en.otro`, { n: falta });
  const texto = a.entrenaste ? h.t(`${ACOSTARTE}.entrenaste`, { tiempo })
    : a.deuda !== undefined ? h.t(`${ACOSTARTE}.conDeuda`, { tiempo, deuda: h.duracion(a.deuda) })
    : a.despertarA !== undefined && a.duerme !== undefined ? h.t(`${ACOSTARTE}.sinPeriodo`, { tiempo, horas: h.duracion(a.duerme), despertar: horaDeReloj(a.despertarA) })
      : tiempo;
  return { titulo: h.t(`${ACOSTARTE}.titulo`, { cama: horaDeReloj(cama) }), texto };
}

/**
 * Un nombre de lo que comes, para ir en medio de la frase: «Pechuga de pollo» va en minúscula, pero un
 * nombre propio o una marca no se tocan («Big Mac», «McCrispy», «Coca-Cola»).
 */
const enLaFrase = (nombre: string) => (/^\p{Lu}\p{Ll}*(\s\p{Ll}|$)/u.test(nombre) ? nombre.charAt(0).toLowerCase() + nombre.slice(1) : nombre);

/** Lo que falta, en una frase corta: qué, cuánto y la idea. */
function textoDeLoQueFalta(f: Falta, h: ParaElTexto): string {
  if (f.que === 'agua') return h.t(`recordatorios.falta.agua.${f.sinNumeros ? 1 + (f.forma % 2) : f.forma % 3}`, { vasos: f.cuanto });
  const nombres = f.ideas.map((i) => ('nombre' in i ? enLaFrase(i.nombre) : h.t(`recordatorios.falta.ideas.${i.id}`)));
  // «yogur e higos»: delante de i o hi, «e».
  const idea = nombres.length < 2 ? nombres[0] : h.t(/^(i|hi(?!e))/i.test(nombres[1]) ? 'recordatorios.falta.ye' : 'recordatorios.falta.y', { a: nombres[0], b: nombres[1] });
  const numero = nombres.length === 2 ? 'dos' : 'uno';
  // El snack de la tarde dice para qué, sin números: la cena sola no alcanza.
  if (f.snack) return idea ? h.t('recordatorios.falta.snack.conIdea', { idea }) : h.t('recordatorios.falta.snack.sinIdea');
  const base = `recordatorios.falta.${f.que}`;
  if (f.sinNumeros) return h.t(`${base}.sinNumero.${numero}`, { idea });
  if (!f.alcanza) return h.t(`${base}.acerca.${numero}.${f.forma % 2}`, { idea, cuanto: f.cuanto });
  return h.t(`${base}.alcanza.${numero}.${f.forma % 3}`, { idea, cuanto: f.cuanto });
}

const CONVIENE = 'recordatorios.conviene';

/**
 * Lo que conviene, en dos partes, como Rise: el título dice de qué se trata y el texto, a qué hora, cuánto y por qué.
 * Sin gramos (sin meta o con los números ocultos), lo mismo sin números.
 */
function textoDeLoQueConviene(c: Conviene, h: ParaElTexto): { titulo: string; texto: string } {
  const de = (clave: string, valores?: Record<string, string | number>) => h.t(`${CONVIENE}.${clave}`, valores);
  switch (c.que) {
    case 'antesDeEntrenar':
      return { titulo: de('antes.titulo', { hora: horaDeReloj(c.entreno) }), texto: de('antes.texto', { idea: c.idea ? de('antes.idea', { nombre: c.idea }) : h.t('entreno.ideaDeSiempre') }) };
    case 'despuesDeEntrenar': {
      const donde = c.comida ? de(`despues.en.${c.comida}`, { hora: horaDeReloj(c.a) }) : de('despues.antesDe', { hora: horaDeReloj(c.a) });
      return { titulo: de('despues.titulo'), texto: c.proteina ? de('despues.cuanto', { p: c.proteina, donde }) : de('despues.sinNumeros', { donde }) };
    }
    case 'cafe':
      // El corte nombra tu periodo de melatonina, si lo hay; sin periodo, la hora de acostarte.
      return c.forma === 'antes'
        ? { titulo: de('cafe.titulo'), texto: de('cafe.antes', { hora: horaDeReloj(c.a), horas: h.duracion(c.faltan) }) }
        : {
          titulo: de('cafe.tituloUltimo'),
          texto: de(`cafe.${c.forma}.${c.periodo !== undefined ? 'periodo' : 'cama'}`, { periodo: horaDeReloj(c.periodo ?? 0), cama: horaDeReloj(c.cama), entreno: horaDeReloj(c.entreno ?? 0) }),
        };
    case 'ultimaComida':
      return { titulo: de('ultimaComida.titulo'), texto: de('ultimaComida.texto', { hora: horaDeReloj(c.a), cama: horaDeReloj(c.cama) }) };
    case 'entrenarTarde':
      return c.suave
        ? { titulo: de('tarde.tituloSuave'), texto: de('tarde.suave', { entreno: horaDeReloj(c.entreno), cama: horaDeReloj(c.cama) }) }
        : { titulo: de('tarde.titulo', { hora: horaDeReloj(c.a) }), texto: de('tarde.texto', { cama: horaDeReloj(c.cama), hora: horaDeReloj(c.a) }) };
    case 'luces':
      return { titulo: de('luces.titulo'), texto: de('luces.texto', { cama: horaDeReloj(c.cama) }) };
    case 'recuperacion':
      return {
        titulo: de('recuperacion.titulo', { pct: c.porcentaje }),
        texto: c.fuerte ? de('recuperacion.fuerte') : c.dormido !== undefined ? de('recuperacion.suave', { horas: h.duracion(c.dormido) }) : de('recuperacion.suaveSinSueno'),
      };
    case 'partido':
    case 'carrera':
      return { titulo: de(`${c.que}.titulo`), texto: de(`${c.que}.texto`) };
  }
}

const DESPERTAR = 'recordatorios.despertar';
/** «Lo que hay que hacer hoy» dice hasta cuatro pendientes, uno por línea; si hay más, cuántos más. */
export const PENDIENTES_EN_EL_AVISO = 4;

/**
 * Lo del día que sigue tu despertar (reescrito el 18/11/2026, sin mandar): el título dice lo que importa (la deuda,
 * la hora del periodo, cuánto falta) y el cuerpo, el detalle y el porqué. Sin desayuno, cada comida dice en el título
 * cuánto le toca; sin números, es la hora de esa comida.
 */
function textoDelDespertar(d: DelDespertar, h: ParaElTexto): { titulo: string; texto: string } {
  const de = (clave: string, valores?: Record<string, string | number>) => h.t(`${DESPERTAR}.${clave}`, valores);
  switch (d.que) {
    case 'deuda': {
      // Moss todavía no sabe cómo fue la noche (27/11/2026): la de ayer, si se sabe, y que al abrirla se suma la de anoche.
      if (d.ahora === null) {
        const forma = d.antes === null ? 'despues' : d.antes === 0 ? 'ayerSin' : 'ayer';
        return { titulo: de('deuda.titulos.sinLaNoche'), texto: de(`deuda.sinLaNoche.${forma}`, { deuda: h.duracion(d.antes ?? 0) }) };
      }
      // El título dice si bajó o subió (lo pediste el 25/11/2026); el cuerpo, en cuánto quedó y cuánto cambió.
      const forma = d.ahora === 0 ? (d.antes ? 'cero' : 'sin') : d.antes === null ? 'es' : d.ahora < d.antes ? 'bajo' : d.ahora > d.antes ? 'subio' : 'igual';
      const valores = { deuda: h.duracion(d.ahora), cambio: h.duracion(Math.abs(d.ahora - (d.antes ?? 0))) };
      return { titulo: de(`deuda.titulos.${forma}`, valores), texto: de(`deuda.${forma}`, valores) };
    }
    case 'desayuno':
      return { titulo: de('desayuno.titulo'), texto: de('desayuno.texto') };
    case 'comida': {
      // «al almuerzo, a la merienda y a la cena»
      const nombres = d.van.map((c) => de(`a.${c}`));
      const lista = nombres.length < 2 ? nombres[0] : de('y', { a: nombres.slice(0, -1).join(', '), b: nombres[nombres.length - 1] });
      return { titulo: d.kcal ? de(`comida.titulo.${d.comida}`, { kcal: d.kcal }) : h.t(`recordatorios.horario.${d.comida}`), texto: de('comida.texto', { lista }) };
    }
    // La noche (lo pediste el 27/11/2026): el dato en el título (cuándo empieza tu periodo o, sin periodo, tu hora de
    // acostarte) y una sugerencia corta en el cuerpo.
    case 'melatonina':
      return { titulo: de(`melatonina.${esALaUna(d.desde) ? 'tituloALaUna' : 'titulo'}`, { hora: horaDeReloj(d.desde) }), texto: de(d.entrenaste ? 'entrenaste' : 'melatonina.texto') };
    case 'acostarte':
      return { titulo: de(`acostarte.${esALaUna(d.cama) ? 'tituloALaUna' : 'titulo'}`, { hora: horaDeReloj(d.cama) }), texto: de(d.entrenaste ? 'entrenaste' : 'acostarte.texto') };
    case 'revoluciones':
      return { titulo: de('revoluciones.titulo'), texto: de('revoluciones.texto', { desde: horaDeReloj(d.desde), cama: horaDeReloj(d.cama) }) };
    case 'descarga':
      return { titulo: de('descarga.titulo'), texto: de('descarga.texto') };
    case 'pendientes': {
      const lineas = d.lista.slice(0, PENDIENTES_EN_EL_AVISO).map((p) => `· ${p}`);
      if (d.lista.length > PENDIENTES_EN_EL_AVISO) lineas.push(de('pendientes.mas', { n: d.lista.length - PENDIENTES_EN_EL_AVISO }));
      return { titulo: de('pendientes.titulo'), texto: lineas.join('\n') };
    }
    default:
      return { titulo: de(`${d.que}.titulo`), texto: de(`${d.que}.texto`, { cama: horaDeReloj(d.cama) }) };
  }
}

/** Los avisos que van en dos partes, el título con lo que importa y el cuerpo con el detalle; los demás, null. */
function enDosPartes(a: Aviso, h: ParaElTexto): { titulo: string; texto: string } | null {
  if (a.despertar) return textoDelDespertar(a.despertar, h);
  if (a.conviene) return textoDeLoQueConviene(a.conviene, h);
  if (a.tipo === 'dormir') return textoDeAcostarte(a, h);
  if (a.tipo === 'pesarse') {
    const de = (clave: string) => h.t(`recordatorios.pesarte.${clave}`);
    return a.control ? { titulo: de('tituloControl'), texto: de('textoControl') } : { titulo: de('titulo'), texto: de('texto') };
  }
  return null;
}

/**
 * El título de un aviso: lo de la noche, lo de la mañana y lo que conviene dicen ahí lo que importa; el horario, las
 * comidas sin anotar, lo que falta y los hábitos llevan el nombre de la app.
 */
export function tituloDelAviso(n: Notificacion, h: ParaElTexto): string {
  return enDosPartes(n.aviso, h)?.titulo ?? 'Moss';
}

/** Lo que dice un aviso: una sola cosa, sin culpa. */
export function textoDelAviso(n: Notificacion, h: ParaElTexto): string {
  const a = n.aviso;
  const dos = enDosPartes(a, h);
  if (dos) return dos.texto;
  if (a.tipo === 'horario' && a.comida) {
    const hora = h.t(`recordatorios.horario.${a.comida}`);
    const plan = h.plan(n.dia, a.comida);
    return plan ? h.t('recordatorios.conPlan', { hora, plan }) : hora;
  }
  if (a.tipo === 'comida' && a.comida) return h.t(`recordatorios.sinAnotar.${a.comida}`);
  if (a.tipo === 'falta' && a.falta) return textoDeLoQueFalta(a.falta, h);
  return a.mensaje || (a.habito ? h.habito(a.habito) : '');
}

/**
 * El aviso con que llega un hábito nuevo de los primeros (Sugeridos), a la hora en que más ayuda: lo
 * de la noche antes de dormirse, meditar al despertarse, los pasos y el agua a la tarde si todavía
 * faltan (un hábito hecho no avisa). Dormir va con el aviso de la hora de dormir; lo de la comida,
 * con el horario de comidas. Se cambia o se saca en el editor del hábito.
 */
export function avisoDeFabrica(fuente: Fuente, nombre?: 'leer' | 'escribir' | 'entrenar'): Cuando | null {
  if (fuente.tipo === 'salud') {
    if (fuente.dato === 'mindfulness') return { tipo: 'despertar', despues: 15 };
    if (fuente.dato === 'pasos') return { tipo: 'hora', minutos: 18 * 60 };
    if (fuente.dato === 'agua') return { tipo: 'hora', minutos: 16 * 60 };
    return null;
  }
  if (fuente.tipo !== 'manual') return null;
  if (nombre === 'leer') return { tipo: 'dormir', antes: 45 };
  if (nombre === 'escribir') return { tipo: 'dormir', antes: 30 };
  if (nombre === 'entrenar') return { tipo: 'hora', minutos: 17 * 60 + 30 };
  return null;
}

/**
 * Cuándo suena en el reloj: lo de la noche pasa de 1440 y cae al día siguiente (1455 son las 0:15).
 * Es hora de reloj, sin zona: el teléfono la programa con new Date(año, mes − 1, día, hora, minuto),
 * y un cambio de hora no la corre.
 */
export function cuandoSuena(dia: ClaveDia, minutos: number): { dia: ClaveDia; hora: number; minuto: number } {
  const dias = Math.floor(minutos / DIA);
  const resto = minutos - dias * DIA;
  return { dia: sumarDias(dia, dias), hora: Math.floor(resto / 60), minuto: resto % 60 };
}
