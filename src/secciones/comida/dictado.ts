// Decir la comida en voz alta: el reconocimiento de voz de Apple, sin costo, con
// expo-speech-recognition. Se pide en el teléfono (requiresOnDeviceRecognition), que iOS cumple cuando
// el idioma tiene su modelo ahí; si no, lo reconoce Apple. Moss no guarda el audio. Si el idioma no se
// reconoce, queda el micrófono del teclado, que hace lo mismo.

import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Platform } from 'react-native';

import { idioma, t } from '@/textos';
import { region } from './datos';

/** iOS pregunta por el micrófono una sola vez: si ya se dijo que no, la única salida es Ajustes. */
function ofrecerAjustes() {
  Alert.alert(t('comida.decir.titulo'), t('comida.decir.error.permiso'), [
    { text: t('comun.cancelar'), style: 'cancel' },
    { text: t('comida.escaner.abrirAjustes'), onPress: () => { Linking.openSettings().catch(() => {}); } },
  ]);
}

export type ErrorDelDictado = 'permiso' | 'idioma' | 'otro';

/** Sin la variante del país, la más parecida: para el Río de la Plata, la de América Latina. */
const PARECIDOS: Record<'es' | 'en', readonly string[]> = { es: ['es-419', 'es-US', 'es-MX', 'es-CL', 'es-CO', 'es-ES'], en: ['en-US', 'en-GB', 'en-AU', 'en-CA'] };

async function idiomaDelDictado(): Promise<string | null> {
  const lengua = idioma();
  const pais = region();
  const { locales } = await ExpoSpeechRecognitionModule.getSupportedLocales({});
  const exacta = pais ? `${lengua}-${pais}` : null;
  if (exacta && locales.includes(exacta)) return exacta;
  return PARECIDOS[lengua].find((x) => locales.includes(x)) ?? locales.find((x) => x.startsWith(`${lengua}-`)) ?? null;
}

/**
 * Si hay reconocimiento de voz: en el iPhone, sí; en la web de prueba, no. No con
 * isRecognitionAvailable, que mira el idioma del teléfono: «es-UY» no tiene reconocedor aunque
 * «es-419» sí. El idioma se elige al empezar (idiomaDelDictado) y, sin ninguno, se dice.
 */
export function hayDictado(): boolean {
  return Platform.OS === 'ios';
}

/**
 * Cuánto se espera sin palabras nuevas antes de dejar de escuchar (lo pediste el 30/11/2026: anotando todo el día junto
 * hay que pensar qué más comiste). Al empezar, un rato más. Lo corta Moss y no iOS: desde iOS 18, en la escucha corta,
 * cualquier pausa la termina.
 */
export const SILENCIO_MS = 3000;
export const ANTES_DE_HABLAR_MS = 8000;
/** Con la tele o gente hablando siempre hay palabras nuevas: igual para acá. */
export const TOPE_MS = 3 * 60_000;
/** Después de una pausa así, lo que llega puede ser el texto vuelto a empezar (esOtroTramo). */
export const PAUSA_MS = 1000;
/** Si iOS no avisa que terminó, se puede volver a tocar. */
const ESPERA_EL_FIN_MS = 2000;
/** Lo que tarda en arrancar la escucha que quedó pedida al cerrar. */
const ARRANCA_MS = 1500;

