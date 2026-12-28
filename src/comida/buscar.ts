// El buscador de alimentos, sobre la base del teléfono (assets/alimentos.db, la arma
// herramientas/alimentos.mjs). Mientras se escribe:
// - las palabras con prefijos encuentran lo que empieza igual («pech» → pechuga);
// - los trigramas encuentran lo escrito con errores («frutila» → frutillas).
// El orden: primero el idioma de la app; después, qué tan parecido es a lo escrito, lo curado y el
// nombre de la región; al final, bm25. Lo más usado sube con el premio que pasa quien llama, porque
// el historial es de cada usuario y no está en esta base.
// Los productos de marca van después de lo genérico («leche» es la leche, antes que cada marca), salvo si
// lo escrito nombra la marca: «mostaza» da la mostaza y enseguida el menú de Mostaza, en el orden de la marca.
// Lo que se vende solo en algunos países (los productos de un súper, una cadena regional) va, afuera de ellos,
// después de lo genérico y de lo que sí se vende ahí, y nombrar su marca no lo sube: en México, «mostaza» es
// la mostaza y no el menú de una cadena argentina. Sin el país del teléfono, todo vale igual.
// La galería usa este mismo archivo para ordenar (galeria/construir.mjs): no puede importar nada.

/** Lo justo de expo-sqlite (o de cualquier SQLite) que necesita el buscador. */
export interface BaseDeAlimentos {
  getAllAsync<T>(sql: string, ...parametros: (string | number)[]): Promise<T[]>;
}

export type Idioma = 'es' | 'en';

export type Resultado = {
  id: number;
  /** En el idioma de la app y, en español, con el nombre de la región si tiene uno. */
  nombre: string;
  /** El texto que coincidió: un alias, la descripción de USDA… Sirve para mostrar «Aguacate (palta)». */
  coincide: string;
  /** Lo que coincidió es un nombre de otra región. */
  deOtraRegion?: boolean;
  curado: boolean;
  /** Comparado con una segunda fuente oficial, calculado con ingredientes verificados o con una etiqueta que cierra. */
  verificado?: boolean;
  /** De qué marca es: se muestra si el nombre no la dice. */
  marca?: string;
  /** Por 100 g. */
  kcal: number;
  proteina: number;
  carbohidratos: number;
  grasas: number;
  /** Por 100 g, lo que la base tiene (el sodio, en mg). */
  fibra?: number;
  azucares?: number;
  saturadas?: number;
  sodio?: number;
  alcohol?: number;
  /** La porción de siempre; sin porción, se registra en gramos. */
  porcion: { nombre: string; gramos: number } | null;
  /** Tiene todas las palabras menos una (`casiTodas`): se parece, pero no es lo buscado. */
  parcial?: boolean;
};

export type Opciones = {
  idioma: Idioma;
  /** El país del usuario (UY, MX, ES…), para los nombres de cada región y lo que se vende ahí. */
  region?: string;
  limite?: number;
  /** Lo que suma el uso: más es mejor. Lo calcula quien tiene el historial. */
  premio?: (id: number) => number;
  /** Cuántos, si lo escrito nombra una marca: para ver el menú entero. Sin esto, el mismo límite. */
  limiteDeMarca?: number;
  /** Si con todas las palabras no hay nada, lo que tiene todas menos una: para el buscador, no para entender una frase. */
  casiTodas?: boolean;
};

/**
 * Un nombre o alias que coincidió con lo escrito, con su rango de bm25 (más negativo, mejor). `paises`: dónde se
 * vende (UY, AR…); sin ellos, en todos lados. `variante`: una variante de lo de siempre (alimentos.mjs, «@variantes»).
 */
export type Candidato = {
  alimento: number; idioma: Idioma; region: string | null; principal: number; texto: string; rango: number; aproximado: boolean;
  marca?: string | null; orden?: number | null; paises?: string[] | null; variante?: number | null; parcial?: boolean;
};

/** Si se vende en tu país. Sin saber tu país, o sin países, sí. */
export const seVendeEnTuPais = (c: Pick<Candidato, 'paises'>, op: Pick<Opciones, 'region'>) => !op.region || !c.paises?.length || c.paises.includes(op.region);

