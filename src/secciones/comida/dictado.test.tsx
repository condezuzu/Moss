// El micrófono de «Decir lo que comí» (lo pediste el 27/11/2026): encendido desde que se pide, sin un
// instante apagado antes de prenderse, y de vuelta apagado si no arranca. El reconocimiento de voz de
// iOS, de mentira: cada evento se dispara a mano.

import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { createRoot, type Root } from 'test-renderer';

import { leerFrase } from '@/comida/frase';
import { ANTES_DE_HABLAR_MS, contextoDelDictado, SILENCIO_MS, sumarLoDicho, textoDicho, useDictado, type Dicho } from './dictado';

type Oyente = (ev?: unknown) => void;
const mockOyentes: Record<string, Oyente> = {};
const mockModulo = {
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getSupportedLocales: jest.fn(async () => ({ locales: ['es-419', 'en-US'] })),
  start: jest.fn(),
  stop: jest.fn(),
  abort: jest.fn(),
};
// Con un getter: jest.mock sube arriba de todo, antes de que exista mockModulo.
jest.mock('expo-speech-recognition', () => ({
  get ExpoSpeechRecognitionModule() { return mockModulo; },
  useSpeechRecognitionEvent: (nombre: string, oyente: Oyente) => { mockOyentes[nombre] = oyente; },
}));
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageTag: 'es-UY', regionCode: 'UY' }] }));
jest.mock('./datos', () => ({ region: () => 'UY' }));

type Dictado = ReturnType<typeof useDictado>;
function Prueba({ alAbrir, ver }: { alAbrir?: boolean; ver: (d: Dictado) => void }) {
  ver(useDictado({ alTexto: () => {}, alTerminar, alAbrir }));
  return null;
}
const alTerminar = jest.fn();

/** Cada cuadro, con el micrófono encendido o apagado. */
let cuadros: boolean[] = [];
let d: Dictado;
let raiz: Root | undefined;
async function abrir(alAbrir?: boolean) {
  cuadros = [];
  const nueva = createRoot();
  raiz = nueva;
  await act(async () => nueva.render(<Prueba alAbrir={alAbrir} ver={(x) => { d = x; cuadros.push(x.escuchando); }} />));
}
/** Lo que iOS tarda: el permiso y los idiomas. */
const esperarAIos = () => act(async () => {});

// Cerrada, no queda nada esperando el silencio.
afterEach(async () => {
  await act(async () => raiz?.unmount());
});

beforeEach(() => {
  jest.clearAllMocks();
  mockModulo.getPermissionsAsync.mockImplementation(async () => ({ granted: true, canAskAgain: true }));
  mockModulo.requestPermissionsAsync.mockImplementation(async () => ({ granted: true, canAskAgain: true }));
});