const soloPalabras = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const NUMERO = '(?:\\d+(?:[.,]\\d+)?|medi[oa]|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|quince|veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien(?:to)?|(?:dos|tres|cuatro|seis|sete|ocho|nove)cient[oa]s|quinient[oa]s|half|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|fifty|hundred)';
const ARTICULO = '(?:un|una|uno|unos|unas|a|an|one|some)';
/** Con esto al final o al principio de un tramo, la pausa cortó la frase al medio: «200 gramos de… pollo». */
const SIGUE = /(?:^|\s)(?:de|del|con|sin|y|e|o|en|a|al|el|la|los|las|un|una|unos|unas|of|with|without|and|or|in|the|an)$/iu;
const VIENE = /^(?:de|del|con|sin|of|with|without|gramos?|grams?)(?![\p{L}])/iu;
/** Se corrige («no, tres»), como lo entiende frase.ts: con un punto en el medio no lo entendería. */
const CORRIGE = new RegExp(`^(?:(?:no|digo|perd[oó]n|mejor|i mean|sorry)(?![\\p{L}])[\\s,]*)+(?:(?:eran?|fueron|son|it was|they were)\\s+)?(?:${NUMERO}|${ARTICULO})(?![\\p{L}])`, 'iu');
/** Se quedó en la cantidad («dos… huevos»), si lo que sigue no trae la suya. */
const QUEDO_EN_NUMERO = new RegExp(`(?:^|\\s)${NUMERO}$`, 'iu');
/** Salvo que ese número ya sea de algo: «una pizza y media», «galletitas, cinco», «a las 2», «tipo 9». */
const YA_TIENE_LO_SUYO = new RegExp(`(?:(?:^|\\s)(?:y|and an?)\\s+(?:medi[oa]|half)|,\\s*${NUMERO}|(?:^|\\s)(?:(?:a|sobre|hacia|de) las?|tipo|at|around)\\s+\\S+)$`, 'iu');
const TRAE_CANTIDAD = new RegExp(`^(?:${NUMERO}|${ARTICULO})(?![\\p{L}])`, 'iu');

/**
 * Un tramo después del otro. Si la frase se cortó al medio, sin el punto que pone iOS: separaría los gramos de lo suyo.
 * Si no, con una coma cuando iOS no puso nada: «arroz» y «pollo» se leerían como una sola cosa.
 */
function juntar(a: string, b: string): string {
  if (!a || !b) return a || b;
  const sinPunto = a.replace(/[.,;…]+$/u, '');
  const cortada = SIGUE.test(sinPunto) || VIENE.test(b) || CORRIGE.test(b)
    || (QUEDO_EN_NUMERO.test(sinPunto) && !YA_TIENE_LO_SUYO.test(sinPunto) && !TRAE_CANTIDAD.test(b));
  return `${cortada ? sinPunto : /[.,;:…!?]$/u.test(a) ? a : `${a},`} ${b}`;
}

const SIN_CONTENIDO = new RegExp(`^(?:${NUMERO}|${ARTICULO}|g|gr|gramos?|grams?|ml|mililitros?|milliliters?|de|del|con|sin|y|e|o|en|al|el|la|los|las|of|with|without|and|or|in|the)$`, 'iu');
const sinTildes = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');
/** La misma palabra o la misma corregida: «cafe» y «café», «huevo» y «huevos». */
function sonLaMisma(x: string, y: string): boolean {
  const [corta, larga] = [sinTildes(x), sinTildes(y)].sort((p, q) => p.length - q.length);
  return corta === larga || (corta.length >= 4 && larga.startsWith(corta));
}
/**
 * Si lo que llega después de una pausa es otro tramo, y no el mismo corregido o más largo. Con el reconocimiento en el
 * teléfono, iOS a veces vuelve a empezar el texto sin avisar que cerró lo de antes, que se perdía. Es otro si se achicó
 * a la mitad, salvo que sea su comienzo (iOS a veces recorta el final), o si perdió casi todo lo que decía. Los
 * números, las unidades y los artículos no cuentan, y una palabra corregida es la misma: iOS los corrige («dos» por «2»,
 * «cafe» por «café»), y tomarlo como otro repetiría la comida. Si solo había de esas («en el», «y media»), es el mismo si
 * empieza igual o sigue con una cantidad.
 */
