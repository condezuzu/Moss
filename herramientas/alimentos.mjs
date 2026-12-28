// Arma la base de alimentos de la app (assets/alimentos.db) con USDA FoodData Central, que es de
// dominio público, y los genéricos curados en español (alimentos/genericos.txt). Detalle en
// spec/nutricion.md: qué se toma de cada base, los nombres, la búsqueda y las porciones.
// - Baja FNDDS 2021–2023 y SR Legacy a .cache/usda la primera vez.
// - Deja afuera lo que no se registra (comida de bebé, fórmulas) y lo que es de una marca o
//   cadena de Estados Unidos.
// - Los valores van por 100 g: kcal, proteína, carbohidratos y grasas y, cuando USDA los tiene,
//   fibra, azúcares, grasas saturadas, sodio (en mg), alcohol y los micronutrientes (MICROS).
// - Lo secundario que contradice a los macros (más azúcares que carbohidratos) no se guarda: USDA
//   tiene unos pocos errores así, y es mejor no mostrar un dato que mostrarlo mal.
// - Calcula los platos que son recetas (`receta#` en genericos.txt) con sus ingredientes curados.
// - Marca lo verificado (spec/fuentes.md): los curados que coinciden con una segunda fuente
//   oficial (alimentos/verificacion.txt, de `npm run alimentos:comparar`), los platos con todos sus
//   ingredientes verificados y los productos cuya etiqueta pasa los controles.
// - Anota dónde se vende lo que no hay en todos lados («@paises» y «paises=», ver genericos.txt).
// - Arma los dos índices de búsqueda: palabras con prefijos y trigramas.
// La arma el SQLite de Node, que es la misma versión que trae expo-sqlite (3.53).
// Uso: npm run alimentos   → después, npm run alimentos:verificar

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const ESQUEMA = 7;

// Los micronutrientes, con su número de nutriente en FNDDS (el viejo) y su id en SR Legacy. Las
// unidades son las de USDA: mg, salvo el selenio, la vitamina A (RAE), la D, la K, el folato (DFE)
// y la B12, en µg; las grasas, en g. El mismo orden que src/dominio/micronutrientes.ts.
const MICROS = [
  ['colesterol', 601, 1253], ['trans', 605, 1257], ['monoinsaturadas', 645, 1292], ['poliinsaturadas', 646, 1293],
  ['potasio', 306, 1092], ['calcio', 301, 1087], ['hierro', 303, 1089], ['magnesio', 304, 1090], ['fosforo', 305, 1091],
  ['zinc', 309, 1095], ['selenio', 317, 1103], ['vitaminaA', 320, 1106], ['vitaminaC', 401, 1162], ['vitaminaD', 328, 1114],
  ['vitaminaE', 323, 1109], ['vitaminaK', 430, 1185], ['tiamina', 404, 1165], ['riboflavina', 405, 1166], ['niacina', 406, 1167],
  ['vitaminaB6', 415, 1175], ['folato', 435, 1190], ['vitaminaB12', 418, 1178], ['cafeina', 262, 1057],
];
const CLAVES_MICROS = MICROS.map(([clave]) => clave);

const BASES = {
  fndds: {
    nombre: 'FNDDS 2021–2023',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_csv_2024-10-31.zip',
    // FNDDS usa los números viejos de nutriente; SR Legacy, los ids de FoodData Central.
    nutrientes: {
      208: 'kcal', 203: 'proteina', 205: 'carbohidratos', 204: 'grasas', 291: 'fibra', 269: 'azucares', 606: 'saturadas', 307: 'sodio', 221: 'alcohol',
      ...Object.fromEntries(MICROS.map(([clave, n]) => [n, clave])),
    },
    // Comida de bebé, fórmulas y leche materna: no se registran en Moss.
    fuera: new Set(['9002', '9004', '9006', '9007', '9008', '9010', '9012', '9202', '9204', '9402', '9404', '9602']),
  },
  sr: {
    nombre: 'SR Legacy 2018-04',
    url: 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip',
    nutrientes: {
      1008: 'kcal', 1003: 'proteina', 1005: 'carbohidratos', 1004: 'grasas', 1079: 'fibra', 2000: 'azucares', 1258: 'saturadas', 1093: 'sodio', 1018: 'alcohol',
      ...Object.fromEntries(MICROS.map(([clave, , id]) => [id, clave])),
    },
    // Bebés, comida rápida, indígenas de EE. UU., restaurantes, marcas y controles de calidad.
    fuera: new Set(['3', '21', '24', '25', '26', '27']),
  },
};

// ------------------------------------------------------------ Bajar y leer
async function bajar(base, url, nombre) {
  const carpeta = join(raiz, '.cache/usda', base);
  const zip = join(carpeta, base === 'sr28' ? 'sr28asc.zip' : `${base}.zip`);
  if (!existsSync(zip)) {
    mkdirSync(carpeta, { recursive: true });
    console.log(`Bajando ${nombre}…`);
    const respuesta = await fetch(url, { headers: { 'User-Agent': 'Moss (herramientas/alimentos.mjs)' } });
    if (!respuesta.ok) throw new Error(`${url}: ${respuesta.status}`);
    writeFileSync(zip, Buffer.from(await respuesta.arrayBuffer()));
  }
  return zip;
}

/** Los archivos de un .zip, por nombre sin carpeta. Solo lo que usan estos zips: sin ZIP64 ni cifrado. */
function leerZip(ruta) {
  const zip = readFileSync(ruta);
  const fin = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const cantidad = zip.readUInt16LE(fin + 10);
  let p = zip.readUInt32LE(fin + 16);
  const archivos = new Map();
  for (let i = 0; i < cantidad; i++) {
    const metodo = zip.readUInt16LE(p + 10);
    const comprimido = zip.readUInt32LE(p + 20);
    const largoNombre = zip.readUInt16LE(p + 28);
    const extra = zip.readUInt16LE(p + 30);
    const comentario = zip.readUInt16LE(p + 32);
    const local = zip.readUInt32LE(p + 42);
    const nombre = zip.toString('utf8', p + 46, p + 46 + largoNombre);
    const datos = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const crudo = zip.subarray(datos, datos + comprimido);
    if (!nombre.endsWith('/')) archivos.set(nombre.split('/').pop(), metodo === 8 ? inflateRawSync(crudo) : crudo);
    p += 46 + largoNombre + extra + comentario;
  }
  return archivos;
}

/** CSV con comillas, como los exporta USDA. Devuelve filas como objetos. */
function csv(buffer) {
  const t = buffer.toString('utf8');
  const filas = [];
  let fila = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c !== '"') campo += c;
      else if (t[i + 1] === '"') { campo += '"'; i++; }
      else comillas = false;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n') { fila.push(campo); filas.push(fila); fila = []; campo = ''; }
    else if (c !== '\r') campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  const [cabecera, ...resto] = filas;
  return resto.map((f) => Object.fromEntries(cabecera.map((k, j) => [k, f[j]])));
}

// ------------------------------------------------------------ Porciones
const FRACCIONES = { 0.125: '⅛', 0.25: '¼', 0.33: '⅓', 0.333: '⅓', 0.5: '½', 0.67: '⅔', 0.667: '⅔', 0.75: '¾' };
/** 0.5 → ½, 1.5 → 1½, 2 → 2. */
function cantidad(texto) {
  const n = Number(texto);
  if (!Number.isFinite(n) || n <= 0) return texto;
  const entero = Math.floor(n);
  const resto = Math.round((n - entero) * 1000) / 1000;
  if (!resto) return String(entero);
  const fraccion = FRACCIONES[resto];
  return fraccion ? `${entero || ''}${fraccion}` : String(n).replace('.', ',');
}

/** El texto de una porción en inglés, como lo arma cada base. */
function porcionEnIngles(base, p) {
  if (base === 'fndds') return p.portion_description === 'Quantity not specified' ? 'Typical serving' : p.portion_description;
  return `${cantidad(p.amount)} ${p.modifier}`.trim();
}