describe('el micrófono no se ve apagado un instante antes de prenderse', () => {
  it('la pantalla que abre escuchando lo muestra encendido desde el primer cuadro', async () => {
    await abrir(true);
    expect(cuadros[0]).toBe(true);
    act(() => { void d.empezar([]); });
    await esperarAIos();
    expect(mockModulo.start).toHaveBeenCalledTimes(1);
    act(() => mockOyentes.start());
    expect(cuadros).not.toContain(false);
    act(() => mockOyentes.end());
    expect(d.escuchando).toBe(false);
    expect(alTerminar).toHaveBeenCalledWith('');
  });

  it('al tocarlo, encendido en el mismo toque, mientras iOS arranca y escuchando', async () => {
    await abrir();
    expect(d.escuchando).toBe(false);
    act(() => { void d.empezar([]); });
    expect(d.escuchando).toBe(true);
    const desde = cuadros.length - 1;
    await esperarAIos();
    act(() => mockOyentes.start());
    expect(cuadros.slice(desde)).not.toContain(false);
  });

  it('sin permiso, vuelve a apagado con su mensaje', async () => {
    mockModulo.getPermissionsAsync.mockImplementation(async () => ({ granted: false, canAskAgain: true }));
    mockModulo.requestPermissionsAsync.mockImplementation(async () => ({ granted: false, canAskAgain: true }));
    await abrir(true);
    act(() => { void d.empezar([]); });
    await esperarAIos();
    expect([d.escuchando, d.error]).toEqual([false, 'permiso']);
    expect(mockModulo.start).not.toHaveBeenCalled();
  });

  it('con un error de iOS, apagado con su mensaje; sin hablar, apagado sin mensaje', async () => {
    await abrir(true);
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => mockOyentes.error({ error: 'no-speech' }));
    expect([d.escuchando, d.error]).toEqual([false, null]);
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => mockOyentes.error({ error: 'network' }));
    expect([d.escuchando, d.error]).toEqual([false, 'otro']);
  });

  it('parado mientras arranca, no se prende aunque iOS avise después que empezó', async () => {
    await abrir();
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => d.parar());
    expect(d.escuchando).toBe(false);
    act(() => mockOyentes.start());
    expect(d.escuchando).toBe(false);
    expect(mockModulo.abort).toHaveBeenCalledTimes(1);
  });

  it('cerrado mientras pide el permiso, no llega a escuchar', async () => {
    await abrir(true);
    act(() => { void d.empezar([]); });
    await act(async () => raiz?.unmount());
    await esperarAIos();
    expect(mockModulo.start).not.toHaveBeenCalled();
  });

  it('parado mientras arranca, el «end» de iOS no vuelve a traer lo dicho la vez anterior', async () => {
    await abrir();
    // Una vez entera: se habla y termina.
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => mockOyentes.start());
    act(() => mockOyentes.result({ results: [{ transcript: 'dos huevos' }] }));
    act(() => mockOyentes.end());
    expect(alTerminar).toHaveBeenLastCalledWith('dos huevos');
    alTerminar.mockClear();
    // Se toca otra vez y se para mientras pide el permiso: iOS manda «end» sin haber empezado.
    act(() => { void d.empezar([]); });
    act(() => d.parar());
    act(() => mockOyentes.end());
    await esperarAIos();
    // También si el pedido ya había llegado a iOS.
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => d.parar());
    act(() => mockOyentes.end());
    expect(alTerminar).not.toHaveBeenCalled();
    // La vez siguiente empieza de cero.
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => mockOyentes.start());
    act(() => mockOyentes.end());
    expect(alTerminar).toHaveBeenLastCalledWith('');
  });

  it('un «end» viejo que llega después de volver a tocar no apaga el pedido nuevo, y al cerrar se corta', async () => {
    await abrir();
    // Se toca, el pedido llega a iOS y se para antes de que empiece.
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => d.parar());
    // Se vuelve a tocar: el pedido nuevo también llega a iOS.
    act(() => { void d.empezar([]); });
    await esperarAIos();
    expect(mockModulo.start).toHaveBeenCalledTimes(2);
    // Recién ahora llega el «end» del primero: el segundo sigue encendido, sin terminar nada.
    act(() => mockOyentes.end());
    expect(d.escuchando).toBe(true);
    expect(alTerminar).not.toHaveBeenCalled();
    // Y al cerrar, se corta lo que quedó en iOS.
    await act(async () => raiz?.unmount());
    expect(mockModulo.abort).toHaveBeenCalled();
  });

  it('parado mientras escucha, llega lo dicho', async () => {
    await abrir();
    act(() => { void d.empezar([]); });
    await esperarAIos();
    act(() => mockOyentes.start());
    act(() => mockOyentes.result({ results: [{ transcript: 'una banana' }] }));
    act(() => d.parar());
    expect(mockModulo.stop).toHaveBeenCalled();
    act(() => mockOyentes.end());
    expect([d.escuchando, alTerminar.mock.calls.at(-1)]).toEqual([false, ['una banana']]);
  });
});

describe('da tiempo para pensar (lo pediste el 30/11/2026)', () => {
  const llega = (texto: string, isFinal = false) => act(() => mockOyentes.result({ results: texto ? [{ transcript: texto }] : [], isFinal }));
  const pasan = (ms: number) => act(() => { jest.advanceTimersByTime(ms); });
  async function escuchando() {
    await abrir();
    act(() => { void d.empezar([]); });
    await esperarAIos();
    jest.useFakeTimers();
    act(() => mockOyentes.start());
  }
  afterEach(() => { jest.useRealTimers(); });

  it('una pausa corta no la termina, y cada palabra nueva vuelve a dar los 3 segundos', async () => {
    await escuchando();
    expect(mockModulo.start).toHaveBeenCalledWith(expect.objectContaining({ continuous: true }));
    llega('dos huevos');
    pasan(SILENCIO_MS - 100);
    llega('dos huevos y una tostada');
    pasan(SILENCIO_MS - 100);
    expect(mockModulo.stop).not.toHaveBeenCalled();
    pasan(200);
    expect(mockModulo.stop).toHaveBeenCalledTimes(1);
  });

  it('al empezar espera más, por si todavía no sabe por dónde arrancar', async () => {
    await escuchando();
    pasan(ANTES_DE_HABLAR_MS - 100);
    expect(mockModulo.stop).not.toHaveBeenCalled();
    pasan(200);
    expect(mockModulo.stop).toHaveBeenCalledTimes(1);
  });

  it('el punto que iOS pone al cerrar un tramo no alarga la espera', async () => {
    await escuchando();
    llega('dos huevos');
    pasan(SILENCIO_MS - 500);
    llega('Dos huevos.', true);
    pasan(600);
    expect(mockModulo.stop).toHaveBeenCalledTimes(1);
  });

  it('desde iOS 18, cada tramo se suma a lo de antes y al terminar llega todo', async () => {
    await escuchando();
    llega('dos huevos');
    llega('Dos huevos.', true);
    llega(' una tostada');
    llega(' Una tostada.', true);
    llega('', true);
    act(() => mockOyentes.end());
    expect(alTerminar).toHaveBeenLastCalledWith('Dos huevos. Una tostada.');
    // Ya terminó: el silencio no vuelve a pararla.
    pasan(ANTES_DE_HABLAR_MS * 2);
    expect(mockModulo.stop).not.toHaveBeenCalled();
  });

  it('la vez siguiente empieza de cero, y al cerrar no queda esperando', async () => {
    await escuchando();
    llega('un café', true);
    act(() => mockOyentes.end());
    jest.useRealTimers();
    act(() => { void d.empezar([]); });
    await esperarAIos();
    jest.useFakeTimers();
    act(() => mockOyentes.start());
    llega('un té');
    await act(async () => raiz?.unmount());
    pasan(ANTES_DE_HABLAR_MS * 2);
    expect(mockModulo.stop).not.toHaveBeenCalled();
    expect(alTerminar.mock.calls).toEqual([['un café']]);
  });
});