/** Lo que pierde una variante: menos que la diferencia entre empezar con la palabra (5) y con otra más larga (10). */
const VARIANTE = 3;

/**
 * Lo que gana el de siempre: más de lo que bm25 separa dos nombres (unos 6 puntos), menos que el premio más grande (10,
 * registros.ts): lo que comes seguido puede quedar arriba de él.
 */
const EL_DE_SIEMPRE = 6;

/** Lo que pierde lo que no se vende en tu país: más que ser de marca (+7) y no estar curado (+8) juntos. */
const FUERA_DE_TU_PAIS = 30;

/** Sin tildes, en minúsculas y con un solo espacio: así se compara lo escrito con los nombres. */
export const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Una palabra sin el plural: «melones» → «melon», «jugos» → «jugo». Las de hasta tres letras quedan («gas», «mes»). */
export const sinPlural = (palabra: string) => (palabra.length > 3 ? palabra.replace(/(?:es|s)$/, '') : palabra);

/** Si dos nombres son el mismo con el singular o el plural cambiado, palabra por palabra: «puré de papa» es «Puré de papas». */
export function igualSalvoPlural(a: string, b: string): boolean {
  const x = normalizar(a).split(' '), y = normalizar(b).split(' ');
  // «tomates» sin plural es «tomat», y «tomate» queda igual: también se prueba sacando solo la s.
  const sinS = (p: string) => (p.length > 3 ? p.replace(/s$/, '') : p);
  return x.length === y.length && x.every((p, i) => p === y[i] || sinPlural(p) === sinPlural(y[i]) || sinS(p) === sinS(y[i]));
}

/** Si una palabra del nombre empieza con lo escrito o con lo escrito sin plural. */
export const empiezaCon = (palabra: string, escrita: string) => palabra.startsWith(escrita) || palabra.startsWith(sinPlural(escrita));

/** Las palabras de lo escrito, cada una como prefijo y también sin plural: «pech melones» → "pech"* AND ("melones"* OR "melon"*). */
export function consultaDePalabras(texto: string): string | null {
  const palabras = normalizar(texto).split(' ').filter(Boolean);
  // El 0 escrito con cifra también es el «zero» y el «cero» de los nombres: «0 sugar yogurt» es el yogur Zero Sugar.
  const prefijo = (p: string) => (p === '0' ? '("0"* OR "zero"* OR "cero"*)' : sinPlural(p) === p ? `"${p}"*` : `("${p}"* OR "${sinPlural(p)}"*)`);
  // FTS5 no junta un paréntesis con lo que sigue sin el AND.
  return palabras.length ? palabras.map(prefijo).join(' AND ') : null;
}

/** Los trigramas de lo escrito, en OR: cuantos más tenga un nombre, más arriba sale. */
export function consultaDeTrigramas(texto: string): string | null {
  const limpio = normalizar(texto);
  const trigramas = new Set<string>();
  for (const palabra of limpio.split(' ')) for (let i = 0; i + 3 <= palabra.length; i++) trigramas.add(palabra.slice(i, i + 3));
  return trigramas.size ? [...trigramas].map((t) => `"${t}"`).join(' OR ') : null;
}

/** El tramo del nombre que más se parece a lo escrito: cuánto, de 0 a 1, y en qué palabra empieza. */
function tramoMasParecido(escrito: string, nombre: string): { parecido: number; palabra: number } {
  const q = normalizar(escrito);
  const palabras = normalizar(nombre).split(' ');
  let mejor = { parecido: 0, palabra: 0 };
  for (let i = 0; i < palabras.length; i++) {
    // Se compara contra el tramo del nombre que empieza en esta palabra, del largo de lo escrito.
    const tramo = palabras.slice(i).join(' ').slice(0, q.length + 1);
    const p = 1 - distancia(q, tramo) / Math.max(q.length, tramo.length);
    if (p > mejor.parecido) mejor = { parecido: p, palabra: i };
  }
  return mejor;
}

/** Cuánto se parece lo escrito al principio de alguna palabra del nombre, de 0 a 1. */
export function parecido(escrito: string, nombre: string): number {
  return tramoMasParecido(escrito, nombre).parecido;
}