// Del inglés de USDA al español. Lo que tiene género usa «unidad»: «1 unidad mediana» sirve para
// una banana y para un tomate. Si algo no se reconoce entero, no se traduce (vale null).
const UNIDADES = [
  ['typical serving', 'porción típica', 'porciones típicas'],
  ['nlea serving', 'porción de referencia', 'porciones de referencia'],
  ['serving', 'porción', 'porciones'],
  ['cup', 'taza', 'tazas'],
  ['tablespoon', 'cucharada', 'cucharadas'],
  ['tbsp', 'cucharada', 'cucharadas'],
  ['teaspoon', 'cucharadita', 'cucharaditas'],
  ['tsp', 'cucharadita', 'cucharaditas'],
  ['fl oz', 'onza líquida', 'onzas líquidas'],
  ['oz', 'onza', 'onzas'],
  ['ounce', 'onza', 'onzas'],
  ['lb', 'libra', 'libras'],
  ['large or thick slice', 'rebanada gruesa', 'rebanadas gruesas'],
  ['thick slice', 'rebanada gruesa', 'rebanadas gruesas'],
  ['medium or regular slice', 'rebanada mediana', 'rebanadas medianas'],
  ['medium slice', 'rebanada mediana', 'rebanadas medianas'],
  ['small or thin/very thin slice', 'rebanada fina', 'rebanadas finas'],
  ['small or thin slice', 'rebanada fina', 'rebanadas finas'],
  ['regular/thin slice', 'rebanada fina', 'rebanadas finas'],
  ['cracker-size slice', 'rebanada pequeña', 'rebanadas pequeñas'],
  ['piece/slice', 'porción', 'porciones'],
  ['slice', 'rebanada', 'rebanadas'],
  ['piece', 'trozo', 'trozos'],
  ['small/regular fillet', 'filete mediano', 'filetes medianos'],
  ['large fillet', 'filete grande', 'filetes grandes'],
  ['whole fish', 'pescado entero', 'pescados enteros'],
  ['individual container', 'envase individual', 'envases individuales'],
  ['miniature/bite size', 'unidad pequeña', 'unidades pequeñas'],
  ['miniature', 'unidad mini', 'unidades mini'],
  ['small/individual', 'unidad pequeña', 'unidades pequeñas'],
  ['medium breast', 'pechuga mediana', 'pechugas medianas'],
  ['large breast', 'pechuga grande', 'pechugas grandes'],
  ['small breast', 'pechuga pequeña', 'pechugas pequeñas'],
  ['breast', 'pechuga', 'pechugas'],
  ['wing', 'ala', 'alas'],
  ['half', 'mitad', 'mitades'],
  ['regular', 'unidad', 'unidades'],
  ['thick', 'unidad gruesa', 'unidades gruesas'],
  ['thin', 'unidad fina', 'unidades finas'],
  ['nut', 'unidad', 'unidades'],
  ['chip', 'unidad', 'unidades'],
  ['extra large', 'unidad muy grande', 'unidades muy grandes'],
  ['extra small', 'unidad muy pequeña', 'unidades muy pequeñas'],
  ['large', 'unidad grande', 'unidades grandes'],
  ['medium', 'unidad mediana', 'unidades medianas'],
  ['small', 'unidad pequeña', 'unidades pequeñas'],
  ['whole', 'unidad', 'unidades'],
  ['item', 'unidad', 'unidades'],
  ['unit', 'unidad', 'unidades'],
  ['each', 'unidad', 'unidades'],
  ['fruit', 'unidad', 'unidades'],
  ['egg', 'huevo', 'huevos'],
  ['fillet', 'filete', 'filetes'],
  ['steak', 'filete', 'filetes'],
  ['chop', 'chuleta', 'chuletas'],
  ['link', 'unidad', 'unidades'],
  ['patty', 'medallón', 'medallones'],
  ['bar', 'barra', 'barras'],
  ['stick', 'barra', 'barras'],
  ['can', 'lata', 'latas'],
  ['bottle', 'botella', 'botellas'],
  ['container', 'envase', 'envases'],
  ['package', 'paquete', 'paquetes'],
  ['packet', 'sobre', 'sobres'],
  ['cookie', 'galleta', 'galletas'],
  ['leaf', 'hoja', 'hojas'],
  ['leaves', 'hoja', 'hojas'],
  ['stalk', 'tallo', 'tallos'],
  ['clove', 'diente', 'dientes'],
  ['head', 'cabeza', 'cabezas'],
  ['wedge', 'gajo', 'gajos'],
  ['strip', 'tira', 'tiras'],
  ['scoop', 'bola', 'bolas'],
  ['sandwich', 'sándwich', 'sándwiches'],
  ['tortilla', 'tortilla', 'tortillas'],
  ['pizza', 'pizza', 'pizzas'],
  ['drink', 'vaso', 'vasos'],
  ['glass', 'vaso', 'vasos'],
  ['mug', 'taza grande', 'tazas grandes'],
  ['pat', 'porción individual', 'porciones individuales'],
];
const MODOS = {
  chopped: 'picado', diced: 'en cubos', sliced: 'en rodajas', slices: 'en rodajas', mashed: 'en puré', shredded: 'rallado', grated: 'rallado',
  cubed: 'en cubos', cubes: 'en cubos', halves: 'en mitades', pieces: 'en trozos', cooked: 'cocido', raw: 'crudo', packed: 'apretado',
  'chopped or diced': 'picado', 'cooked, diced': 'cocido, en cubos', 'cooked, chopped': 'cocido, picado', 'whole': 'entero', melted: 'derretido',
  'with ice': 'con hielo', 'no ice': 'sin hielo', crumbled: 'desmenuzado', drained: 'escurrido', 'drained solids': 'escurrido', 'boneless': 'sin hueso',
  sections: 'en gajos', balls: 'en bolitas', crushed: 'triturado', 'without shell': 'sin cáscara',
  // Lo que no agrega nada: «1 cup, NFS» es «1 taza».
  nfs: '', 'any size': '',
};
const pulgadasACm = (texto) => {
  const [entero, fraccion] = texto.split('-');
  const [a, b] = (fraccion ?? (entero.includes('/') ? entero : '')).split('/').map(Number);
  const pulgadas = (entero.includes('/') ? 0 : Number(entero)) + (b ? a / b : 0);
  return Math.round(pulgadas * 2.54);
};
/** «(7" to 7-7/8" long)» → «(18 a 20 cm de largo)»; si no se entiende, nada. */
function medidas(texto) {
  const m = texto.match(/^\(([\d/-]+)"(?: to ([\d/-]+)")? (long|dia|diameter|thick|wide|square|high)\)$/);
  if (!m) return null;
  const que = { long: 'de largo', dia: 'de diámetro', diameter: 'de diámetro', thick: 'de grosor', wide: 'de ancho', square: 'de lado', high: 'de alto' }[m[3]];
  return `(${pulgadasACm(m[1])}${m[2] ? ` a ${pulgadasACm(m[2])}` : ''} cm ${que})`;
}