export function esOtroTramo(antes: string, llega: string): boolean {
  const a = soloPalabras(antes).split(' ');
  const b = soloPalabras(llega).split(' ');
  if (b.length > 1 && `${a.join(' ')} `.startsWith(`${b.join(' ')} `)) return false;
  if (b.length * 2 <= a.length) return true;
  const dicen = a.filter((x) => !SIN_CONTENIDO.test(x));
  if (!dicen.length) return a[0] !== b[0] && !TRAE_CANTIDAD.test(b[0]);
  return dicen.filter((x) => b.some((y) => sonLaMisma(x, y))).length * 2 < dicen.length;
}

/** Lo dicho: los tramos que iOS ya cerró y el que sigue abierto. */
export type Dicho = { cerrado: string; abierto: string };
export const textoDicho = (d: Dicho) => juntar(d.cerrado, d.abierto);

/**
 * Suma lo que llega. En la escucha larga, desde iOS 18 cada pausa cierra un tramo y el siguiente llega solo, sin lo de
 * antes; hasta iOS 17 casi siempre llega todo. Después de una pausa (`trasPausa`), el texto puede volver a empezar sin
 * que iOS cierre lo de antes: se cierra acá. Al parar, iOS puede mandar otra vez el último tramo o todo junto, sin nada
 * abierto: eso no se repite. Lo que llega vacío no borra lo dicho.
 */
export function sumarLoDicho(d: Dicho, llega: string, esFinal: boolean, trasPausa = false): Dicho {
  const texto = llega.trim();
  if (!texto) return esFinal ? { cerrado: textoDicho(d), abierto: '' } : d;
  if (trasPausa && d.abierto && esOtroTramo(d.abierto, texto)) d = { cerrado: textoDicho(d), abierto: '' };
  if (!esFinal) return { ...d, abierto: texto };
  if (!d.abierto && d.cerrado) {
    const antes = soloPalabras(d.cerrado), nuevo = soloPalabras(texto);
    if (` ${antes}`.endsWith(` ${nuevo}`)) return d;
    if (`${nuevo} `.startsWith(`${antes} `)) return { cerrado: texto, abierto: '' };
  }
  return { cerrado: juntar(d.cerrado, texto), abierto: '' };
}

/** Cuántas palabras de contexto se le pasan a iOS. */
const CONTEXTO = 100;

/** Cuántas veces se le pidió a iOS que escuche. */
let pedidosAIos = 0;

function cortar() {
  try {
    ExpoSpeechRecognitionModule.abort();
  } catch {
    // Ya había terminado.
  }
}

/**
 * Las palabras que ayudan a reconocer los nombres: lo que la persona suele comer y lo que guardó, intercaladas y sin
 * repetir. Con muchas cosas guardadas, lo de todos los días sigue entrando en las que acepta iOS.
 */
export function contextoDelDictado(suele: readonly string[], guardado: readonly string[]): string[] {
  const vistas = new Set<string>();
  const lista: string[] = [];
  for (let i = 0; i < Math.max(suele.length, guardado.length) && lista.length < CONTEXTO; i++) {
    for (const nombre of [suele[i], guardado[i]]) {
      const clave = nombre?.trim().toLowerCase();
      if (!clave || vistas.has(clave) || lista.length >= CONTEXTO) continue;
      vistas.add(clave);
      lista.push(nombre);
    }
  }
  return lista;
}

/**
 * Escuchar: el texto llega mientras se habla (`alTexto`) y, al terminar, entero (`alTerminar`). Para
 * solo con un silencio (SILENCIO_MS) o a los tres minutos (TOPE_MS), o con `parar`. Las palabras de `contexto` (lo que la persona suele comer)
 * ayudan a reconocer los nombres de acá. `escuchando` ya es verdadero mientras arranca (lo pediste el
 * 27/11/2026: el micrófono no se ve apagado un instante antes de prenderse); con `alAbrir`, desde el
 * primer cuadro, para la pantalla que abre escuchando. Si no arranca, vuelve a apagado con su `error`.
 */