/** Cuántos cambios de una letra hay entre dos textos. Dos letras dadas vuelta («manzaan») cuentan como uno. */
function distancia(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/**
 * Si lo escrito nombra esa marca: entera, con o sin espacios («coca cola», «cocacola», «leche conaprole») o sin
 * la «'s» del final si queda más de una palabra («m&m»); o, mientras se escribe, desde la tercera letra («mosta», «kell»).
 * Sin la «'s», una palabra sola puede ser otra cosa todavía: «carr» es Carr's, o la zanahoria a medio escribir.
 */
export function nombraLaMarca(escrito: string, marca: string): 'entera' | 'empieza' | null {
  const q = normalizar(escrito);
  const m = normalizar(marca);
  const junta = m.split(' ').join('');
  const sinLaS = m.replace(/ s$/, '');
  if (` ${q} `.includes(` ${m} `) || (sinLaS.includes(' ') && ` ${q} `.includes(` ${sinLaS} `)) || q.split(' ').includes(junta)) return 'entera';
  const ultima = q.split(' ').at(-1) ?? '';
  return ultima.length >= 3 && (m.startsWith(ultima) || junta.startsWith(ultima)) ? 'empieza' : null;
}

const marcaNombrada = (c: Candidato, escrito: string, op: Opciones) =>
  c.marca && seVendeEnTuPais(c, op) && !c.aproximado && c.idioma === op.idioma ? nombraLaMarca(escrito, c.marca) : null;

/**
 * Menos es mejor. Cada parte está pensada para que pese más que la siguiente. `otraMarca`: lo escrito nombra entera la marca
 * de otro candidato. `hayExacto`: algo coincide sin errores. `comoDeAca`: se llama con una palabra que empieza un nombre de tu región, y
 * así empieza el nombre que se ve.
 */
/** Cómo coincide el texto de un candidato con lo escrito (normalizado): 0 igual, 1 con el plural cambiado, 5 empieza con la palabra… null si no. */
function coincidencia(t: string, q: string, idioma: Idioma) {
  const nivel = (x: string): number | null => {
    if (t === x) return 0;
    // «pan» encuentra antes «Pan blanco» (la palabra entera) que «Pancho» (el principio de otra).
    if (t.startsWith(`${x} `)) return 5;
    // En inglés el sustantivo va al final: «Grilled chicken breast» es tan «chicken breast» como
    // «Chicken breast with mushroom sauce», y el largo desempata a favor del más simple.
    if (idioma === 'en' && t.endsWith(` ${x}`)) return 5;
    if (t.startsWith(x)) return 10;
    if (` ${t} `.includes(` ${x} `)) return 15;
    return null;
  };
  // Lo escrito en plural también vale sin él («melones» es «Melón» entero), un punto después que tal cual.
  const singular = q.split(' ').map(sinPlural).join(' ');
  const tal = nivel(q);
  const sin = singular === q ? null : nivel(singular);
  // Con lo que se comparó: lo escrito tal cual o sin el plural.
  let comparado = sin !== null && (tal === null || sin + 1 < tal) ? singular : q;
  let encontrado = comparado === q ? tal : sin! + 1;
  // El mismo nombre con el plural cambiado de cualquiera de los dos lados es el de siempre, como si fuera igual: «puré de
  // papa» da «Puré de papas» antes que «puré de papa y zapallo».
  if ((encontrado === null || encontrado > 1) && igualSalvoPlural(t, q)) [comparado, encontrado] = [t, 1];
  return { tal, comparado, encontrado };
}

/**
 * `hayDeAca`: algo genérico de tu país o sin país, en tu idioma, se llama así (o con el plural cambiado); entonces el nombre de
 * otro país no es el de siempre.
 */
export function puntaje(c: Candidato, escrito: string, op: Opciones, curado: boolean, otraMarca = false, hayExacto = false, comoDeAca = false, hayDeAca = false): number {
  const q = normalizar(escrito);
  const t = normalizar(c.texto);
  // Con la marca nombrada, en el orden de la marca: el largo y bm25 pondrían los postres antes que las hamburguesas.
  // La marca entera, antes que otra que empieza igual: «pepsi» es Pepsi, y después PepsiCo.
  const enTuPais = seVendeEnTuPais(c, op);
  const nombrada = marcaNombrada(c, escrito, op);
  if (nombrada === 'entera') {
    // Lo que se escribió además de la marca, primero: «leche conaprole» es antes la leche que el dulce de leche.
    const m = normalizar(c.marca!).split(' ');
    const sinMarca = (x: string) => x.split(' ').filter((p) => !m.includes(p) && p !== m.join('')).join(' ');
    const resto = sinMarca(q);
    return 8 + (resto && !sinMarca(t).startsWith(resto) ? 1 : 0) + (c.orden ?? 0) * 0.002 - (op.premio?.(c.alimento) ?? 0);
  }
  if (nombrada) return 11 + (otraMarca ? 12 : 0) + (c.orden ?? 0) * 0.002 - (op.premio?.(c.alimento) ?? 0);
  const { tal, comparado, encontrado } = coincidencia(t, q, c.idioma);
  let p: number;
  if (encontrado !== null) p = encontrado;
  else if (!c.aproximado) p = 20;
  // Con errores: entre 30 y 50 según el parecido. Como sin errores, una palabra del medio suma 5:
  // «frutila» es antes «Frutillas» que «yogurt de frutilla».
  else {
    const tramo = tramoMasParecido(escrito, c.texto);
    // Con algo que coincide sin errores, lo parecido va después aunque sea de tu país: «nocilla» no es Morcilla.
    p = 30 + (1 - tramo.parecido) * 40 + (tramo.palabra > 0 ? 5 : 0) + (hayExacto ? FUERA_DE_TU_PAIS : 0);
  }
  // Lo que sigue con «con …» es otro plato: «pechuga de pollo» da antes la pechuga que la pechuga
  // con salsa, y «arroz», el arroz antes que el arroz con leche.
  if (p <= 11 && /^,?\s*(con|with|in|en salsa)\b/.test(t.slice(comparado.length))) p += 6;
  // Con una marca nombrada, un genérico que solo empieza igual va después: «halls» no es Hallaca. Lo de USDA sin curar, también:
  // «mcdonalds» es el menú de la cadena antes que el «McDouble (McDonalds)» de USDA. Y lo que se llama así solo en otro país, como
  // lo que no se vende en el tuyo: en Uruguay, «pepitos» son las galletitas y no el pepito de España (28/12/2026).
  if (otraMarca && !c.marca && encontrado !== null) p += c.region && c.region !== op.region ? FUERA_DE_TU_PAIS : encontrado >= 10 || !curado ? 12 : 0;
  // Escrito en el otro idioma, lo genérico que coincide de verdad compite, con la app en español o en inglés (13/12/2026):
  // «bacon» es la panceta y, en inglés, «pollo» es el chicken y no el pollock. Tu idioma gana el empate: «panceta» da
  // primero lo que se llama así. En inglés, con menos de cinco letras, lo que empieza así va antes: mientras se escribe,
  // «pan» es Pancakes antes que el pan y «col», Cola antes que el repollo. Lo demás del otro idioma, al final.
  const escribiendoEnIngles = op.idioma === 'en' && q.length < 5;
  if (c.idioma !== op.idioma) {
    const compite = curado && !c.marca && !otraMarca && encontrado !== null && encontrado <= 5;
    p += !compite ? 100 : escribiendoEnIngles ? 11 : 2;
  }
  if (!curado) p += 8;
  // Un producto de marca, después de lo genérico. Llamado justo como lo escrito con un nombre de tu región, enseguida:
  // «merengadas» en Uruguay son las galletitas, no «merengada», la malteada de Venezuela.
  const asiLeDicenAca = tal === 0 && enTuPais && c.region === op.region && !c.principal;
  if (c.marca) {
    // Con otra marca nombrada, lo de esa marca primero: «coca cola» es Coca-Cola, y después la mediana de McDonald's.
    const deOtraMarca = otraMarca && nombraLaMarca(escrito, c.marca) !== 'entera';
    p += (asiLeDicenAca ? 1 : 7) + (deOtraMarca ? 12 : 0);
  }
  if (!enTuPais) p += FUERA_DE_TU_PAIS;
  // Las variantes, después de lo de siempre: «pan» da el blanco y el integral antes que el de cebolla. Escrita entera, no pierde.
  if (c.variante && t !== comparado) p += VARIANTE;
  // El nombre de la región gana un poco; uno de otra región pierde (plátano es banana en España y otra cosa en Colombia).
  if (c.region) p += c.region !== op.region ? 4 : c.principal ? -2 : 0;
  // Mientras se escribe una palabra, pasada la mitad, lo genérico que se llama solo con ella gana lo mismo que un nombre de acá que la
  // sigue con algo más: «arro» es el arroz antes que el «arroz yamaní» de Uruguay, y «lech», la leche antes que la frutillada.
  if (comoDeAca && curado && !c.marca && !otraMarca && c.idioma === op.idioma && encontrado === 10 && !q.includes(' ') && q.length * 2 >= t.length && !c.region) p -= 2;
  // El de siempre, primero: lo genérico que se llama justo como lo escrito, o con el plural cambiado, que se vende en tu país. Le
  // gana a bm25, que prefiere los textos con la palabra tal cual: «empanadas» da la de carne («empanada») antes que la caprese
  // («empanadas caprese»). También escrito en el otro idioma, que igual pierde el empate con el tuyo: con la app en inglés,
  // «manzanas» es Apple y no los buñuelos («manzanas rebozadas»). No con una palabra corta en inglés. Y con el nombre de otro
  // país, si nada de acá se llama así: en Estados Unidos, «medialunas» es el croissant («medialuna» en Argentina) y
  // no las medialunas de grasa (27/12/2026); en Uruguay, «humitas» es la de acá y no la chilena (28/12/2026).
  if (curado && !c.marca && !otraMarca && (c.idioma === op.idioma || !escribiendoEnIngles) && enTuPais && (!c.region || c.region === op.region || !hayDeAca)
    && encontrado !== null && encontrado <= 1) {
    p -= EL_DE_SIEMPRE;
  }
  p -= op.premio?.(c.alimento) ?? 0;
  // bm25 es negativo (más negativo, mejor) y el largo desempata a favor de lo corto.
  return p + c.rango * 0.5 + t.length / 40;
}

/** Con menos que esto de lo que empieza igual, se buscan también los parecidos. */
export const POCOS = 10;
export const PARECIDO_MINIMO = 0.75;
/** Lo corto con un error se parece a demasiado («coke» a «Cooked taro»): hasta 4 letras, solo sin errores. */
const LARGO_PARA_ERRORES = 5;
const parecidoSuficiente = (escrito: string, nombre: string) =>
  normalizar(escrito).length >= LARGO_PARA_ERRORES && parecido(escrito, nombre) >= PARECIDO_MINIMO;

export const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);
/** De cada alimento, su mejor coincidencia; y los alimentos, del mejor al peor. `mostrado`: el nombre que se ve de cada alimento. */
export function mejoresPorAlimento(candidatos: Candidato[], texto: string, op: Opciones, esCurado: (id: number) => boolean, mostrado?: (id: number) => string | undefined): Candidato[] {
  const mejores = new Map<number, { c: Candidato; puntos: number }>();
  const hayMarca = candidatos.some((c) => marcaNombrada(c, texto, op) === 'entera');
  const hayExacto = candidatos.some((c) => !c.aproximado);
  const q = normalizar(texto);
  const hayDeAca = candidatos.some((c) => !c.marca && !c.aproximado && c.idioma === op.idioma && (!c.region || c.region === op.region) && esCurado(c.alimento)
    && seVendeEnTuPais(c, op) && (coincidencia(normalizar(c.texto), q, c.idioma).encontrado ?? 99) <= 1);
  // La primera palabra de los nombres de tu región que tienen más de una: «arroz» de «arroz yamaní». Gana como ellos lo que se llama
  // con esa palabra sola, si su nombre que se ve empieza con ella: «Arroz blanco cocido», no el Bife por «carne».
  const seguidas = new Set(candidatos.filter((c) => c.region === op.region && c.principal).map((c) => normalizar(c.texto).split(' '))
    .filter((palabras) => palabras.length > 1).map(([primera]) => sinPlural(primera)));
  const comoDeAca = (c: Candidato) => {
    const palabra = sinPlural(normalizar(c.texto));
    return seguidas.has(palabra) && sinPlural(normalizar(mostrado?.(c.alimento) ?? c.texto).split(' ')[0]) === palabra;
  };
  for (const c of candidatos) {
    const puntos = puntaje(c, texto, op, esCurado(c.alimento), hayMarca, hayExacto, comoDeAca(c), hayDeAca);
    const antes = mejores.get(c.alimento);
    if (!antes || puntos < antes.puntos) mejores.set(c.alimento, { c, puntos });
  }
  return [...mejores.values()].sort((a, b) => a.puntos - b.puntos).map(({ c }) => c);
}