export function porcionEnEspanol(ingles) {
  let resto = ingles.trim().replace(/^(\d+) (\d)\/(\d)\b/, '$1-$2/$3').replace(/^(?:(\d+)-)?([1-3])\/([2348])\b/, (_, entero = '', a, b) => `${entero}${FRACCIONES[Math.round((a / b) * 1000) / 1000] ?? `${a}/${b}`}`);
  const numero = resto.match(/^([\d½¼¾⅓⅔⅛]+(?:[.,]\d+)?)\s+/);
  const n = numero ? numero[1] : '1';
  if (numero) resto = resto.slice(numero[0].length);
  const plural = !/^(1|½|¼|¾|⅓|⅔|⅛)$/.test(n);
  let parentesis = '';
  const p = resto.match(/\s*(\([^)]*\))$/);
  if (p) {
    // Un paréntesis que no se entiende puede cambiar lo que es la porción («1 oz, raw (yield after
    // cooking)» son 16 g cocidos): mejor no traducirla que traducirla a medias.
    const traducido = medidas(p[1]);
    if (traducido === null) return null;
    parentesis = traducido;
    resto = resto.slice(0, -p[0].length);
  }
  const bajo = resto.toLowerCase();
  for (const [en, uno, varios] of UNIDADES) {
    for (const forma of [en, `${en}s`, `${en}es`]) {
      if (bajo !== forma && !bajo.startsWith(`${forma}, `) && !bajo.startsWith(`${forma} `)) continue;
      const modo = bajo.slice(forma.length).replace(/^,?\s*/, '');
      if (modo && MODOS[modo] === undefined) return null;
      return `${n} ${plural ? varios : uno}${MODOS[modo] ? `, ${MODOS[modo]}` : ''}${parentesis ? ` ${parentesis}` : ''}`.replace(/^1 porción típica$/, 'Porción típica');
    }
  }
  return null;
}

// ------------------------------------------------------------ Lo que no se come (SR28)
// SR Legacy en FoodData Central no trae el «refuse»: la parte de lo que se compra que no se come
// (la cáscara de la banana, el hueso de la costilla). Lo trae SR28, la misma base en su formato de
// antes, también de dominio público. Va por la descripción, que es la misma.
async function desechosDeSr28() {
  const zip = await bajar('sr28', 'https://www.ars.usda.gov/ARSUserFiles/80400535/DATA/SR/sr28/dnload/sr28asc.zip', 'SR28');
  const desechos = new Map();
  for (const linea of leerZip(zip).get('FOOD_DES.txt').toString('latin1').split(/\r?\n/)) {
    const f = linea.split('^').map((c) => c.replace(/^~|~$/g, ''));
    if (Number(f[8]) > 0) desechos.set(f[2], { fraccion: Number(f[8]) / 100, que: f[7] });
  }
  return desechos;
}

// El nombre corto de lo que no se come, para «Con cáscara»: lo que nombra la descripción de USDA,
// en este orden. «Hueso» es también el de la fruta, como dice la RAE.
const QUE_SE_DESECHA = [
  [/bone|cartilage/i, 'hueso', 'bone'],
  [/\bpits?\b|\bstones?\b/i, 'hueso', 'pit'],
  [/shell|hull|husk|\bpods?\b/i, 'cáscara', 'shell'],
  [/peel|skin|rind|paring/i, 'cáscara', 'peel'],
  [/\bseeds\b/i, 'semillas', 'seeds'],
  [/\bseed\b/i, 'semilla', 'seed'],
  [/\bcores?\b/i, 'corazón', 'core'],
  [/\bcobs?\b/i, 'marlo', 'cob'],
  [/stem|leaves|ends|trimming|crown|roots?\b|base/i, 'tallos', 'stems'],
];
/** Lo que no se come, en inglés: el hueso de una fruta es «pit» y el de una carne, «bone»; la cáscara de un huevo o de un fruto seco es «shell». */
function enIngles(es, categoria) {
  if (es === 'hueso') return categoria === 'frutas' ? 'pit' : 'bone';
  if (es === 'cáscara') return /huevo|frutos-secos|semillas|mariscos|pescados/.test(categoria ?? '') ? 'shell' : 'peel';
  return Object.fromEntries(QUE_SE_DESECHA.map(([, e, en]) => [e, en]))[es];
}
function queSeDesecha(descripcion) {
  const partes = QUE_SE_DESECHA.filter(([re]) => re.test(descripcion));
  const unicos = (i) => [...new Set(partes.map((p) => p[i]))].slice(0, 2).join(i === 1 ? ' y ' : ' and ');
  return partes.length ? { es: unicos(1), en: unicos(2) } : null;
}

// ------------------------------------------------------------ Los curados
/**
 * alimentos/*.txt (genericos.txt primero): una línea por alimento, con los campos separados por
 * « | »: nombre en español | nombre en inglés | de dónde sale | porciones | alias | detalles.
 * Las líneas «# categoría» abren una categoría; las que empiezan con «//» son comentarios, y las de
 * «@paises», dónde se vende lo de ese archivo (leerPaises). Lo que sigue a una línea «@variantes» son
 * variantes de lo de siempre (el pan de cebolla, el bagel de huevo): al buscar salen después (buscar.ts).
 * Con SOLO=archivo.txt se arma con genericos.txt y ese archivo nada más (para revisar uno), y con
 * CARPETA=otra/carpeta, con los archivos de otra carpeta (los de un commit, por ejemplo).
 * verificacion.txt no es de alimentos: lo lee leerVerificacion().
 */
const CARPETA = join(raiz, process.env.CARPETA ?? 'alimentos');

function leerCurados() {
  const carpeta = CARPETA;
  const solo = process.env.SOLO ? process.env.SOLO.split(',') : null;
  const archivos = readdirSync(carpeta).filter((a) => a.endsWith('.txt') && a !== 'verificacion.txt' && (!solo || a === 'genericos.txt' || solo.includes(a)))
    .sort((a, b) => (a === 'genericos.txt' ? -1 : b === 'genericos.txt' ? 1 : a.localeCompare(b)));
  const curados = [];
  for (const archivo of archivos) {
    let categoria = null;
    const paises = { archivo: null, marcas: new Map() };
    const delArchivo = [];
    let variante = false;
    readFileSync(join(carpeta, archivo), 'utf8').split(/\r?\n/).forEach((linea, i) => {
      const donde = `${archivo}:${i + 1}`;
      if (!linea.trim() || linea.startsWith('//')) return;
      if (linea.startsWith('@')) {
        if (linea.trim() === '@variantes') variante = true;
        else leerPaises(linea, donde, paises);
        return;
      }
      if (linea.startsWith('# ')) {
        categoria = linea.slice(2).trim();
        return;
      }
      const campos = linea.split('|').map((c) => c.trim());
      while (campos.length > 4 && !campos[campos.length - 1]) campos.pop();
      if (campos.length < 4) throw new Error(`${donde}: faltan campos`);
      const [es, en, origen, porciones, alias = '', detalles = ''] = campos;
      if (!es || !en) throw new Error(`${donde}: falta el nombre`);
      delArchivo.push({
        donde, categoria, es, en, origen, variante,
        // «1 mediana=118», o con el inglés: «1 mediana / 1 medium=118».
        porciones: porciones.split(' · ').filter(Boolean).map((x) => {
          const corte = x.lastIndexOf('=');
          const [nombre, gramos] = [x.slice(0, corte), x.slice(corte + 1)];
          if (!(Number(gramos) > 0)) throw new Error(`${donde}: porción sin gramos: ${x}`);
          const [es, en] = nombre.split(' / ').map((s) => s.trim());
          return { es, en, gramos: Number(gramos) };
        }),
        alias: alias.split(' · ').filter(Boolean).map((x) => {
          // «en:rice»: un nombre más para buscar en inglés, sin región ni asterisco (no se muestra: se muestra el nombre).
          if (x.startsWith('en:')) return { texto: x.slice(3).trim(), principal: false, regiones: [null], idioma: 'en' };
          const m = x.match(/^(.+?)(\*)?(?: \(([A-Z ]+)\))?$/);
          return { texto: m[1].trim(), principal: Boolean(m[2]), regiones: m[3] ? m[3].split(' ') : [null], idioma: 'es' };
        }),
        detalles: leerDetalles(detalles, donde),
      });
    });
    // La línea manda sobre su marca, y la marca sobre el archivo.
    for (const g of delArchivo) {
      const suyos = g.detalles.paises ?? paises.marcas.get(g.detalles.marca)?.codigos ?? paises.archivo;
      if (suyos) g.paises = codigosDePaises(suyos, g.donde);
    }
    for (const [marca, { donde }] of paises.marcas) {
      if (!delArchivo.some((g) => g.detalles.marca === marca)) throw new Error(`${donde}: ninguna línea de ${archivo} es de la marca «${marca}»`);
    }
    curados.push(...delArchivo);
  }
  return curados;
}