describe('juntar los tramos', () => {
  const todo = (...llegan: [string, boolean][]) => textoDicho(llegan.reduce<Dicho>((x, [texto, final]) => sumarLoDicho(x, texto, final), { cerrado: '', abierto: '' }));
  it('hasta iOS 17 llega siempre todo: no se repite', () => {
    expect(todo(['dos', false], ['dos huevos', false], ['dos huevos y café', false], ['Dos huevos y café.', true])).toBe('Dos huevos y café.');
  });
  it('si al parar iOS manda otra vez el último tramo, o todo junto, no se repite', () => {
    const dos: [string, boolean][] = [['dos huevos', false], ['Dos huevos.', true], [' un café', false], [' Un café.', true]];
    expect(todo(...dos, ['Un café', true])).toBe('Dos huevos. Un café.');
    expect(todo(...dos, ['Dos huevos. Un café.', true])).toBe('Dos huevos. Un café.');
  });
  it('lo mismo dicho dos veces, cada una en su tramo, sí cuenta dos veces', () => {
    expect(todo(['un café', false], ['Un café.', true], [' un café', false], [' Un café.', true])).toBe('Un café. Un café.');
  });
  it('un tramo que solo termina parecido no se confunde con el de antes', () => {
    expect(todo(['pan', true], ['an', true])).toBe('pan an');
  });
  it('si la pausa corta la frase al medio, el punto de iOS no separa las dos mitades', () => {
    expect(todo(['Doscientos gramos de.', true], [' Pollo.', true])).toBe('Doscientos gramos de Pollo.');
    expect(todo(['Doscientos gramos.', true], [' de pollo', false])).toBe('Doscientos gramos de pollo');
    expect(todo(['A cup of.', true], [' Coffee.', true])).toBe('A cup of Coffee.');
    // Entre dos alimentos, el punto queda.
    expect(todo(['Dos huevos.', true], [' Una tostada.', true])).toBe('Dos huevos. Una tostada.');
    // «Helado» no termina en «de»: es la palabra entera.
    expect(todo(['Un helado.', true], [' Un café.', true])).toBe('Un helado. Un café.');
  });
  it('y lo que entiende Moss es una sola cosa, con su cantidad', () => {
    const entiende = (...tramos: string[]) => leerFrase(todo(...tramos.map((x): [string, boolean] => [x, true])), 'es', (b) => b === 'café con leche').dichos.map((x) => [x.cantidad, x.buscado]);
    expect(entiende('Cien gramos de arroz.', ' Doscientos gramos de.', ' Pollo.')).toEqual([[100, 'arroz'], [200, 'pollo']]);
    expect(entiende('Un café con.', ' Leche.')).toEqual([[1, 'café con leche']]);
    expect(entiende('Dos huevos.', ' Una tostada.')).toEqual([[2, 'huevo'], [1, 'tostada']]);
  });
  it('un aviso vacío no borra lo que se estaba diciendo', () => {
    expect(todo(['una manzana', false], ['', false])).toBe('una manzana');
    expect(todo(['una manzana', false], ['', true])).toBe('una manzana');
  });
});

describe('las palabras que ayudan a reconocer los nombres', () => {
  it('lo que suele comer y lo guardado, intercalados y sin repetir: con mucho guardado, lo de todos los días sigue entrando', () => {
    const suele = Array.from({ length: 60 }, (_, i) => `comida ${i}`);
    const guardado = Array.from({ length: 150 }, (_, i) => `guardado ${i}`);
    const contexto = contextoDelDictado(suele, guardado);
    expect(contexto).toHaveLength(100);
    expect(contexto.slice(0, 4)).toEqual(['comida 0', 'guardado 0', 'comida 1', 'guardado 1']);
    expect(contexto).toContain('comida 49');
    expect(contextoDelDictado(['Café', 'Pan'], ['café', 'Mi batido'])).toEqual(['Café', 'Pan', 'Mi batido']);
  });
});