/**
 * Sin nada con todas las palabras ni parecido (los errores de tipeo van antes), lo que tiene todas menos una: «oreo blancas»
 * da las Oreo. Hasta 5 palabras, y lo que queda tiene que tener una de 3 letras o más: «a» sola trae cualquier cosa.
 */
function sinUna(palabras: string[]): string[][] {
  if (palabras.length < 2 || palabras.length > 5) return [];
  return palabras.map((_, i) => palabras.filter((__, j) => j !== i)).filter((menos) => menos.some((p) => p.length >= 3));
}

/** Un texto de búsqueda en la memoria, con sus palabras y trigramas ya armados: hace las veces de los dos índices. */
export type TextoEnMemoria = Omit<Candidato, 'rango' | 'aproximado'> & { palabras: string[]; trigramas: Set<string> };

export function textoEnMemoria(
  alimento: number, idioma: Idioma, region: string | null, principal: number, texto: string, marca?: string | null, orden?: number | null, paises?: string[] | null, variante?: number | null,
): TextoEnMemoria {
  const normal = normalizar(texto);
  const trigramas = new Set<string>();
  for (const p of normal.split(' ')) for (let k = 0; k + 3 <= p.length; k++) trigramas.add(p.slice(k, k + 3));
  return { alimento, idioma, region, principal, texto, palabras: normal.split(' '), trigramas, marca, orden, paises, variante };
}