/**
 * Dónde se vende lo de un archivo, con códigos ISO 3166-1 separados por espacio: «@paises=UY» vale para
 * todas sus líneas y «@paises Mostaza=AR PY UY», para las de esa marca, estén arriba o abajo. Lo que no
 * dice nada se vende en todos lados (los genéricos, las cadenas globales). La búsqueda lo usa para no
 * ofrecer en México lo que solo hay en Uruguay (src/comida/buscar.ts).
 */
function leerPaises(linea, donde, paises) {
  const m = linea.match(/^@paises(?: ([^=]+?))?\s*=\s*(.+)$/);
  if (!m) throw new Error(`${donde}: no entiendo «${linea}»: es «@paises=UY» o «@paises Marca=AR UY»`);
  const [, marca, codigos] = m;
  codigosDePaises(codigos, donde);
  if (!marca) {
    if (paises.archivo) throw new Error(`${donde}: los países del archivo ya están dichos`);
    paises.archivo = codigos;
  } else if (paises.marcas.has(marca)) throw new Error(`${donde}: los países de «${marca}» ya están dichos`);
  else paises.marcas.set(marca, { codigos, donde });
}

/** «UY AR  PY» → «AR PY UY»: ordenados y sin repetir, o un error si alguno no es un código de país. */
function codigosDePaises(texto, donde) {
  const codigos = [...new Set(String(texto).trim().split(/\s+/))];
  const malos = codigos.filter((c) => !/^[A-Z]{2}$/.test(c));
  if (malos.length) throw new Error(`${donde}: ${malos.map((c) => `«${c}»`).join(', ')} no es un código de país (ISO 3166-1, en mayúsculas)`);
  return codigos.sort().join(' ');
}

const DETALLES = new Set(['crudo', 'desecho', 'ml', 'densidad', 'aceite', 'marca', 'orden', 'ean', 'off', 'fuente', 'aproximado', 'paises', 'fibra', 'azucares', 'saturadas', 'sodio', 'alcohol', ...CLAVES_MICROS]);
/** «crudo=Arroz blanco crudo · ml · marca=Conaprole»: cada detalle, con su valor o en true. */
function leerDetalles(texto, donde) {
  const d = {};
  for (const x of texto.split(' · ').map((s) => s.trim()).filter(Boolean)) {
    const corte = x.indexOf('=');
    const [clave, valor] = corte < 0 ? [x, true] : [x.slice(0, corte).trim(), x.slice(corte + 1).trim()];
    if (!DETALLES.has(clave)) throw new Error(`${donde}: no conozco el detalle «${clave}»`);
    d[clave] = valor;
  }
  return d;
}

/**
 * alimentos/verificacion.txt (lo arma `npm run alimentos:comparar`, spec/fuentes.md): por curado,
 * nombre | segunda fuente | sus valores | diferencia | estado | fecha. Cuenta como verificado lo
 * que coincide («ok») y lo que no coincidía pero se revisó («revisado: motivo»).
 */
function leerVerificacion() {
  const ruta = join(CARPETA, 'verificacion.txt');
  const verificados = new Map();
  if (!existsSync(ruta)) return verificados;
  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    if (!linea.trim() || linea.startsWith('//') || linea.startsWith('#')) continue;
    const [nombre, fuente = '', , , estado = '', fecha = ''] = linea.split('|').map((c) => c.trim());
    const dia = fecha.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    if (dia && /^(ok|revisado)\b/i.test(estado)) verificados.set(nombre, { fecha: dia, segunda: fuente.split(/\s+/)[0] });
  }
  return verificados;
}

/** Las kcal de una etiqueta cierran con sus macros: con 4/4/9 y 7, o con la fibra a 2 kcal (como cuentan en Europa y en Estados Unidos). */
function cierraLaEtiqueta(a) {
  const base = 4 * a.proteina + 9 * a.grasas + 7 * (a.alcohol ?? 0);
  const fibra = a.fibra ?? 0;
  const formas = [base + 4 * a.carbohidratos, base + 4 * a.carbohidratos + 2 * fibra, base + 4 * Math.max(0, a.carbohidratos - fibra) + 2 * fibra];
  return formas.some((k) => Math.abs(a.kcal - k) <= Math.max(15, 0.2 * a.kcal)) && a.proteina + a.carbohidratos + a.grasas <= 100.5;
}

/** El dígito de control de un EAN-13, EAN-8, UPC-A o GTIN-14. */
function codigoValido(codigo) {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(codigo)) return false;
  const digitos = [...codigo].map(Number);
  const control = digitos.pop();
  const suma = digitos.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === control;
}

// ------------------------------------------------------------ Lo que no cierra
// Lo máximo posible en 100 g de algo que se come, con margen: el colesterol de los sesos, el
// potasio del crémor tártaro, la vitamina A y la D del aceite de hígado de bacalao, el selenio de
// la nuez de Brasil, la cafeína del café instantáneo. Es el mismo tope de
// src/dominio/micronutrientes.ts (TOPE_POR_100G), que prueba src/comida/controles.test.ts.
const TOPES = {
  colesterol: 4000, potasio: 20000, calcio: 10000, hierro: 200, magnesio: 1500, fosforo: 15000, zinc: 200, selenio: 3000,
  vitaminaA: 35000, vitaminaC: 5000, vitaminaD: 400, vitaminaE: 300, vitaminaK: 3000, tiamina: 50, riboflavina: 50, niacina: 200,
  vitaminaB6: 50, folato: 6000, vitaminaB12: 150, cafeina: 8000,
};
const GRASAS = ['saturadas', 'trans', 'monoinsaturadas', 'poliinsaturadas'];

/**
 * Lo secundario que contradice a lo principal: más azúcares (o más fibra, en lo de USDA, que los
 * cuenta adentro) que carbohidratos, una grasa que es más que todas las grasas, o un micronutriente
 * imposible. Devuelve las claves que no cierran.
 */
function contradicciones(a, conFibra) {
  const malas = [];
  if (a.azucares > a.carbohidratos + 1) malas.push('azucares');
  if (conFibra && a.fibra > a.carbohidratos + 1) malas.push('fibra');
  for (const k of GRASAS) if (a[k] > a.grasas + 1) malas.push(k);
  for (const [k, tope] of Object.entries(TOPES)) if (a[k] > tope) malas.push(k);
  for (const k of ['fibra', 'azucares', 'saturadas', 'sodio', 'alcohol', ...CLAVES_MICROS]) if (a[k] < 0) malas.push(k);
  return malas;
}