export function useDictado(op: { alTexto: (texto: string) => void; alTerminar: (texto: string) => void; alAbrir?: boolean }) {
  const [escuchando, setEscuchando] = useState(false);
  // Desde que se pide hasta que iOS avisa que empezó: el permiso, el idioma y el audio tardan un momento.
  const [arrancando, setArrancando] = useState(!!op.alAbrir);
  const [error, setError] = useState<ErrorDelDictado | null>(null);
  const dicho = useRef<Dicho>({ cerrado: '', abierto: '' });
  // Cuándo llegaron las últimas palabras nuevas.
  const ultimas = useRef(0);
  // El silencio que se espera antes de parar, y el tope.
  const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tope = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // El pedido que ya se mandó a parar y todavía no terminó.
  const parando = useRef(0);
  const dejarDeEsperar = () => {
    clearTimeout(reloj.current);
    clearTimeout(tope.current);
  };
  const esperar = (ms: number) => {
    clearTimeout(reloj.current);
    reloj.current = setTimeout(parar, ms);
  };
  // Cada pedido de escuchar, con su número: parar o cerrar deja sin efecto al que todavía está arrancando.
  const pedido = useRef(0);
  // El último pedido que llegó a iOS y el que iOS empezó a escuchar. Los eventos de iOS no dicen de qué pedido son:
  // solo tocan el de ahora si es el que llegó (y empezó); un «end» viejo que llega tarde no lo apaga.
  const enviado = useRef(0);
  const empezado = useRef(0);
  // Hay algo mandado a iOS que no terminó: si se cierra, el micrófono se apaga y no queda escuchando de fondo.
  const vivo = useRef(false);
  useEffect(() => {
    const mandado = vivo;
    const elPedido = pedido;
    const elEmpezado = empezado;
    const relojes = [reloj, tope];
    return () => {
      for (const r of relojes) clearTimeout(r.current);
      elPedido.current += 1;
      if (!mandado.current) return;
      cortar();
      // Si iOS todavía no avisó que empezó, el corte puede llegarle antes que el arranque, que espera el permiso, y
      // quedaría escuchando. Se repite cuando ya arrancó, salvo que se haya pedido otra escucha.
      const mio = pedidosAIos;
      if (!elEmpezado.current) setTimeout(() => {
        if (mio === pedidosAIos) cortar();
      }, ARRANCA_MS);
    };
  }, []);
  /** Los eventos de iOS no dicen de qué pedido son: cuentan solo si el de ahora es el que empezó. */
  const esElDeAhora = () => empezado.current > 0 && empezado.current === pedido.current;

  useSpeechRecognitionEvent('start', () => {
    // De un pedido que se paró o se reemplazó mientras arrancaba, o de la hoja de antes: se corta.
    if (!pedido.current || enviado.current !== pedido.current) return cortar();
    empezado.current = pedido.current;
    // También si el «end» de uno anterior lo había apagado: hay algo escuchando.
    vivo.current = true;
    ultimas.current = Date.now();
    setArrancando(false);
    setEscuchando(true);
    esperar(ANTES_DE_HABLAR_MS);
    clearTimeout(tope.current);
    tope.current = setTimeout(parar, TOPE_MS);
  });
  useSpeechRecognitionEvent('result', (ev) => {
    if (!esElDeAhora()) return;
    const antes = textoDicho(dicho.current);
    dicho.current = sumarLoDicho(dicho.current, ev.results[0]?.transcript ?? '', ev.isFinal, Date.now() - ultimas.current >= PAUSA_MS);
    const texto = textoDicho(dicho.current);
    if (texto === antes) return;
    // Los puntos y las mayúsculas que iOS pone al cerrar un tramo no son palabras nuevas. Ya parando, solo se espera el fin.
    if (soloPalabras(texto) !== soloPalabras(antes)) {
      ultimas.current = Date.now();
      if (parando.current !== pedido.current) esperar(SILENCIO_MS);
    }
    op.alTexto(texto);
  });
  useSpeechRecognitionEvent('end', () => {
    // De un pedido viejo, del que se paró mientras arrancaba o del stop() de iOS quieto: no toca el de ahora, y lo
    // de la vez anterior no vuelve.
    if (!esElDeAhora()) return;
    dejarDeEsperar();
    empezado.current = 0;
    vivo.current = false;
    setArrancando(false);
    setEscuchando(false);
    op.alTerminar(textoDicho(dicho.current));
  });
  useSpeechRecognitionEvent('error', (ev) => {
    // «Aborted» es de un abort de acá; y el error de un pedido viejo no apaga el de ahora.
    if (ev.error === 'aborted' || enviado.current !== pedido.current) return;
    dejarDeEsperar();
    vivo.current = false;
    setArrancando(false);
    setEscuchando(false);
    // Sin hablar no es un error: solo no hay nada. Y con algo dicho (una llamada la cortó), eso llega con el «end».
    if (ev.error === 'no-speech' || (esElDeAhora() && textoDicho(dicho.current))) return;
    setError(ev.error === 'not-allowed' ? 'permiso' : ev.error === 'language-not-supported' || ev.error === 'service-not-allowed' ? 'idioma' : 'otro');
  });

  const empezar = async (contexto: readonly string[]) => {
    const mio = ++pedido.current;
    // Cada pedido empieza de cero.
    dejarDeEsperar();
    dicho.current = { cerrado: '', abierto: '' };
    /** No arrancó: vuelve a apagado, con su mensaje. Si ya se pidió otra cosa, no toca nada. */
    const dejar = (porQue: ErrorDelDictado) => {
      if (mio !== pedido.current) return;
      setArrancando(false);
      setError(porQue);
    };
    setError(null);
    setArrancando(true);
    try {
      // Si recién se le dijo que no a la pregunta de iOS, alcanza con el texto del panel; si ya se había
      // dicho antes, iOS no vuelve a preguntar y se ofrece ir a Ajustes.
      const antes = await ExpoSpeechRecognitionModule.getPermissionsAsync();
      const permiso = antes.granted ? antes : await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permiso.granted) {
        if (!antes.canAskAgain) ofrecerAjustes();
        return dejar('permiso');
      }
      const lang = await idiomaDelDictado();
      if (!lang) return dejar('idioma');
      // Se tocó de nuevo, o se cerró, mientras arrancaba.
      if (mio !== pedido.current) return;
      // Desde acá hay algo que apagar si se cierra, aunque iOS todavía no haya avisado que empezó.
      vivo.current = true;
      enviado.current = mio;
      pedidosAIos += 1;
      ExpoSpeechRecognitionModule.start({
        lang,
        interimResults: true,
        // Escucha hasta que Moss la para (SILENCIO_MS).
        continuous: true,
        // Solo en el teléfono: el audio no sale de ahí.
        requiresOnDeviceRecognition: true,
        addsPunctuation: true,
        contextualStrings: contexto.slice(0, CONTEXTO),
        iosTaskHint: 'dictation',
      });
    } catch {
      if (mio === pedido.current) vivo.current = false;
      dejar('otro');
    }
  };
  function parar() {
    // Pararlo dos veces cancelaría lo último que iOS está por mandar.
    if (esElDeAhora() && parando.current === pedido.current) return;
    dejarDeEsperar();
    // Mientras arranca, se deja sin efecto; si ya escucha, se para y llega lo dicho.
    if (!esElDeAhora()) pedido.current += 1;
    else {
      parando.current = pedido.current;
      reloj.current = setTimeout(() => { parando.current = 0; }, ESPERA_EL_FIN_MS);
    }
    setArrancando(false);
    try {
      ExpoSpeechRecognitionModule.stop();
    } catch {
      setEscuchando(false);
    }
  }
  return { escuchando: escuchando || arrancando, error, empezar, parar };
}