/** Cuántos mostrar: más si lo escrito nombra una marca que se vende en tu país, para que se vea el menú entero. */
export function limiteDe(candidatos: Candidato[], texto: string, op: Opciones): number {
  const limite = op.limite ?? 25;
  return op.limiteDeMarca && candidatos.some((c) => c.marca && seVendeEnTuPais(c, op) && nombraLaMarca(texto, c.marca)) ? Math.max(limite, op.limiteDeMarca) : limite;
}

/**
 * Los candidatos de buscarAlimentos, sin SQLite: para la web de prueba y la galería, que tienen los
 * alimentos en la memoria. Lo mismo que los dos índices, menos bm25, que acá vale lo mismo para todos.
 */
export function candidatosEnMemoria(corpus: TextoEnMemoria[], texto: string, idioma: Idioma, casiTodas = false): Candidato[] {
  const normal = normalizar(texto);
  const palabras = normal.split(' ').filter(Boolean);
  if (!palabras.length) return [];
  const comoCandidato = (t: TextoEnMemoria, aproximado: boolean): Candidato => ({
    alimento: t.alimento, idioma: t.idioma, region: t.region, principal: t.principal, texto: t.texto, rango: 0, aproximado, marca: t.marca, orden: t.orden, paises: t.paises, variante: t.variante,
  });
  const tiene = (t: TextoEnMemoria, ps: string[]) => ps.every((p) => t.palabras.some((w) => empiezaCon(w, p)));
  const candidatos = corpus.filter((t) => tiene(t, palabras)).map((t) => comoCandidato(t, false));
  if (normal.length >= 3 && new Set(candidatos.map((c) => c.alimento)).size < POCOS) {
    const buscados = new Set<string>();
    for (const p of palabras) for (let k = 0; k + 3 <= p.length; k++) buscados.add(p.slice(k, k + 3));
    for (const t of corpus) {
      if (t.idioma !== idioma || ![...buscados].some((g) => t.trigramas.has(g))) continue;
      if (parecidoSuficiente(texto, t.texto)) candidatos.push(comoCandidato(t, true));
    }
  }
  if (casiTodas && !candidatos.length) {
    for (const menos of sinUna(palabras)) candidatos.push(...corpus.filter((t) => tiene(t, menos)).map((t) => ({ ...comoCandidato(t, false), parcial: true })));
  }
  return candidatos;
}