// ------------------------------------------------------------ Armar
const alimentos = new Map();
const porciones = [];
const resumen = {};
let quitados = 0;
for (const base of Object.keys(BASES)) {
  const { nutrientes, fuera } = BASES[base];
  const archivos = leerZip(await bajar(base, BASES[base].url, BASES[base].nombre));
  const categoriaDe = base === 'fndds' ? new Map(csv(archivos.get('survey_fndds_food.csv')).map((s) => [s.fdc_id, s.wweia_category_number])) : null;
  const valores = new Map();
  for (const n of csv(archivos.get('food_nutrient.csv'))) {
    const clave = nutrientes[n.nutrient_id];
    if (!clave) continue;
    const v = valores.get(n.fdc_id) ?? {};
    v[clave] = Number(n.amount);
    valores.set(n.fdc_id, v);
  }
  let marcas = 0;
  let afuera = 0;
  for (const f of csv(archivos.get('food.csv'))) {
    const categoria = base === 'fndds' ? categoriaDe.get(f.fdc_id) : f.food_category_id;
    const v = valores.get(f.fdc_id);
    if (fuera.has(categoria) || !v || v.kcal === undefined) {
      afuera++;
      continue;
    }
    // En SR Legacy las marcas van en mayúsculas (QUAKER, KRAFT): fuera, salvo la nota de USDA, el
    // BBQ y lo de «varias marcas», que es genérico.
    if (base === 'sr' && !/assorted brands/.test(f.description) && /\b(?!USDA|BBQ\b)[A-Z][A-Z'&.-]{2,}\b/.test(f.description.replace(/\(Includes foods for USDA's Food Distribution Program\)/, ''))) {
      marcas++;
      continue;
    }
    const alimento = {
      ...v, id: Number(f.fdc_id), fuente: base, categoriaUsda: categoria,
      descripcion: f.description.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/, '').trim(),
      kcal: v.kcal, proteina: v.proteina ?? 0, carbohidratos: v.carbohidratos ?? 0, grasas: v.grasas ?? 0,
    };
    for (const k of contradicciones(alimento, true)) {
      delete alimento[k];
      quitados++;
    }
    alimentos.set(alimento.id, alimento);
  }
  const vistas = new Set();
  for (const p of csv(archivos.get('food_portion.csv')).sort((a, b) => Number(a.seq_num) - Number(b.seq_num))) {
    const id = Number(p.fdc_id);
    const gramos = Number(p.gram_weight);
    if (!alimentos.has(id) || !(gramos > 0)) continue;
    const en = porcionEnIngles(base, p);
    if (!en || vistas.has(`${id}|${en}|${gramos}`)) continue;
    vistas.add(`${id}|${en}|${gramos}`);
    porciones.push({ alimento: id, en, gramos });
  }
  resumen[base] = { alimentos: [...alimentos.values()].filter((a) => a.fuente === base).length, afuera, marcas };
}
const porAlimento = Map.groupBy(porciones, (p) => p.alimento);
const desechos = await desechosDeSr28();