export async function buscarAlimentos(base: BaseDeAlimentos, texto: string, op: Opciones): Promise<Resultado[]> {
  const palabras = consultaDePalabras(texto);
  if (!palabras) return [];
  const candidatos: Candidato[] = [];
  // En la base, los países van en un texto: «AR PY UY».
  type FilaDeTexto = Omit<Candidato, 'aproximado' | 'paises'> & { paises: string | null };
  const comoCandidato = ({ paises, ...c }: FilaDeTexto, aproximado: boolean): Candidato => ({ ...c, aproximado, paises: paises ? paises.split(' ') : null });
  const porLasPalabras = (consulta: string) => base.getAllAsync<FilaDeTexto>(
    `SELECT t.alimento, t.idioma, t.region, t.principal, t.texto, bm25(palabras) AS rango, a.marca, a.orden_marca AS orden, a.paises, a.variante
     FROM palabras JOIN textos t ON t.id = palabras.rowid JOIN alimentos a ON a.id = t.alimento WHERE palabras MATCH ? ORDER BY rango LIMIT 500`,
    consulta,
  );
  const porPalabras = await porLasPalabras(palabras);
  candidatos.push(...porPalabras.map((c) => comoCandidato(c, false)));
  // Con más de 500, bm25 corta lo que tiene la palabra una sola vez: «papas» dejaba afuera a Papa (28/12/2026). Lo que empieza con
  // lo escrito o con su singular, del más corto al más largo, entra igual, con el bm25 del último que entró.
  if (porPalabras.length === 500) {
    const enOrden = normalizar(texto).split(' ').filter(Boolean);
    const frases = [...new Set([enOrden.join(' '), enOrden.map(sinPlural).join(' ')])].map((f) => `^"${f}"`).join(' OR ');
    const cortos = await base.getAllAsync<FilaDeTexto>(
      `SELECT t.alimento, t.idioma, t.region, t.principal, t.texto, bm25(palabras) AS rango, a.marca, a.orden_marca AS orden, a.paises, a.variante
       FROM palabras JOIN textos t ON t.id = palabras.rowid JOIN alimentos a ON a.id = t.alimento WHERE palabras MATCH ? ORDER BY length(t.texto) LIMIT 30`,
      frases,
    );
    const yaEstan = new Set(porPalabras.map((c) => `${c.alimento}|${c.texto}`));
    const ultimo = porPalabras[porPalabras.length - 1].rango;
    candidatos.push(...cortos.filter((c) => !yaEstan.has(`${c.alimento}|${c.texto}`)).map((c) => comoCandidato({ ...c, rango: ultimo }, false)));
  }
  // Los parecidos (errores de tipeo) solo hacen falta si lo que empieza igual es poco, y solo en el idioma de la app.
  const trigramas = normalizar(texto).length >= 3 ? consultaDeTrigramas(texto) : null;
  if (trigramas && new Set(porPalabras.map((c) => c.alimento)).size < POCOS) {
    const porTrigramas = await base.getAllAsync<FilaDeTexto>(
      `SELECT t.alimento, t.idioma, t.region, t.principal, t.texto, bm25(trigramas) AS rango, a.marca, a.orden_marca AS orden, a.paises, a.variante
       FROM trigramas JOIN textos t ON t.id = trigramas.rowid JOIN alimentos a ON a.id = t.alimento WHERE trigramas MATCH ? AND t.idioma = ? ORDER BY rango LIMIT 150`,
      trigramas,
      op.idioma,
    );
    // Sin lo que ya llegó por palabras: la copia aproximada no sabe de la marca nombrada y le ganaría por bm25.
    const yaLlegaron = new Set(porPalabras.map((c) => `${c.alimento}|${c.texto}`));
    for (const c of porTrigramas) if (!yaLlegaron.has(`${c.alimento}|${c.texto}`) && parecidoSuficiente(texto, c.texto)) candidatos.push(comoCandidato(c, true));
  }
  if (op.casiTodas && !candidatos.length) {
    for (const menos of sinUna(normalizar(texto).split(' ').filter(Boolean))) candidatos.push(...(await porLasPalabras(consultaDePalabras(menos.join(' '))!)).map((c) => ({ ...comoCandidato(c, false), parcial: true })));
  }
  if (!candidatos.length) return [];

  const ids = [...new Set(candidatos.map((c) => c.alimento))];
  const lista = ids.join(',');
  type Secundario = 'fibra' | 'azucares' | 'saturadas' | 'sodio' | 'alcohol';
  type Fila = { id: number; descripcion: string; nombre_es: string | null; nombre_en: string | null; marca: string | null; kcal: number; proteina: number; carbohidratos: number; grasas: number; p_es: string | null; p_en: string | null; gramos: number | null; verificado: string | null }
    & Record<Secundario, number | null>;
  const filas = await base.getAllAsync<Fila>(
    `SELECT a.id, a.descripcion, a.nombre_es, a.nombre_en, a.marca, a.kcal, a.proteina, a.carbohidratos, a.grasas, a.fibra, a.azucares, a.saturadas, a.sodio, a.alcohol,
       a.verificado, p.es AS p_es, p.en AS p_en, p.gramos
     FROM alimentos a LEFT JOIN porciones p ON p.id = a.porcion WHERE a.id IN (${lista})`,
  );
  const secundarios = (f: Fila) => {
    const s: Partial<Record<Secundario, number>> = {};
    for (const k of ['fibra', 'azucares', 'saturadas', 'sodio', 'alcohol'] as const) if (f[k] !== null) s[k] = f[k]!;
    return s;
  };
  const datos = new Map(filas.map((f) => [f.id, f]));
  const principales = op.idioma === 'es' && op.region
    ? new Map((await base.getAllAsync<{ alimento: number; texto: string }>(`SELECT alimento, texto FROM alias WHERE principal = 1 AND region = ? AND alimento IN (${lista})`, op.region)).map((a) => [a.alimento, a.texto]))
    : new Map<number, string>();

  // Lo de USDA sin curar que se llama como un curado y tiene casi sus kcal es el mismo: va solo el curado. «Bagel», «Honey» y, con la
  // marca del curado entre paréntesis, «Big Mac (McDonalds)». Con otras kcal es otra cosa: el ruibarbo de USDA es el cocido con azúcar.
  const sinApostrofo = (x: string) => normalizar(x.replace(/['’]/g, ''));
  const curados = new Map<string, number[]>();
  for (const f of filas) {
    if (f.nombre_es == null || !f.nombre_en) continue;
    for (const n of [f.nombre_en, ...(f.marca ? [`${f.nombre_en} ${f.marca}`] : [])].map(sinApostrofo)) curados.set(n, [...(curados.get(n) ?? []), f.kcal]);
  }
  const repetido = (f: Fila) => f.nombre_es == null && (curados.get(sinApostrofo(f.descripcion)) ?? []).some((k) => Math.abs(k - f.kcal) <= Math.max(10, k * 0.1));
  const mostrado = (id: number) => (op.idioma === 'es' ? (principales.get(id) ?? datos.get(id)?.nombre_es) : datos.get(id)?.nombre_en) ?? undefined;
  return mejoresPorAlimento(candidatos, texto, op, (id) => datos.get(id)?.nombre_es != null, mostrado)
    .filter((c) => !repetido(datos.get(c.alimento)!))
    .slice(0, limiteDe(candidatos, texto, op))
    .map((c) => {
      const f = datos.get(c.alimento)!;
      const regional = principales.get(f.id);
      const nombre = op.idioma === 'es' ? (regional ? conMayuscula(regional) : (f.nombre_es ?? f.descripcion)) : (f.nombre_en ?? f.descripcion);
      const nombrePorcion = op.idioma === 'es' ? (f.p_es ?? f.p_en) : f.p_en;
      return {
        id: f.id, nombre, coincide: c.texto, ...(c.region && c.region !== op.region ? { deOtraRegion: true } : {}), curado: f.nombre_es != null, verificado: f.verificado != null,
        ...(f.marca ? { marca: f.marca } : {}), ...(c.parcial ? { parcial: true } : {}), kcal: f.kcal, proteina: f.proteina, carbohidratos: f.carbohidratos, grasas: f.grasas, ...secundarios(f),
        porcion: nombrePorcion && f.gramos ? { nombre: nombrePorcion, gramos: f.gramos } : null,
      };
    });
}