// Los ids de lo que no es de USDA son negativos y no cambian nunca: propio#N es -N, receta#N es
// -(5000 + N) y producto#N es -(10000 + N).
const ID = { propio: (n) => (n >= 1 && n < 5000 ? -n : null), receta: (n) => (n >= 1 && n < 5000 ? -(5000 + n) : null), producto: (n) => (n >= 1 ? -(10000 + n) : null) };
const SECUNDARIOS = ['fibra', 'azucares', 'saturadas', 'sodio', 'alcohol', ...CLAVES_MICROS];
const curados = leerCurados();
const porDescripcion = new Map();
for (const a of alimentos.values()) porDescripcion.set(`${a.fuente}:${a.descripcion}`, a);
const errores = [];
const alias = [];
const recetas = [];
const codigos = new Map();
const usados = new Map();
const delaMarca = new Map();
let deOff = 0;
for (const g of curados) {
  // Los platos van después: sus ingredientes tienen que estar curados.
  if (g.origen.startsWith('receta#')) {
    recetas.push(g);
    continue;
  }
  let alimento;
  const propio = g.origen.match(/^(propio|producto)#(\d+) ([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+)$/);
  if (propio) {
    const [, tipo, n, kcal, proteina, carbohidratos, grasas] = propio;
    const id = ID[tipo](Number(n));
    if (id === null || alimentos.has(id)) {
      errores.push(`${g.donde}: ${tipo}#${n} ${id === null ? 'está fuera de rango' : `ya lo usa ${usados.get(id)}`}`);
      continue;
    }
    alimento = { id, fuente: tipo, descripcion: g.en, kcal: +kcal, proteina: +proteina, carbohidratos: +carbohidratos, grasas: +grasas };
    for (const k of SECUNDARIOS) if (g.detalles[k] !== undefined) alimento[k] = Number(g.detalles[k]);
    // Lo escrito a mano no se arregla solo: se corrige en el archivo. En una etiqueta, la fibra
    // puede ser más que los carbohidratos (en Europa, los carbohidratos no la cuentan).
    const malas = contradicciones(alimento, tipo === 'propio');
    if (malas.length) errores.push(`${g.donde}: ${malas.join(', ')} no cierra con los macros o no es posible`);
    alimentos.set(id, alimento);
  } else alimento = porDescripcion.get(g.origen);
  if (!alimento) {
    errores.push(`${g.donde}: no existe «${g.origen}»`);
    continue;
  }
  if (alimento.es) {
    errores.push(`${g.donde}: «${g.origen}» ya está curado como «${alimento.es}» (${usados.get(alimento.id)})`);
    continue;
  }
  usados.set(alimento.id, g.donde);
  Object.assign(alimento, { es: g.es, en: g.en, categoria: g.categoria, propias: g.porciones, detalles: g.detalles, donde: g.donde, paises: g.paises ?? null, variante: g.variante });
  for (const a of g.alias) for (const region of a.regiones) alias.push({ alimento: alimento.id, texto: a.texto, region, principal: a.principal && region !== null, idioma: a.idioma });
}

// Los platos: los valores por 100 g de lo terminado salen de los ingredientes. De lo secundario, lo
// que un ingrediente no dice cuenta como cero; lo que no dice ninguno, no está. Un plato puede ser
// ingrediente de otro que venga después.
// Un nombre en español es de un solo alimento: si no, un plato que lo usa no sabría cuál es. Un producto de marca puede
// llamarse igual en dos países («Sprite»).
const porEspanol = new Map();
for (const a of alimentos.values()) {
  if (!a.es) continue;
  const antes = porEspanol.get(a.es);
  if (antes && antes.fuente !== 'producto' && a.fuente !== 'producto') errores.push(`${a.donde}: «${a.es}» ya es otro alimento (${antes.donde})`);
  porEspanol.set(a.es, a);
}
const ingredientes = [];
const pesosFinales = [];
for (const g of recetas) {
  const m = g.origen.match(/^receta#(\d+) (.+?)(?: → ([\d.]+))?$/);
  const id = m ? ID.receta(Number(m[1])) : null;
  if (!m || id === null || alimentos.has(id)) {
    errores.push(`${g.donde}: ${!m ? 'la receta no se entiende' : id === null ? 'el número está fuera de rango' : `receta#${m[1]} ya la usa ${usados.get(id)}`}`);
    continue;
  }
  const lista = m[2].split(' · ').map((x) => {
    const corte = x.lastIndexOf(' ');
    return { nombre: x.slice(0, corte).trim(), gramos: Number(x.slice(corte + 1)) };
  });
  const malos = lista.filter((i) => !porEspanol.has(i.nombre) || !(i.gramos > 0));
  if (malos.length) {
    errores.push(`${g.donde}: no conozco ${malos.map((i) => `«${i.nombre}»`).join(', ')}`);
    continue;
  }
  const peso = m[3] ? Number(m[3]) : lista.reduce((s, i) => s + i.gramos, 0);
  const valores = {};
  for (const clave of ['kcal', 'proteina', 'carbohidratos', 'grasas', ...SECUNDARIOS]) {
    const conDato = lista.filter((i) => porEspanol.get(i.nombre)[clave] != null);
    if (!conDato.length && SECUNDARIOS.includes(clave)) continue;
    valores[clave] = conDato.reduce((s, i) => s + porEspanol.get(i.nombre)[clave] * i.gramos, 0) / peso;
  }
  if (porEspanol.has(g.es)) {
    errores.push(`${g.donde}: «${g.es}» ya es otro alimento (${usados.get(porEspanol.get(g.es).id)})`);
    continue;
  }
  const plato = { id, fuente: 'receta', descripcion: g.en, ...valores, es: g.es, en: g.en, categoria: g.categoria, propias: g.porciones, detalles: g.detalles, donde: g.donde, paises: g.paises ?? null, variante: g.variante };
  alimentos.set(id, plato);
  porEspanol.set(g.es, plato);
  usados.set(id, g.donde);
  for (const i of lista) ingredientes.push([id, porEspanol.get(i.nombre).id, i.gramos]);
  pesosFinales.push([id, peso]);
  for (const a of g.alias) for (const region of a.regiones) alias.push({ alimento: id, texto: a.texto, region, principal: a.principal && region !== null, idioma: a.idioma });
}

// Los detalles de cómo se mide (spec/nutricion.md, «Cómo se miden los alimentos»).
const TAZA_ML = 236.588;
const ONZA_ML = 29.5735;
for (const a of alimentos.values()) {
  const d = a.detalles;
  if (!d) continue;
  const donde = a.donde;
  if (d.crudo) {
    const crudo = porEspanol.get(d.crudo);
    if (!crudo) errores.push(`${donde}: no conozco la versión cruda «${d.crudo}»`);
    else if (crudo.detalles?.crudo) errores.push(`${donde}: «${d.crudo}» es cocido: la versión cruda no puede tener a su vez una cruda`);
    else if (crudo.id === a.id) errores.push(`${donde}: un alimento no es su propia versión cruda`);
    else a.crudo = crudo.id;
  }
  if (d.desecho) {
    const sr = a.fuente === 'sr' ? desechos.get(a.descripcion) : null;
    const m = d.desecho === true ? null : String(d.desecho).match(/^([\d.]+)(?:\s+(.+?))?$/);
    if (d.desecho !== true && !m) errores.push(`${donde}: el desecho se escribe «desecho», «desecho=36» o «desecho=36 cáscara»`);
    const fraccion = m ? Number(m[1]) / 100 : sr?.fraccion;
    let que = null;
    if (m?.[2]) {
      const [es, en] = m[2].split('/').map((x) => x.trim());
      que = { es, en: en ?? es.split(' y ').map((x) => enIngles(x, a.categoria)).join(' and ') };
      if (/undefined/.test(que.en)) errores.push(`${donde}: «${es}» no lo sé decir en inglés: «desecho=${m[1]} ${es}/…»`);
    } else if (sr) que = queSeDesecha(sr.que);
    if (!(fraccion > 0 && fraccion < 0.9)) errores.push(`${donde}: ${sr || m ? `el desecho (${fraccion}) no es posible` : 'USDA no dice qué parte no se come: «desecho=N qué»'}`);
    else if (!que) errores.push(`${donde}: no sé qué es lo que no se come («${sr?.que}»): «desecho=${Math.round(fraccion * 100)} qué»`);
    else Object.assign(a, { desecho: fraccion, queDesecho: que });
  }
  if (d.ml || d.densidad) {
    let densidad = d.densidad && d.densidad !== true ? Number(d.densidad) : null;
    if (!densidad) {
      // Primero lo medido por USDA: la taza o la onza líquida. Si no hay, una porción que dice sus ml
      // («1 vaso (200 ml)»), y al final una taza propia. Antes una taza propia de «(240 ml)» se tomaba
      // como una de USDA, de 236,6 ml.
      const deUsda = porAlimento.get(a.id) ?? [];
      const propias = (a.propias ?? []).map((p) => ({ en: p.en ?? '', es: p.es, gramos: p.gramos }));
      const mlDe = (p) => `${p.en} ${p.es ?? ''}`.match(/\((\d+(?:[.,]\d+)?)\s*ml\)/i);
      const taza = (lista) => lista.find((p) => /^1 cup\b/i.test(p.en) && !mlDe(p));
      const onza = deUsda.find((p) => /^1 fl oz\b/i.test(p.en));
      const conMl = [...deUsda, ...propias].find((p) => mlDe(p));
      const tazaDeUsda = taza(deUsda);
      const tazaPropia = taza(propias);
      densidad = tazaDeUsda ? tazaDeUsda.gramos / TAZA_ML
        : onza ? onza.gramos / ONZA_ML
          : conMl ? conMl.gramos / Number(mlDe(conMl)[1].replace(',', '.'))
            : tazaPropia ? tazaPropia.gramos / TAZA_ML : null;
    }
    if (!(densidad >= 0.3 && densidad <= 2)) errores.push(`${donde}: ${densidad ? `la densidad (${densidad}) no es posible` : 'no hay una taza ni una onza líquida para sacar la densidad: «densidad=…»'}`);
    else a.densidad = Math.round(densidad * 1000) / 1000;
  }
  if (d.aceite) {
    if (d.aceite !== true && d.aceite !== 'incluido') errores.push(`${donde}: el aceite es «aceite» (se pregunta) o «aceite=incluido» (frito)`);
    a.aceite = d.aceite === true ? 'preguntar' : 'incluido';
  }
  if (d.marca) {
    a.marca = String(d.marca);
    // El lugar en que sale al buscar la marca: el que diga la línea o, si no, el orden del archivo.
    const hasta = delaMarca.get(a.marca) ?? 0;
    // Lo curado a mano, antes que lo de Open Food Facts (que dice su orden).
    a.ordenMarca = d.orden !== undefined ? 1000 + Number(d.orden) : hasta;
    delaMarca.set(a.marca, hasta + 1);
  }
  if (d.ean) {
    for (const codigo of String(d.ean).split(',').map((c) => c.trim())) {
      if (!codigoValido(codigo)) errores.push(`${donde}: el código ${codigo} no es un EAN o UPC válido`);
      else if (codigos.has(codigo)) errores.push(`${donde}: el código ${codigo} ya es de ${usados.get(codigos.get(codigo))}`);
      else codigos.set(codigo, a.id);
    }
  }
  if (d.off) {
    a.atribucion = 'off';
    deOff++;
  }
  // La comida de las cadenas (alimentos/cadenas.txt): de dónde salen sus valores y si son una estimación.
  if (d.fuente) a.fuenteTexto = String(d.fuente);
  if (d.aproximado) a.aproximado = 1;
  if (d.aproximado && !d.fuente) errores.push(`${donde}: lo aproximado dice de dónde sale («fuente=…»)`);
}

// Lo verificado: primero lo comparado con una segunda fuente; después los platos con todos sus
// ingredientes verificados (en el orden en que se armaron: un plato puede ser ingrediente de otro);
// y los productos cuya etiqueta cierra.
const hoy = new Date().toISOString().slice(0, 10);
const verificados = leerVerificacion();
for (const a of alimentos.values()) {
  const v = a.es && verificados.get(a.es);
  if (v) Object.assign(a, { verificado: v.fecha, segunda: v.segunda });
}
for (const [plato] of pesosFinales) {
  const a = alimentos.get(plato);
  const suyos = ingredientes.filter(([p]) => p === plato).map(([, i]) => alimentos.get(i));
  if (!a.verificado && suyos.every((i) => i.verificado)) Object.assign(a, { verificado: suyos.map((i) => i.verificado).sort().at(-1), segunda: 'ingredientes' });
}
for (const a of alimentos.values()) if (a.fuente === 'producto' && !a.verificado && !a.aproximado && cierraLaEtiqueta(a)) Object.assign(a, { verificado: hoy, segunda: 'etiqueta' });

if (errores.length) {
  console.error(errores.join('\n'));
  process.exit(1);
}

// En una cadena, primero lo principal, después los combos y al final lo demás: es lo que se busca al escribir su nombre.
// Se mira sin la marca: si no, «Burger King» hace principales a sus papas y sus helados. La porción de una pizzería es
// de pizza o de fainá, y la Big Box es un combo.
const PRINCIPAL = /hamburguesa|burger|big mac|cuarto|mcn[ií]fica|stacker|whopper|\bsub\b|pizza|s[aá]nd?wich|wrap|pancho|chivito|milanesa|mega\b|^taste\b|king bacon|chicken crispy|big king|porci[oó]n de/i;
const COMBO = /\b(combo|mccombo|cajita|big box)\b/i;
const lugarEnLaCadena = (a) => {
  const nombre = a.es.replace(a.marca, '').trim();
  return COMBO.test(nombre) ? 1 : PRINCIPAL.test(nombre) ? 0 : 2;
};
for (const lista of Map.groupBy([...alimentos.values()].filter((a) => a.marca && a.categoria === 'comida rapida'), (a) => a.marca).values()) {
  lista.sort((x, y) => lugarEnLaCadena(x) - lugarEnLaCadena(y) || x.ordenMarca - y.ordenMarca).forEach((a, i) => { a.ordenMarca = i; });
}

const normalizado = (texto) => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const salida = process.env.SALIDA ? join(raiz, process.env.SALIDA) : join(raiz, 'assets/alimentos.db');
rmSync(salida, { force: true });
mkdirSync(dirname(salida), { recursive: true });
const db = new DatabaseSync(salida);
db.exec(`
  PRAGMA page_size = 4096;
  PRAGMA user_version = ${ESQUEMA};
  -- Un alimento por fila, con los valores por 100 g de lo que se come. Los de USDA llevan su fdc_id; los demás, ids negativos.
  CREATE TABLE alimentos (
    id INTEGER PRIMARY KEY,
    fuente TEXT NOT NULL,
    descripcion TEXT NOT NULL,
    nombre_es TEXT,
    nombre_en TEXT,
    categoria TEXT,
    kcal REAL NOT NULL,
    proteina REAL NOT NULL,
    carbohidratos REAL NOT NULL,
    grasas REAL NOT NULL,
    -- Lo secundario: lo que no se sabe queda en null (no es cero). El sodio, en mg.
    fibra REAL,
    azucares REAL,
    saturadas REAL,
    sodio REAL,
    alcohol REAL,
    porcion INTEGER,
    -- La marca de un producto y el lugar en que sale al buscarla: las hamburguesas de una cadena, antes que sus postres.
    orden_marca INTEGER,
    -- Cómo se mide: la marca de un producto; lo que se toma, en g por ml; la parte que no se come y
    -- qué es; si se pregunta por el aceite ('preguntar') o ya lo tiene ('incluido'); en lo cocido,
    -- su versión cruda; y de dónde salen los datos, si hay que nombrarlo ('off': Open Food Facts).
    marca TEXT,
    densidad REAL,
    desecho REAL,
    desecho_es TEXT,
    desecho_en TEXT,
    aceite TEXT,
    crudo INTEGER,
    atribucion TEXT,
    -- La comida de una cadena: de dónde salen los valores, como se muestra («McDonald's Uruguay,
    -- información nutricional, 2025»), y 1 si son una estimación de Moss y no un dato oficial.
    fuente_texto TEXT,
    aproximado INTEGER,
    -- Verificado: el día y con qué. Una segunda fuente oficial ('cnf:…', 'taco:…', spec/fuentes.md),
    -- 'ingredientes' (un plato con todos sus ingredientes verificados) o 'etiqueta' (un producto
    -- cuya etiqueta cierra). Sin verificar, null.
    verificado TEXT,
    segunda TEXT,
    -- Dónde se vende, en códigos ISO 3166-1 separados por espacio («AR PY UY»); null, en todos lados.
    -- Lo dice su archivo de alimentos/, con «@paises» o «paises=».
    paises TEXT,
    -- 1 en las variantes de lo de siempre («@variantes» en su archivo): al buscar salen después.
    variante INTEGER,
    -- Los micronutrientes, en las unidades de USDA (herramientas/alimentos.mjs, MICROS); lo que no se sabe, null.
    ${CLAVES_MICROS.map((k) => `${k} REAL`).join(', ')}
  );
  CREATE INDEX alimentos_por_crudo ON alimentos (crudo) WHERE crudo IS NOT NULL;
  -- La porción es un peso: «1 pechuga» son 145 g. Sin traducción, 'es' es null.
  CREATE TABLE porciones (id INTEGER PRIMARY KEY, alimento INTEGER NOT NULL, en TEXT NOT NULL, es TEXT, gramos REAL NOT NULL);
  CREATE INDEX porciones_por_alimento ON porciones (alimento);
  -- Los nombres de cada región. 'principal' es el que se muestra ahí (palta en Uruguay, aguacate en México).
  CREATE TABLE alias (alimento INTEGER NOT NULL, texto TEXT NOT NULL, region TEXT, principal INTEGER NOT NULL);
  CREATE INDEX alias_por_alimento ON alias (alimento);
  -- Los códigos de barras de los productos.
  CREATE TABLE codigos (codigo TEXT PRIMARY KEY, alimento INTEGER NOT NULL) WITHOUT ROWID;
  -- Todo lo que se busca, un texto por fila, y sus dos índices: palabras con prefijos y trigramas.
  CREATE TABLE textos (id INTEGER PRIMARY KEY, alimento INTEGER NOT NULL, idioma TEXT NOT NULL, region TEXT, principal INTEGER NOT NULL, texto TEXT NOT NULL);
  CREATE VIRTUAL TABLE palabras USING fts5(texto, content = 'textos', content_rowid = 'id', tokenize = 'unicode61 remove_diacritics 2', prefix = '2 3');
  CREATE VIRTUAL TABLE trigramas USING fts5(texto, content = 'textos', content_rowid = 'id', tokenize = 'trigram remove_diacritics 1');
  CREATE TABLE datos (clave TEXT PRIMARY KEY, valor TEXT NOT NULL);
  -- Los platos que son recetas: lo que pesan terminados y sus ingredientes, para mostrar de dónde salen sus valores.
  CREATE TABLE recetas (plato INTEGER PRIMARY KEY, peso_final REAL NOT NULL);
  CREATE TABLE ingredientes (plato INTEGER NOT NULL, ingrediente INTEGER NOT NULL, gramos REAL NOT NULL);
`);
db.exec('BEGIN');
const COLUMNAS = ['id', 'fuente', 'descripcion', 'nombre_es', 'nombre_en', 'categoria', 'kcal', 'proteina', 'carbohidratos', 'grasas', 'fibra', 'azucares', 'saturadas', 'sodio', 'alcohol',
  'porcion', 'marca', 'orden_marca', 'densidad', 'desecho', 'desecho_es', 'desecho_en', 'aceite', 'crudo', 'atribucion', 'fuente_texto', 'aproximado', 'verificado', 'segunda', 'paises', 'variante', ...CLAVES_MICROS];
const ponerAlimento = db.prepare(`INSERT INTO alimentos (${COLUMNAS.join(', ')}) VALUES (${COLUMNAS.map(() => '?').join(', ')})`);
const ponerPorcion = db.prepare('INSERT INTO porciones (alimento, en, es, gramos) VALUES (?, ?, ?, ?)');
const ponerAlias = db.prepare('INSERT INTO alias VALUES (?, ?, ?, ?)');
const ponerTexto = db.prepare('INSERT INTO textos (alimento, idioma, region, principal, texto) VALUES (?, ?, ?, ?, ?)');
const redondo = (n) => Math.round(n * 100) / 100;
// Lo chico con tres cifras: 0,004 mg de B12 no es cero.
const fino = (n) => (n === undefined || n === null ? null : n < 1 ? Math.round(n * 1000) / 1000 : n < 100 ? redondo(n) : Math.round(n * 10) / 10);
let sinTraducir = 0;
const textosSinTraducir = new Map();
for (const a of [...alimentos.values()].sort((x, y) => x.id - y.id)) {
  const tal = (n) => (n === undefined ? null : redondo(n));
  ponerAlimento.run(
    a.id, a.fuente, a.descripcion, a.es ?? null, a.en ?? null, a.categoria ?? null, redondo(a.kcal), redondo(a.proteina), redondo(a.carbohidratos), redondo(a.grasas),
    tal(a.fibra), tal(a.azucares), tal(a.saturadas), tal(a.sodio), tal(a.alcohol), null,
    a.marca ?? null, a.ordenMarca ?? null, a.densidad ?? null, a.desecho ?? null, a.queDesecho?.es ?? null, a.queDesecho?.en ?? null, a.aceite ?? null, a.crudo ?? null, a.atribucion ?? null, a.fuenteTexto ?? null, a.aproximado ?? null,
    a.verificado ?? null, a.segunda ?? null, a.paises ?? null, a.variante ? 1 : null, ...CLAVES_MICROS.map((k) => fino(a[k])),
  );
  // De los curados: primero sus porciones (la primera es la de siempre); de USDA, solo las que
  // tienen traducción. Una porción propia sin inglés toma el de la de USDA que pesa lo mismo.
  const deUsda = porAlimento.get(a.id) ?? [];
  const lista = (a.propias ?? []).map((p) => ({ en: p.en ?? deUsda.find((u) => u.gramos === p.gramos)?.en ?? 'Serving', es: p.es, gramos: p.gramos }));
  for (const p of deUsda) {
    const es = porcionEnEspanol(p.en);
    if (a.es && !es) {
      sinTraducir++;
      const forma = p.en.replace(/^[\d½¼¾⅓⅔⅛/.,-]+\s*/, '# ');
      textosSinTraducir.set(forma, (textosSinTraducir.get(forma) ?? 0) + 1);
      continue;
    }
    // USDA repite porciones casi iguales («1 cucharada» de 14 y de 14,2 g): queda la primera.
    if (lista.some((x) => x.gramos === p.gramos || (es ? x.es === es : x.en === p.en))) continue;
    lista.push({ en: p.en, es, gramos: p.gramos });
  }
  let primera = null;
  for (const p of lista) {
    const { lastInsertRowid } = ponerPorcion.run(a.id, p.en, p.es, p.gramos);
    primera ??= Number(lastInsertRowid);
  }
  if (primera) db.prepare('UPDATE alimentos SET porcion = ? WHERE id = ?').run(primera, a.id);
  ponerTexto.run(a.id, 'en', null, 0, a.descripcion);
  if (a.en && a.en !== a.descripcion) ponerTexto.run(a.id, 'en', null, 0, a.en);
  if (a.es) ponerTexto.run(a.id, 'es', null, 0, a.es);
  // Un producto se encuentra también por su marca: «leche conaprole». Y por su marca sin signos, como se
  // escribe en el teléfono: «kelloggs», «lays», «mcdonalds», «cocacola».
  if (a.marca) {
    const sinSignos = a.marca.replace(/[^\p{L}\p{N}]+/gu, '');
    const conMarca = (nombre, marca) => (normalizado(nombre).split(' ').join('').includes(normalizado(marca).split(' ').join('')) ? null : `${nombre} ${marca}`);
    for (const [idioma, nombre] of [['es', a.es], ['en', a.en]]) {
      const texto = conMarca(nombre, a.marca);
      if (texto) ponerTexto.run(a.id, idioma, null, 0, texto);
      if (sinSignos !== a.marca) ponerTexto.run(a.id, idioma, null, 0, `${nombre} ${sinSignos}`);
    }
  }
}
// Los de inglés solo se buscan: la tabla de alias es la de los nombres de cada región, en español. Un mismo alias en
// inglés en dos alimentos no sabría cuál poner primero.
const aliasEnIngles = new Map();
for (const a of alias) {
  if (a.idioma === 'en') {
    const clave = a.texto.toLowerCase();
    if (aliasEnIngles.has(clave) && aliasEnIngles.get(clave) !== a.alimento) throw new Error(`el alias en inglés «${a.texto}» está en dos alimentos`);
    aliasEnIngles.set(clave, a.alimento);
    ponerTexto.run(a.alimento, 'en', null, 0, a.texto);
    continue;
  }
  ponerAlias.run(a.alimento, a.texto, a.region, a.principal ? 1 : 0);
  ponerTexto.run(a.alimento, 'es', a.region, a.principal ? 1 : 0, a.texto);
}
for (const [codigo, alimento] of codigos) db.prepare('INSERT INTO codigos VALUES (?, ?)').run(codigo, alimento);
for (const [plato, peso] of pesosFinales) db.prepare('INSERT INTO recetas VALUES (?, ?)').run(plato, peso);
for (const [plato, ingrediente, gramos] of ingredientes) db.prepare('INSERT INTO ingredientes VALUES (?, ?, ?)').run(plato, ingrediente, gramos);
const fuentes = [`USDA FoodData Central: ${BASES.fndds.nombre} y ${BASES.sr.nombre} (dominio público)`];
if (deOff) fuentes.push('Open Food Facts (ODbL, openfoodfacts.org)');
db.prepare('INSERT INTO datos VALUES (?, ?)').run('fuentes', fuentes.join('; '));
db.prepare('INSERT INTO datos VALUES (?, ?)').run('armada', new Date().toISOString().slice(0, 10));
db.exec('COMMIT');
db.exec(`INSERT INTO palabras (palabras) VALUES ('rebuild'); INSERT INTO trigramas (trigramas) VALUES ('rebuild');`);
db.exec(`INSERT INTO palabras (palabras) VALUES ('optimize'); INSERT INTO trigramas (trigramas) VALUES ('optimize'); VACUUM;`);
db.close();
// La versión que ve el teléfono: con una base nueva, la copia otra vez (src/comida/base.ts).
if (!process.env.SALIDA) {
  const version = createHash('sha1').update(readFileSync(salida)).digest('hex').slice(0, 10);
  const aviso = '// La escribe `npm run alimentos`: cambia con cada base nueva, así el teléfono la copia otra vez.';
  writeFileSync(join(raiz, 'src/comida/version-de-la-base.ts'), `${aviso}\nexport const VERSION_DE_LA_BASE = '${version}';\n`);
}

const cuantos = (f) => [...alimentos.values()].filter(f).length;
console.log(`FNDDS: ${resumen.fndds.alimentos} alimentos (${resumen.fndds.afuera} afuera)`);
console.log(`SR Legacy: ${resumen.sr.alimentos} alimentos (${resumen.sr.afuera} afuera y ${resumen.sr.marcas} de marcas)`);
console.log(`Curados: ${curados.length}, con ${alias.length} alias: ${recetas.length} platos como recetas, ${cuantos((a) => a.fuente === 'producto')} productos (${deOff} de Open Food Facts) y ${codigos.size} códigos de barras.`);
console.log(`Cómo se miden: ${cuantos((a) => a.crudo)} cocidos con su versión cruda, ${cuantos((a) => a.desecho)} con parte que no se come, ${cuantos((a) => a.densidad)} líquidos y ${cuantos((a) => a.aceite === 'preguntar')} que preguntan por el aceite.`);
const porPais = Map.groupBy([...alimentos.values()].filter((a) => a.paises), (a) => a.paises);
console.log(`Solo en algunos países: ${[...porPais].map(([p, l]) => `${l.length} en ${p}`).join(', ') || 'nada'}; lo demás, en todos lados.`);
console.log(`Porciones de USDA sin traducir en los curados: ${sinTraducir}.`);
const verificadosPor = (segunda) => cuantos((a) => a.verificado && (segunda ? a.segunda === segunda : !['ingredientes', 'etiqueta'].includes(a.segunda)));
console.log(`Verificados: ${verificadosPor()} con una segunda fuente, ${verificadosPor('ingredientes')} platos por sus ingredientes y ${verificadosPor('etiqueta')} productos por su etiqueta, de ${cuantos((a) => a.es)} curados.`);
console.log(`Con micronutrientes: ${cuantos((a) => a.calcio != null)} con calcio, ${cuantos((a) => a.vitaminaC != null)} con vitamina C; ${quitados} valores de USDA que no cierran, quitados.`);
console.log(`${salida.replace(raiz, '').slice(1)}: ${(statSync(salida).size / 1048576).toFixed(1)} MB`);
// Para ampliar la tabla de traducción: VER_PORCIONES=1 npm run alimentos
if (process.env.VER_PORCIONES) {
  console.log([...textosSinTraducir].sort((a, b) => b[1] - a[1]).slice(0, 80).map(([t, n]) => `${n} ${t}`).join(' | '));
}
