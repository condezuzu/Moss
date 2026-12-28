// Arma alimentos/marcas.txt: los productos de marca que se consiguen en Uruguay, de Open Food Facts
// (.cache/off/, lo baja herramientas/bajar-marcas.mjs). Entra lo que tiene a Uruguay entre sus países; de lo
// cargado en Argentina, solo las marcas que se venden acá (MARCAS); y de otros países de la región, solo
// las marcas globales que nadie cargó con Uruguay (DE_AFUERA), con menos productos y marcadas «aproximado»,
// porque la etiqueta es de otro país. De cada producto, solo si los valores son por 100 g y posibles, si las
// kcal cierran con los macros (la fibra y el alcohol cuentan) y si tiene un código válido. Lo que ya está en
// productos.txt, curado a mano, no se repite. El mismo producto en varios tamaños va en una línea con todos
// sus códigos. Dentro de cada marca, lo más escaneado primero: ese es el orden en que aparece al buscar la
// marca. Un producto conserva su número al rearmar: lo que ya se anotó apunta a él.
// Después arma alimentos/marcas-afuera.txt: de cada mercado grande de afuera (Estados Unidos, España, México, Chile y
// Colombia; .cache/off/paises.tsv), lo más popular ahí según Open Food Facts (popularity_tags: lo más escaneado en ese
// país en los dos años más recientes) que pasa los mismos filtros, con el nombre en el idioma de su país (inglés en
// Estados Unidos, español en los demás) y la marca como venga, escrita siempre igual (MISMA_MARCA). Un producto entra
// por un país solo si es popular en ese país. Cada línea dice en qué países se vende («paises=»). Lo que ya está por
// código en otro archivo (marcas.txt, productos.txt, cadenas.txt, globales.txt…) no se repite, y marcas.txt no mira
// este archivo: lo de Uruguay va primero. Los números, desde el 20000.
// Uso: node herramientas/marcas.mjs   → después, npm run alimentos y npm run alimentos:verificar

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LINEAS } from './lineas-de-marcas.mjs';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
// Hasta tantos productos por marca: lo poco escaneado de una marca enorme es ruido, y la base tiene un tope.
const TOPE_POR_MARCA = 70;
const TOPE_DE_AFUERA = 14;
const PRIMER_NUMERO = 2000;
// De cada mercado de afuera, lo que fue popular ahí los dos años más recientes: en Estados Unidos y España, que tienen
// mucho más, entre los 5000 más escaneados los dos años. Lo de más abajo es ruido, y la base va entera en la app y tiene
// un tope (verificar-alimentos.mjs).
const ENTRE_LOS = { US: 5000, ES: 5000, MX: 100000, CL: 100000, CO: 100000 };
const PRIMER_NUMERO_DE_AFUERA = 20000;
// La misma marca con otro nombre, en la de afuera (la clave es sin tildes ni signos). Lo que solo cambia en mayúsculas,
// tildes, apóstrofes o espacios («Member’s Mark», «Members Mark») ya va junto, con la forma más usada.
const MISMA_MARCA = {
  mercadona: 'Hacendado', kirkland: 'Kirkland Signature', 'kirkland organic': 'Kirkland Signature', 'galletas gullon': 'Gullón', gullon: 'Gullón',
  'galletas artiach': 'Artiach', 'chocolates valor': 'Valor', 'casa santiveri': 'Santiveri', 'calidad pascual': 'Pascual', 'lactalis puleva': 'Puleva',
  'campofrio food group': 'Campofrío', 'elpozo alimentacion': 'ElPozo', 'argal alimentacion': 'Argal', 'noel alimentaria': 'Noel', 'aldi central de compras': 'Aldi',
  'grupo penafiel': 'Peñafiel', 'iansa agro': 'Iansa', 'clif bar': 'Clif', 'quaker oats': 'Quaker', 'blue diamond almonds': 'Blue Diamond', 'kodiak cakes': 'Kodiak',
  'king arthur baking': 'King Arthur', 'nature s path organic': "Nature's Path", 'nature s path foods': "Nature's Path", 'cascadian farm organic': 'Cascadian Farm',
  'cascadian farms organic': 'Cascadian Farm', 'lesser evil snacks': 'Lesser Evil', 'late july snacks': 'Late July', 'the coca cola': 'Coca-Cola', 'pepsi cola': 'Pepsi',
  'great value organic': 'Great Value', 'organic great value': 'Great Value', 'kellog s': "Kellogg's", 'kellogg s produits aliment': "Kellogg's", 'mission foods iberia': 'Mission',
  'weetabix limited': 'Weetabix', 'egidio galbani': 'Galbani', 'pastificio lucio garofalo': 'Garofalo', 'precio lider': 'Precio Líder', lider: 'Líder',
  'consum s coop v': 'Consum', 'eroski s coop': 'Eroski', kellogs: "Kellogg's", 'unilever nederland b v': 'Unilever', 'penafiel bebidas': 'Peñafiel', 'danone portugal': 'Danone',
  'corporacion economica damm': 'Damm', 'gestion fuente liviana': 'Fuente Liviana', 'food for life baking co': 'Food For Life', 'mondelez int': 'Mondelez',
  'lundberg family farms': 'Lundberg', 'ifa eliges': 'Eliges', 'arla foods a m b a': 'Arla', 'grupo bimbo s a b de c v': 'Bimbo', 'grupo bimbo': 'Bimbo',
  'hochland polska sp z o o': 'Hochland', 'bolletje b v': 'Bolletje', 'h j heinz b v': 'Heinz',
};

const llano = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// Las marcas de un supermercado de acá, como se escriben. La clave es sin tildes ni signos.
const MARCAS = new Map(Object.entries({
  nesquik: 'Nesquik', nesquick: 'Nesquik', nestle: 'Nestlé', 'kellogg s': "Kellogg's", kellogg: "Kellogg's", kelloggs: "Kellogg's", kellog: "Kellogg's", quaker: 'Quaker', granix: 'Granix', cerealitas: 'Cerealitas', nescafe: 'Nescafé',
  toddy: 'Toddy', 'la virginia': 'La Virginia', cabrales: 'Cabrales', dolca: 'Dolca', zucaritas: "Kellogg's",
  conaprole: 'Conaprole', parmalat: 'Parmalat', claldy: 'Claldy', calcar: 'Calcar', danone: 'Danone', ser: 'Ser', yogurisimo: 'Yogurísimo', activia: 'Activia', danonino: 'Danonino',
  bagley: 'Bagley', terrabusi: 'Terrabusi', arcor: 'Arcor', oreo: 'Oreo', mauri: 'Mauri', famosa: 'Famosa', 'maestro cubano': 'Maestro Cubano', portezuelo: 'Portezuelo', jorgito: 'Jorgito', havanna: 'Havanna', guaymallen: 'Guaymallén',
  tita: 'Tita', rhodesia: 'Rhodesia', milka: 'Milka', 'club social': 'Club Social', pepitos: 'Pepitos', criollitas: 'Criollitas', sonrisas: 'Sonrisas', chocolinas: 'Chocolinas', melba: 'Melba', traviata: 'Traviata', express: 'Express',
  mana: 'Maná', hogarenas: 'Hogareñas', bimbo: 'Bimbo', fargo: 'Fargo', 'los sorchantes': 'Los Sorchantes', bauducco: 'Bauducco', marinela: 'Marinela', cachafaz: 'Cachafaz', 'capitan del espacio': 'Capitán del Espacio',
  'coca cola': 'Coca-Cola', cocacola: 'Coca-Cola', coke: 'Coca-Cola', pepsi: 'Pepsi', pepsico: 'Pepsi', sprite: 'Sprite', fanta: 'Fanta', schweppes: 'Schweppes', '7up': '7 Up', '7 up': '7 Up', 'paso de los toros': 'Paso de los Toros', mirinda: 'Mirinda', salus: 'Salus', matutina: 'Matutina',
  villavicencio: 'Villavicencio', ades: 'Ades', 'del valle': 'Del Valle', baggio: 'Baggio', cepita: 'Cepita', citric: 'Citric', powerade: 'Powerade', gatorade: 'Gatorade', 'red bull': 'Red Bull', speed: 'Speed', monster: 'Monster', 'monster energy': 'Monster',
  aquarius: 'Aquarius', levite: 'Levité', tang: 'Tang', clight: 'Clight', bc: 'BC', frutte: 'Frutté', nix: 'Nix', h2oh: 'H2OH',
  'lay s': "Lay's", lays: "Lay's", pringles: 'Pringles', doritos: 'Doritos', cheetos: 'Cheetos', ruffles: 'Ruffles', pehuamar: 'Pehuamar', '3d': '3D', krachitos: 'Krachitos', twistos: 'Twistos', saladix: 'Saladix',
  'bon o bon': 'Bon o Bon', cofler: 'Cofler', nucrem: 'Nucrem', cadbury: 'Cadbury', garoto: 'Garoto', lacta: 'Lacta', aguila: 'Águila', mogul: 'Mogul', beldent: 'Beldent', billiken: 'Billiken', sugus: 'Sugus', kinder: 'Kinder',
  ferrero: 'Ferrero', 'ferrero rocher': 'Ferrero', 'societe des produits nestle': 'Nestlé', toblerone: 'Toblerone', nutella: 'Nutella', snickers: 'Snickers', 'm m s': "M&M's", 'kit kat': 'Kit Kat', kitkat: 'Kit Kat', shot: 'Shot', 'hellmann s': "Hellmann's", hellmanns: "Hellmann's", fanacoa: 'Fanacoa', natura: 'Natura', knorr: 'Knorr', maggi: 'Maggi',
  'la campagnola': 'La Campagnola', adria: 'Adria', 'las acacias': 'Las Acacias', 'don vicente': 'Don Vicente', lucchetti: 'Lucchetti', matarazzo: 'Matarazzo', saman: 'Saman', 'green chef': 'Green Chef', optimo: 'Óptimo', cocinero: 'Cocinero',
  canarias: 'Canarias', sara: 'Sara', baldo: 'Baldo', taragui: 'Taragüi', rosamonte: 'Rosamonte', puritas: 'Puritas', heinz: 'Heinz', savora: 'Savora', alco: 'Alco', cica: 'Cica',
  schneck: 'Schneck', cattivelli: 'Cattivelli', 'la constancia': 'La Constancia', centenario: 'Centenario', ottonello: 'Ottonello', paladini: 'Paladini', swift: 'Swift',
  pilsen: 'Pilsen', patricia: 'Patricia', zillertal: 'Zillertal', 'stella artois': 'Stella Artois', heineken: 'Heineken', corona: 'Corona', crufi: 'Crufi', ena: 'ENA', 'star nutrition': 'Star Nutrition', 'gold nutrition': 'Gold Nutrition',
}));
// Las dueñas de otras marcas: «Sprite» es Sprite, aunque Open Food Facts diga Coca-Cola.
const DUENAS = new Set(['Nestlé', 'Arcor', 'Danone', 'Coca-Cola', 'Pepsi']);
const DE_LAS_DUENAS = ['Sprite', 'Fanta', 'Cepita', 'Del Valle', 'Powerade', 'Schweppes', 'Aquarius', 'Ades', 'Mirinda', '7 Up', 'Gatorade', 'H2OH', 'Paso de los Toros', 'Cheetos', 'Doritos', "Lay's", 'Ruffles', '3D', 'Pehuamar', 'Twistos', 'Quaker', 'Toddy', 'Nesquik', 'Nescafé', 'Kit Kat', 'Maggi', 'Bon o Bon', 'Cofler', 'Águila', 'Mogul', 'Activia', 'Ser', 'Danonino'];
// Las marcas globales que entran con una etiqueta de otro país, si nadie las cargó con Uruguay o Argentina.
const DE_AFUERA = new Set(["Kellogg's", 'Nesquik', 'Oreo', 'Pringles', "Lay's", 'Doritos', 'Cheetos', 'Ruffles', 'Coca-Cola', 'Pepsi', 'Sprite', 'Fanta', 'Schweppes', 'Red Bull', 'Monster', 'Snickers', "M&M's", 'Kit Kat', 'Milka', 'Nutella', 'Kinder', 'Toblerone', 'Ferrero', 'Quaker', 'Gatorade', 'Powerade', 'Nescafé', 'Maggi', 'Knorr', "Hellmann's", 'Heinz', 'Cadbury', 'Garoto', 'Lacta']);
const NOMBRE_DEL_PAIS = { mexico: 'México', chile: 'Chile', colombia: 'Colombia', peru: 'Perú', ecuador: 'Ecuador', paraguay: 'Paraguay', bolivia: 'Bolivia', 'costa-rica': 'Costa Rica', spain: 'España', brazil: 'Brasil' };
// Cómo se escribe mal cada marca, además de con o sin signos y tildes (eso ya lo perdona patronDe).
const ERRATAS = { Nesquik: ['nesquick'], "Kellogg's": ['kellog s', 'kellogs'], "Hellmann's": ['helmann s', 'hellman s'] };
// Lo que un producto de acá trae cargado en inglés o mal escrito, y tiene nombre conocido. Lo de traducir, no en lo
// de afuera: en Estados Unidos el queso crema es «cream cheese».
const TRADUCCIONES = [[/^coke\b/i, 'Coca-Cola'], [/^coca(\s+(zero|light|sin\b.*))?$/i, 'Coca-Cola$1'], [/milk caramel spread/i, 'Dulce de leche'], [/cream cheese/i, 'Queso crema']];
const ARREGLOS = [[/\bligth\b/gi, 'light'], [/zukaritas/gi, 'Zucaritas'], [/ultrapaseturizada/gi, 'ultrapasteurizada'], [/\bbudin\b/gi, 'budín']];
// Lo cargado en otro idioma: en una búsqueda en español no se encuentra, y en la lista se ve raro.
// Más palabras de otros idiomas que se colaban (3/11/2026), y los nombres en otro alfabeto: nadie los busca en español.
const OTRO_IDIOMA_MAS = /getränk|riegel|packung|erdbeer|zitrone|überraschung|tuinkruiden|bananen|schoko|\bkaffee?\b|maquereau|tartinade|avoine|calendrier|eiscreme|vanille/i;
const OTRO_ALFABETO = /[Ѐ-ӿ֐-׿؀-ۿ぀-ヿ一-鿿가-힯]/;
// Y las letras que el español no usa: «goût», «bâtonnets», «amêndoas».
const OTRAS_LETRAS = /[âêîôûàèùœæßë]/i;
const OTRO_IDIOMA = /frutta|cioccolato|\bsecca\b|céréales|poudre|cacaotée|pépites|noisette|saveur|\blait\b|\baux\b|\bavec\b|\bsans\b|\bmit\b|\bund\b|\bchocolat\b|fraise|fromage|\bnocciol|\bsenza\b/i;
// Lo que también es inglés: otro idioma en español, no en Estados Unidos («au jus», «vanilla latte»).
const TAMBIEN_EN_INGLES = /\blatte\b|\bau\b|\bessential\b|\bpowder\b|\bvitamins\b|\bminerals\b|\bflavou?red\b|brisket|\bmaple\b|glazed|\bhoney\b/i;
const enOtroIdioma = (nombre) => OTRO_IDIOMA.test(nombre) || OTRO_IDIOMA_MAS.test(nombre) || OTRO_ALFABETO.test(nombre) || OTRAS_LETRAS.test(nombre);
// Palabras que van en mayúsculas de verdad.
const SIGLAS = new Set(['TACC', 'UHT', 'BCAA', 'ZMA', 'BBQ', 'ADES', 'ENA', 'BC']);
// Lo que no se anota: se toma, pero no es lo que está cargado (la yerba es la hoja, no el mate).
const NO_SE_ANOTA = ['en:teas', 'en:herbal-teas', 'en:yerba-mate', 'en:infusions', 'en:baby-foods', 'en:baby-milks', 'en:non-food-products'];
// Lo que no se entiende en una búsqueda en español. Lo que es nombre propio («Corn Flakes», «Special K») queda.
// «rice» solo con lo que lo acompaña: Rice Krispies es el nombre del producto también acá. Se busca sin la
// marca: «Instant Success» es la marca de una levadura.
const EN_INGLES = /\b(milk|cream|cheese|spread|herbal|teas?|juice|water|butter|peanut|flavou?r|flavored|sweetened|unsweetened|whole|wheat|bread|drink|with|without|strawberry|vanilla|sauce|soup|beans|sugar|salted|roasted|chicken|beef|chocolate bar|flour|all-purpose|coating|seasoned|vegetables|wrappers|rice (?:cake|dessert|paper)|brown rice|and|the|of|potato(?:es)?|crisps|mayonnaise|great|edition|organic|instant|caffeine|oats|upside)\b/i;
// Lo de afuera llega de toda Europa con el nombre de allá: en francés, en italiano, en portugués o en neerlandés no va
// ni en inglés ni en español. Se busca sin la marca y sin tildes.
const OTRO_IDIOMA_DE_AFUERA = /\b(du|des|le|les|et|eau|aux|mon|noir|pur|jus|riz|complet|galettes?|ble|noix|pomme|sel|graines|beurre|epeautre|tranches|veloute|cuisine|grillees|rouges|tournesol|sarrasin|amandes?|mangue|melange|courge|lentilles|huile|epinards|sucre|legumes|fume|pain|doux|moutarde|dattes|pois|croustillant|fromage|di|alla|naturale|acqua|scremato|aveia|milho|sementes|frango|laranja|com|sem|em|amendoim|forno|tonijn|eigen)\b/;
// Lo que va en inglés (Estados Unidos) y está cargado en español. Se busca sin la marca: «El Monterey».
const NO_ES_INGLES = /\b(de|del|la|las|los|el|y|con|sin|para|sabor|leche|queso|pollo|galletas?|jugo|agua|bebida|refresco|harina|arroz|azucar|aceite|frijoles)\b/;
// Y lo que va en español y está en inglés, además de EN_INGLES: palabras que en una etiqueta de acá no se usan
// («crunchy», «cookies» o «protein» sí, y quedan).
const MAS_EN_INGLES = /\b(dark|nuts?|seeds?|salt|sea|oil|fruits?|dried|dates|plain|raw|grains?|almonds?|hazelnuts?|peanuts?|cashews?|raspberr(y|ies)|blueberr(y|ies)|cranberr(y|ies)|coconut|baked|crispy|sparkling|white|soft|pitted|free|tart|oat|ginger|toasted|multigrain|cinnamon|creme)\b/;
// Lo marcado con Estados Unidos sin un código de allá (GS1 US: 0 y del 100 al 139; Aldi, 4099100) es casi siempre de
// Europa o de Marruecos, con Estados Unidos por error: «Sidi Ali», «Prince Goût Chocolat».
const CODIGO_DE_ESTADOS_UNIDOS = /^(\d{12}|0\d{12}|1[0-3]\d{11}|4099100\d{6}|[01]\d{7})$/;
// Lo que no es una marca, o lo que nadie busca como marca.
const NO_ES_MARCA = /^(uruguay|argentina|sin marca|unbranded|generico|generica|varios|otro|otros|na|n a|none|vegana|popcorn|cinnamon|camote)$/;
// Lo de Brasil o Portugal que llega con su nombre: en una búsqueda en español, no ayuda.
const EN_PORTUGUES = /\b(biscoito|bolacha|leite|suco|refrigerante|acucar|achocolatado|recheado|sabor de|queijo|manteiga|pao|baunilha|morango|tropicais|molho|ervilha|branco|salgadinho|rosquinhas|tortinhas|vermelhas|meio amargo|pacote|cacau|caixa|picole|tablete|azeitona|maionese|ovo|amendoim)\b|[ãõç]/i;

const numero = (x) => {
  const n = Number(String(x ?? '').replace(',', '.'));
  return x !== '' && x != null && Number.isFinite(n) && n >= 0 ? n : null;
};
function codigoValido(codigo) {
  if (!/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(codigo)) return false;
  const digitos = [...codigo].map(Number);
  const control = digitos.pop();
  const suma = digitos.reverse().reduce((s, n, i) => s + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (suma % 10)) % 10 === control;
}
function cierra(v) {
  const base = 4 * v.proteina + 9 * v.grasas + 7 * (v.alcohol ?? 0);
  const fibra = v.fibra ?? 0;
  const formas = [base + 4 * v.carbohidratos, base + 4 * v.carbohidratos + 2 * fibra, base + 4 * Math.max(0, v.carbohidratos - fibra) + 2 * fibra];
  return formas.some((k) => Math.abs(v.kcal - k) <= Math.max(15, 0.17 * v.kcal));
}

// Lo que sigue a la marca cuando se cargó la empresa: «Coca-Cola Services SA/NV», «Danone Belux NV», «Gullón S.A.».
const EMPRESA = /( (s a u|s a s|s a de c v|s a|s l u|s l|sa nv|sas|sau|sa|slu|sl|nv|bv|gmbh|ag|srl|s r l|spa|s p a|ltd|llc|inc|corp|company|services|technical|trading|retail|commerciale|europe|international|iberica|belux|france|espana|schweiz|italia|marca exclusiva))+$/;

/** La marca que se muestra: la de la lista, si alguna coincide; si no, la primera tal como viene (sin la empresa). */
function marcaDe(campo, nombre, deAfuera) {
  const todas = campo.split(',').map((m) => m.replace(/^xx:/, '').trim()).filter(Boolean);
  const conocidas = todas.map((m) => MARCAS.get(llano(m)) ?? MARCAS.get(llano(m).replace(EMPRESA, ''))).filter(Boolean);
  // La más específica gana: «Nestlé, Nesquik» es Nesquik. Y si el nombre la dice, también: «Sprite», de Coca-Cola.
  let especifica = conocidas.find((m) => !DUENAS.has(m)) ?? conocidas[0];
  if (DUENAS.has(especifica)) especifica = DE_LAS_DUENAS.find((m) => patronesDe(m).some((p) => p.test(nombre))) ?? especifica;
  // «Alvalle, PepsiCo», de España: de la dueña es lo que la nombra; lo demás es de su otra marca, que acá no se
  // conoce. De Uruguay y Argentina no: ahí la dueña es la marca que se busca («Cereal Mix», de Arcor).
  const otra = deAfuera && DUENAS.has(especifica) && !patronesDe(especifica).some((p) => p.test(nombre))
    ? todas.find((m) => !MARCAS.has(llano(m)) && !llano(m).includes(llano(especifica))) : undefined;
  // Lo de afuera que solo dice «PepsiCo» y no es una Pepsi es de otra marca suya que no conocemos («Fritos», «Choclitos»).
  const soloLaEmpresa = deAfuera && !otra && ['Pepsi', 'Coca-Cola'].includes(especifica) && !patronesDe(especifica).some((p) => p.test(nombre))
    && !todas.some((m) => ['pepsi', 'coca cola'].includes(llano(m)));
  if (soloLaEmpresa) return null;
  if (especifica && !otra) return { marca: especifica, conocida: true, otras: conocidas.filter((m) => m !== especifica) };
  // «Doritos», de Sabritas (PepsiCo en México), o la Coca-Cola de Carlsberg: la marca es la que empieza el nombre.
  const dicha = deAfuera && [...DE_LAS_DUENAS, ...DE_AFUERA].find((m) => patronesDe(m).some((p) => nombre.trimStart().search(p) === 0));
  if (dicha) return { marca: dicha, conocida: true, otras: [] };
  let primera = (otra ?? todas.find((m) => !EMPRESA.test(llano(m))) ?? todas[0])?.replace(/\s*\([^)]*\)/g, '').trim();
  // En minúsculas, para que se escriba como un nombre: «Mondelez Schweiz GmbH» es Mondelez.
  if (primera && EMPRESA.test(llano(primera))) primera = llano(primera).replace(EMPRESA, '');
  if (!primera || NO_ES_MARCA.test(llano(primera)) || primera.length < 2 || primera.length > 28) return null;
  const linda = primera === primera.toUpperCase() || primera === primera.toLowerCase() ? primera.toLowerCase().replace(/(^|[\s-])\p{L}/gu, (x) => x.toUpperCase()) : primera;
  return { marca: linda, conocida: false, otras: [] };
}

const LETRAS_CON_TILDE = { a: '[aáàä]', e: '[eéèë]', i: '[iíìï]', o: '[oóòö]', u: '[uúùü]', n: '[nñ]' };
/** La marca dentro de un nombre, se haya escrito como se haya escrito: «Lays», «Lay's», «7up», «coca cola». */
function patronDe(forma) {
  const letras = [...forma].map((c) => (c === ' ' ? "[\\s'’.&\\-]*" : (LETRAS_CON_TILDE[c] ?? c))).join('');
  return new RegExp(`(?<![\\p{L}\\p{N}])${letras}(?![\\p{L}\\p{N}])`, 'iu');
}
const patrones = new Map();
function patronesDe(marca) {
  if (!patrones.has(marca)) patrones.set(marca, [llano(marca), ...(ERRATAS[marca] ?? [])].map(patronDe));
  return patrones.get(marca);
}
/** El nombre llano sin la marca: «Pringles Original» y «Original Pringles» son «original». */
const sinLaMarca = (nombre, marca) => llano(nombre).replace(new RegExp(`(^| )${llano(marca)}(?= |$)`, 'g'), ' ').split(' ').filter(Boolean).join(' ');

function nombreLimpio(crudo, marca, traducir = true) {
  // Lo que no se come y se coló con un código de comida («Raid casa y jardín»).
  if (/\b(raid|insecticida|detergente|shampoo)\b|\bchamp[uú]/i.test(crudo)) return null;
  // Con el HTML de la página adentro («&amp;quot;chamoy mega&amp;quot»).
  if (/&(amp|quot|#\d+);/.test(crudo)) return null;
  // Sin el número de artículo de la tienda adelante («15000585 Nutella Chocolate»).
  let s = crudo.replace(/^\s*\d{5,}\s+/, '').replace(/[|·]/g, ' ').replace(/\s+/g, ' ').trim();
  for (const [de, a] of traducir ? [...TRADUCCIONES, ...ARREGLOS] : ARREGLOS) s = s.replace(de, a);
  // «Burger Life Burger Life Green»: el nombre repetido.
  s = s.replace(/^(.{4,}?)\s+\1\b/i, '$1');
  // Sin la cantidad: es del envase, y un mismo producto viene en varios.
  s = s.replace(/\b\d+(?:[.,]\d+)?\s?(?:g|gr|grs|gramos?|kg|kilos?|ml|cc|cl|cm3|l|lt|lts|ltr|litros?|fl\.? ?oz|oz|lbs?)\b\.?/gi, ' ').replace(/\bx\s?\d+\b/gi, ' ').replace(/\s*\(\s*\)/g, ' ');
  // También sin la unidad, en lo que se toma: «Coca-Cola light 600», «Coca-Cola Zero 1,5», «Pepsi600».
  s = s.replace(/(?<=\p{L}|\s)(?:200|250|330|350|354|355|473|500|591|600|710|750|1500|2000|2250|2500|3000|[0-3][.,](?:25|5|75))(?!\S)/gu, ' ');
  s = s.replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, '');
  if (s.length < 2) return null;
  const letras = s.replace(/[^\p{L}]/gu, '');
  if (!letras) return null;
  // Lo escrito casi todo en mayúsculas («LECHE LARGA VIDA Clásica») o todo en minúsculas, como una oración.
  const mayusculas = letras.replace(/[^\p{Lu}]/gu, '').length;
  const palabras = s.split(' ').filter((w) => w.length >= 3);
  const conMayuscula = palabras.filter((w) => /^\p{Lu}/u.test(w)).length;
  if (mayusculas === 0 || mayusculas > letras.length * 0.6 || (palabras.length >= 3 && conMayuscula >= palabras.length * 0.7)) s = s.toLowerCase();
  else s = s.replace(/\p{Lu}{3,}/gu, (w) => (SIGLAS.has(w) ? w : w.toLowerCase()));
  s = s.charAt(0).toUpperCase() + s.slice(1);
  if (s.length > 60) return null;
  // «No Hacendado»: lo que cargó alguien para decir que no es de esa marca.
  if (/^no$/i.test(s) || (/^no\s/i.test(s) && patronesDe(marca).some((p) => s.slice(3).search(p) === 0))) return null;
  // La marca, siempre bien escrita, y una sola vez.
  const patron = patronesDe(marca).find((p) => p.test(s));
  if (!patron) return `${s} ${marca}`;
  s = s.replace(patron, marca);
  // «Pepsi 2» son dos litros.
  if (/^[\d.,\s]+$/.test(s.replace(marca, ''))) s = marca;
  if (s.startsWith(`${marca},`)) s = `${marca} ${s.slice(marca.length + 1).trim()}`;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function categoriaDe(tags, nombre) {
  const es = (x) => tags.includes(`en:${x}`);
  if (es('alcoholic-beverages') || es('beers') || es('wines')) return 'alcohol';
  if (es('cheeses')) return 'quesos';
  // La manteca no se mide como la leche: es grasa, o se unta.
  if ((es('dairies') || es('milks') || es('yogurts') || es('fermented-milk-products')) && !es('fats')) return 'lacteos';
  if (es('beverages') || es('sodas') || es('waters') || es('fruit-juices')) return 'bebidas';
  if (es('breakfast-cereals')) return 'cereales';
  if (es('spreads') || es('sweet-spreads') || es('jams')) return 'untables';
  if (es('salty-snacks') || es('chips-and-fries') || es('crisps') || es('appetizers')) return 'snacks';
  if (es('biscuits-and-cakes') || es('biscuits') || es('cakes') || es('chocolates') || es('confectioneries') || es('sweet-snacks') || es('candies') || es('ice-creams') || es('desserts')) return 'dulces';
  if (es('breads')) return 'panes';
  if (es('pastas')) return 'pastas';
  if (es('meats') || es('prepared-meats') || es('sausages')) return 'carnes';
  if (es('sauces') || es('condiments')) return 'salsas';
  if (es('fats') || es('vegetable-oils')) return 'grasas';
  if (es('cereals-and-their-products') || es('cereals-and-potatoes')) return 'cereales';
  // Mucho de acá no trae categorías: entonces, por cómo se llama.
  const n = llano(nombre);
  if (/\b(dulce de leche|mermelada|untable|miel)\b/.test(n)) return 'untables';
  // Las sardinas en aceite no son grasa.
  if (/\b(manteca|margarina|aceite)\b/.test(n.replace(/\ben aceite\b.*/, ''))) return 'grasas';
  if (/\b(queso|requeson|muzzarella|mozzarella)\b/.test(n)) return 'quesos';
  if (/\b(leche|yogur|yogurt|postre lacteo|flan|crema de leche)\b/.test(n)) return 'lacteos';
  if (/\b(galletitas?|alfajor(es)?|chocolate|budin|obleas?|bizcochos?|helado|caramelos?|bombon(es)?|barra de)\b/.test(n)) return 'dulces';
  // El atún en agua y la piña en su jugo no se toman.
  if (/\b(jugo|agua|refresco|gaseosa|bebida)\b/.test(n.replace(/\ben (su )?(agua|jugo)\b/g, ''))) return 'bebidas';
  if (/\b(papas|papitas|chizitos|palitos|snacks?|mani|nachos)\b/.test(n)) return 'snacks';
  if (/\b(fideos|pasta|ravioles|tallarines|sorrentinos)\b/.test(n)) return 'pastas';
  if (/\b(pan|tostadas|panes|pancitos)\b/.test(n)) return 'panes';
  if (/\b(arroz|harina|avena|cereal|cereales|granola|polenta)\b/.test(n)) return 'cereales';
  if (/\b(salsa|ketchup|mayonesa|mostaza|aderezo)\b/.test(n)) return 'salsas';
  if (/\b(jamon|salame|panceta|hamburguesas?|salchichas?|chorizo|mortadela)\b/.test(n)) return 'carnes';
  return 'ingredientes';
}
const PORCION = { bebidas: 200, alcohol: 330, cereales: 30, dulces: 30, untables: 20, snacks: 30, panes: 50, salsas: 15, grasas: 10, pastas: 80, quesos: 30, lacteos: 150, carnes: 50, ingredientes: 50 };
// Menos que esto por 100 g es que se cargó lo de una porción: una galletita no tiene 140 kcal cada 100 g.
const MINIMO_DE_KCAL = { snacks: 300, cereales: 250, pastas: 200 };
const SIEMPRE_CALORICO = /\b(galletitas?|alfajor(es)?|obleas?|chocolate en barra|barra de chocolate|budin)\b/;
// Lo seco tiene más de 40 g de macros cada 100 g: con menos, es lo de una porción (el aceite de 108 kcal, la tostada
// de 30), aunque las kcal cierren. Salvo lo que tiene agua, aunque la categoría sea de lo seco.
const SECOS = new Set(['grasas', 'panes', 'snacks', 'cereales', 'dulces']);
const CON_AGUA = /\b(helados?|postres?|flan|gelatina|mousse|crema|mermelada|compota|almibar|duraznos?|bebida|batido|shake|yogur|yogurt|danette|aderezo|salsa|vinagre|en aceite|en agua)\b/;
// Lo que puede tener cada cosa por 100 g. Lo de afuera de esto es que se cargó lo de una porción: las kcal
// igual cierran con los macros, así que solo se ve por el nombre. La primera que coincide manda: lo sólido va
// antes que el queso o la leche que nombra («palitos sabor queso», «barrita de cereal con leche»).
const KCAL_POSIBLES = [
  [/\b(palitos|papas fritas|papitas|chizitos|nachos)\b/, 300, 650],
  // Los fideos instantáneos con los valores de lo preparado y la porción de lo seco.
  [/\b(ramen|maruchan|instant lunch|cup noodles?|sopa instantanea|fideos instantaneos)\b/, 300, 550],
  [/\b(barritas?|barra de cereal(es)?)\b/, 250, 600],
  [/\b(manteca|margarina)\b/, 200, 902],
  // El nombre empieza con el yogur: «cereal mix yoghurt» es un cereal.
  [/^yogh?urt?\b.*\b(descremad|light|0)/, 25, 85],
  [/^yogh?urt?\b/, 25, 175],
  // Desde el principio, como el yogur: «alfajor de dulce de leche» y «wafer leche» son otra cosa.
  [/^dulce de leche\b/, 150, 400],
  [/^leche\b(?!.*(condensada|polvo|coco))/, 20, 110],
  [/\b(barbacoa|bbq|ketchup)\b/, 40, 300],
  [/\bmayonesa\b/, 100, 800],
  [/\b(corn ?flakes|cereal(es)?|avena|granola|copos|musli|muesli)\b/, 250, 600],
  [/\bmermelada\b/, 30, 350],
  [/\bqueso\b/, 60, 480],
  [/\bhelado\b/, 90, 450],
  [/\b(jugo|gaseosa|refresco|cepita|del valle)\b/, 0, 70],
  // Las bebidas de marca, si no son otra cosa de arriba: una Fanta con 100 kcal cada 100 ml es de otro producto.
  [/^(?!.*polvo).*\b(fanta|sprite|coca|pepsi|7 ?up|seven up|schweppes|mirinda|aquarius|monster|red bull|speed|gatorade|powerade)\b/, 0, 70],
];
// Lo denso, por su categoría en Open Food Facts, que sale en cualquier idioma: con menos kcal cada 100 g, se cargó lo
// de una porción (la mantequilla de maní reducida con 190, el aceite en aerosol con 5). Los mínimos son bajos a
// propósito: lo más liviano de cada tipo (el maní en polvo, las galletitas de fibra) queda arriba. Las castañas, que
// tienen agua, no.
const MINIMO_DE_LA_CATEGORIA = { 'en:nut-butters': 300, 'en:peanut-butters': 300, 'en:nuts': 300, 'en:chocolates': 300, 'en:biscuits': 300, 'en:crackers-appetizers': 300, 'en:crisps': 300, 'en:popcorn': 300, 'en:vegetable-oils': 700 };
// Una barra con menos de 300 kcal cada 100 g es de proteína o de fibra; si no, trae los valores de la barra entera (la
// Clif Bar con 260, que tiene 380).
const BARRAS = ['en:cereal-bars', 'en:protein-bars', 'en:energy-bars'];
const redondo = (n) => Math.round(n * 10) / 10;
const texto = (n) => String(redondo(n));

// ---------------------------------------------------------------- leer
function leer(archivo) {
  const ruta = join(raiz, '.cache/off', archivo);
  // Sin la descarga, los archivos quedarían vacíos y lo de después se renumeraría.
  if (!existsSync(ruta)) throw new Error(`Falta .cache/off/${archivo}: primero, node herramientas/bajar-marcas.mjs`);
  const crudo = readFileSync(ruta, 'utf8').split('\n');
  const columnas = crudo[0].split('\t');
  return crudo.slice(1).filter(Boolean).map((l) => {
    const c = l.split('\t');
    return Object.fromEntries(columnas.map((k, i) => [k, c[i] ?? '']));
  });
}
const filas = [...leer('marcas.tsv'), ...leer('marcas-region.tsv')];

// Lo que ya está curado a mano no se repite, tenga la marca donde la tenga (también lo de globales.txt). Lo de afuera,
// sí: lo de Uruguay va primero. De paso, las palabras de los nombres en español y de sus alias, para lo de afuera.
// `nombres` y `sinMarca`, lo que vale acá: el Pepsi de Estados Unidos (paises=CA US) no saca al de Uruguay. `sinMarcaTodos`, para lo de afuera.
const yaEstan = { codigos: new Set(), nombres: new Set(), sinMarca: new Set(), sinMarcaTodos: new Set(), numeros: new Set(), palabras: new Set() };
for (const archivo of readdirSync(join(raiz, 'alimentos'))) {
  if (!archivo.endsWith('.txt') || ['marcas.txt', 'marcas-afuera.txt', 'verificacion.txt'].includes(archivo)) continue;
  for (const linea of readFileSync(join(raiz, 'alimentos', archivo), 'utf8').split(/\r?\n/)) {
    if (!linea.trim() || linea.startsWith('//') || linea.startsWith('#') || linea.startsWith('@')) continue;
    const n = linea.match(/\bproducto#(\d+)/);
    if (n) yaEstan.numeros.add(Number(n[1]));
    const paises = linea.match(/\bpaises=([A-Z ]+)/)?.[1].trim().split(' ');
    const valeAca = !paises || paises.includes('UY') || paises.includes('AR');
    if (valeAca) yaEstan.nombres.add(llano(linea.split('|')[0]));
    const [es, , , , alias = ''] = linea.split('|');
    for (const w of llano(`${es} ${alias.replace(/\ben:[^·]*|\([A-Z ]+\)/g, ' ')}`).split(' ')) yaEstan.palabras.add(w);
    const marca = linea.match(/\bmarca=([^·|]+)/)?.[1].trim();
    if (marca) {
      const clave = `${llano(marca)}|${sinLaMarca(linea.split('|')[0], marca)}`;
      yaEstan.sinMarcaTodos.add(clave);
      if (valeAca) yaEstan.sinMarca.add(clave);
    }
    const m = linea.match(/ean=([\d,]+)/);
    if (m) m[1].split(',').forEach((c) => yaEstan.codigos.add(c));
  }
}

const motivos = new Map();
const fuera = (m) => { motivos.set(m, (motivos.get(m) ?? 0) + 1); return null; };

function producto(f) {
  if (!codigoValido(f.code)) return fuera('código no válido');
  if (yaEstan.codigos.has(f.code)) return fuera('ya está curado');
  // Con un código de GS1 Uruguay (773) es de acá, aunque Open Food Facts le ponga otro país.
  const enUruguay = f.countries_tags.includes('en:uruguay') || /^773\d{10}$/.test(f.code);
  const enArgentina = f.countries_tags.includes('en:argentina');
  const m = marcaDe(f.brands, f.product_name, !enUruguay && !enArgentina);
  if (!m) return fuera('sin marca');
  if (!enUruguay && !m.conocida) return fuera('marca de Argentina que no se vende acá');
  if (!enUruguay && !enArgentina && !DE_AFUERA.has(m.marca)) return fuera('marca de otro país que no entra');
  if (!f.product_name || EN_PORTUGUES.test(llano(f.product_name)) || /[ãõç]/i.test(f.product_name)) return fuera('sin nombre o en portugués');
  const tags = f.categories_tags.split(',');
  if (NO_SE_ANOTA.some((t) => tags.includes(t))) return fuera('no se anota');
  if (enOtroIdioma(f.product_name) || TAMBIEN_EN_INGLES.test(f.product_name)) return fuera('en otro idioma');
  // Moss es para todo el mundo: nada se presenta como de un país (lo comprueba verificar-alimentos.mjs).
  const es = nombreLimpio(f.product_name, m.marca);
  if (!es) return fuera('nombre que no sirve');
  if (EN_INGLES.test(sinLaMarca(es, m.marca))) return fuera('en inglés');
  // Moss es para todo el mundo: nada se presenta como de un país (lo comprueba verificar-alimentos.mjs).
  if (/urugua|oriental|charrúa/i.test(es)) return fuera('nombra un país');
  const linea = sinLaMarca(es, m.marca);
  if (!enUruguay && !enArgentina && LINEAS[m.marca] && linea && !LINEAS[m.marca].test(linea)) return fuera('de otro país y no es de las líneas conocidas');
  if (yaEstan.nombres.has(llano(es)) || yaEstan.sinMarca.has(`${llano(m.marca)}|${linea}`)) return fuera('ya está curado');
  const medidas = medir(f, es, tags);
  if (!medidas) return null;
  const paisDeAfuera = !enUruguay && !enArgentina ? Object.keys(NOMBRE_DEL_PAIS).find((p) => f.countries_tags.includes(`en:${p}`)) : undefined;
  return {
    es, en: nombreEnIngles(es), marca: m.marca, otras: m.otras, codigo: f.code, ...medidas, escaneos: numero(f.unique_scans_n) ?? 0, enUruguay,
    origen: enUruguay ? 0 : enArgentina ? 1 : 2, deAfuera: paisDeAfuera ? NOMBRE_DEL_PAIS[paisDeAfuera] : null,
  };
}

/** Los valores por 100 g, si son posibles, con la categoría y las porciones; si no, null (y el motivo). */
function medir(f, es, tags) {
  const kcal = numero(f['energy-kcal_100g']) ?? (numero(f.energy_100g) !== null ? numero(f.energy_100g) / 4.184 : null);
  const v = { kcal, proteina: numero(f.proteins_100g), carbohidratos: numero(f.carbohydrates_100g), grasas: numero(f.fat_100g), fibra: numero(f.fiber_100g), azucares: numero(f.sugars_100g), saturadas: numero(f['saturated-fat_100g']), sodio: numero(f.sodium_100g), alcohol: numero(f.alcohol_100g) };
  if (v.kcal === null || v.proteina === null || v.carbohidratos === null || v.grasas === null) return fuera('sin los cuatro valores');
  if (v.kcal > 902 || v.proteina + v.carbohidratos + v.grasas > 100.5) return fuera('valores imposibles');
  v.alcohol = v.alcohol ? v.alcohol * 0.789 : null;
  v.sodio = v.sodio === null ? null : v.sodio * 1000;
  if (v.kcal === 0 && v.proteina + v.carbohidratos + v.grasas > 2) return fuera('no cierra con los macros');
  // Todo en 0 está bien en el agua, la sal o el edulcorante, no en esto.
  if (v.kcal === 0 && /\b(mayonesa|mayonnaise|caldo|bouillon|granulada|puerro|alcaparras|wings)\b/.test(llano(es))) return fuera('todo en 0');
  if (!cierra(v)) return fuera('no cierra con los macros');
  if ((v.azucares ?? 0) > v.carbohidratos + 1 || (v.saturadas ?? 0) > v.grasas + 1 || (v.sodio ?? 0) > 40000) return fuera('lo secundario no cierra');
  const categoria = categoriaDe(tags, es);
  if (/\bcorn ?flakes\b/.test(llano(es)) && v.grasas > 5) return fuera('valores de otro producto');
  // Un chocolate que se llama «Yoghurt» es un chocolate, y «Queso Ruffles» son papas.
  const posible = !tags.includes('en:chocolates') && categoria !== 'snacks' && KCAL_POSIBLES.find(([p]) => p.test(llano(es)));
  if (SECOS.has(categoria) && v.proteina + v.carbohidratos + v.grasas + (v.fibra ?? 0) < 40 && !CON_AGUA.test(llano(es))) return fuera('valores por porción, no por 100 g');
  if (v.kcal < (MINIMO_DE_KCAL[categoria] ?? 0) || (SIEMPRE_CALORICO.test(llano(es)) && v.kcal < 250) || (posible && (v.kcal < posible[1] || v.kcal > posible[2]))) return fuera('valores por porción, no por 100 g');
  if (!tags.includes('en:chestnuts') && tags.some((t) => v.kcal < (MINIMO_DE_LA_CATEGORIA[t] ?? 0))) return fuera('valores por porción, no por 100 g');
  if (BARRAS.some((t) => tags.includes(t)) && v.kcal < 300 && v.proteina < 25 && (v.fibra ?? 0) < 15) return fuera('valores por porción, no por 100 g');
  const envase = (f.quantity || '').toLowerCase();
  // El cacao en polvo y el café instantáneo son bebidas, pero se miden en gramos: lo líquido tiene pocas kcal.
  const esPolvo = categoria === 'bebidas' && v.kcal > 120;
  const esCafe = esPolvo && tags.some((t) => t === 'en:coffees' || t === 'en:instant-coffees');
  // El frasco de garbanzos dice «570 g neto, 400 g escurrido, 580 ml»: lo que se escurre no se toma.
  const pareceLiquido = (/\b(ml|cc|cl|l|lt|lts|litros?|fl\.? ?oz)\b/.test(envase) && !/escurrid|drained/.test(envase)) || categoria === 'bebidas' || categoria === 'alcohol' || /\bml\b/.test((f.serving_size || '').toLowerCase());
  const esLiquido = pareceLiquido && !esPolvo && v.kcal <= (categoria === 'alcohol' ? 400 : 120);
  // El jugo en polvo con 10 kcal trae los valores de lo preparado, no los del polvo que se compra.
  if (esLiquido && /\ben polvo\b/.test(llano(es))) return fuera('valores de lo preparado, no del polvo');
  const seBebe = esLiquido && (categoria === 'bebidas' || categoria === 'alcohol' || (/\b(leche|bebible|batido|beber)\b/.test(llano(es)) && !/\b(dulce de leche|en polvo)\b/.test(llano(es))));
  const unidad = esLiquido ? 'ml' : 'g';
  const deFabrica = esCafe ? 2 : esPolvo ? 15 : seBebe && categoria !== 'alcohol' ? 200 : PORCION[categoria];
  const cargada = numero(f.serving_quantity);
  // Lo que se toma no viene en menos de 100 ml: eso es el sobre del polvo, o se cargó mal («2,25 ml»).
  const tamano = seBebe && numero(f.product_quantity) < 100 ? null : numero(f.product_quantity);
  // La de la etiqueta, aunque sea chica (la leche en polvo, el azúcar en palillos); en lo que se toma, no: los gramos
  // del sobre no son lo que se toma. Muchos cargan como porción los 100 g de la tabla, y lo que pasa del envase o de
  // tres veces lo normal no es una porción. La de fábrica tampoco pasa del envase.
  const minimo = esLiquido ? deFabrica * 0.3 : 1;
  const deUna = cargada && cargada !== 100 && cargada >= minimo && cargada <= Math.min(tamano || Infinity, deFabrica * 3) ? cargada : Math.min(deFabrica, tamano || Infinity);
  // Lo que viene de a uno (un alfajor, una lata) se anota de a uno, salvo que la etiqueta diga una porción más chica.
  const deAUno = tamano && ((seBebe && tamano <= 600) || ((categoria === 'dulces' || categoria === 'snacks') && tamano <= 80 && deUna >= tamano * 0.7));
  const porciones = [];
  if (deAUno) porciones.push(seBebe ? `1 envase (${texto(tamano)} ml) / 1 package (${texto(tamano)} ml)=${texto(tamano)}` : `1 unidad (${texto(tamano)} g) / 1 piece (${texto(tamano)} g)=${texto(tamano)}`);
  if (!deAUno || deUna <= tamano * 0.7) porciones.push(seBebe ? `1 vaso (${texto(deUna)} ml) / 1 glass (${texto(deUna)} ml)=${texto(deUna)}` : `1 porción (${texto(deUna)} ${unidad}) / 1 serving (${texto(deUna)} ${unidad})=${texto(deUna)}`);
  if (!deAUno && tamano && tamano >= deUna * 1.5 && tamano <= 1500) porciones.push(`1 envase (${texto(tamano)} ${unidad}) / 1 package (${texto(tamano)} ${unidad})=${texto(tamano)}`);
  // La porción de siempre es de una vez: con más de 500 kcal es la de otra cosa (la leche en polvo no va de a 150 g)
  // o los valores son de un envase entero.
  // Sale esa porción; sin ninguna, el producto.
  const deUnaVez = porciones.filter((x) => (v.kcal * Number(x.split('=').pop())) / 100 <= 500);
  if (!deUnaVez.length) return fuera('porción de más de 500 kcal');
  return { categoria, v, porciones: deUnaVez, liquido: esLiquido };
}
// Un nombre de marca se dice igual: en inglés va el mismo.
const nombreEnIngles = (es) => es;

const buenos = filas.map(producto).filter(Boolean);

// El mismo producto en varios tamaños va junto, si los valores se parecen; si no, queda el más escaneado. Es el
// mismo si se llama igual o si, sin la marca, se llama igual: «Pringles Original» y «Original Pringles».
function juntar(buenos) {
  const porNombre = new Map();
  // Con los mismos escaneos, por el código: otra descarga no cambia cuál queda.
  for (const p of buenos.sort((a, b) => a.origen - b.origen || b.escaneos - a.escaneos || a.codigo.localeCompare(b.codigo))) {
    const claves = [llano(p.es), `${llano(p.marca)}|${sinLaMarca(p.es, p.marca)}`];
    const antes = claves.map((c) => porNombre.get(c)).find(Boolean);
    if (!antes) {
      const nuevo = { ...p, porciones: [...p.porciones], codigos: [p.codigo] };
      for (const c of claves) porNombre.set(c, nuevo);
    } else if (Math.abs(antes.v.kcal - p.v.kcal) <= Math.max(15, 0.1 * antes.v.kcal)) {
      for (const c of claves) if (!porNombre.has(c)) porNombre.set(c, antes);
      antes.codigos.push(p.codigo);
      antes.escaneos += p.escaneos;
      if (p.paises) antes.paises = [...new Set([...antes.paises, ...p.paises])];
      // El envase o la unidad de otro tamaño, si no hay ya una porción que pese lo mismo.
      const envase = p.porciones.find((x) => /^1 (envase|unidad) /.test(x) && !antes.porciones.some((y) => y.split('=').pop() === x.split('=').pop()));
      if (antes.porciones.length === 1 && envase) antes.porciones.push(envase);
    } else fuera('otro producto con el mismo nombre');
  }
  return [...new Set(porNombre.values())];
}

// Por marca, lo más escaneado primero, hasta el tope. Lo de afuera va después, entra poco y solo si falta.
const elegidos = [...Map.groupBy(juntar(buenos), (p) => p.marca).entries()]
  .flatMap(([, lista]) => {
    const orden = lista.sort((a, b) => b.escaneos - a.escaneos || a.codigos[0].localeCompare(b.codigos[0]));
    const deAca = orden.filter((p) => p.origen < 2).slice(0, TOPE_POR_MARCA);
    const deAfuera = orden.filter((p) => p.origen === 2).slice(0, TOPE_DE_AFUERA);
    return [...deAca, ...deAfuera].map((p, i) => ({ ...p, orden: i }));
  })
  .sort((a, b) => a.categoria.localeCompare(b.categoria) || a.marca.localeCompare(b.marca) || a.orden - b.orden);

// Un producto conserva su número al rearmar: lo que ya se anotó apunta a él. Es el de antes, si alguno de sus códigos
// lo tenía y no se lo dio a otro; si no, uno nuevo. Y el número de uno que sale no se le da a otro: el siguiente sale
// del tope que guarda el archivo («Siguiente número»), que nunca baja, y salta los números de los otros archivos
// (cadenas.txt usa desde el 6000). Devuelve el siguiente.
// Lo de antes sale de los dos archivos de marcas, primero como quedaron en el último commit (lo que ya tienen los
// teléfonos) y después como están: un producto que salió en una corrida y vuelve en otra, o que pasa de un archivo al
// otro, conserva el suyo.
const versiones = (archivo) => {
  const textos = [];
  try {
    textos.push(execFileSync('git', ['show', `HEAD:${archivo}`], { cwd: raiz, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    // Todavía no está en ningún commit.
  }
  if (existsSync(join(raiz, archivo))) textos.push(readFileSync(join(raiz, archivo), 'utf8'));
  return textos;
};
const numerosDeAntes = new Map();
for (const archivo of ['alimentos/marcas.txt', 'alimentos/marcas-afuera.txt']) {
  for (const texto of versiones(archivo)) {
    for (const linea of texto.split(/\r?\n/)) {
      const n = linea.match(/producto#(\d+)/);
      const codigos = linea.match(/ean=([\d,]+)/);
      // Todos los que tuvo, en orden: si el primero ya es de otro, puede quedarse con el siguiente.
      if (n && codigos) for (const c of codigos[1].split(',')) numerosDeAntes.set(c, [...new Set([...(numerosDeAntes.get(c) ?? []), Number(n[1])])]);
    }
  }
}
// `hasta`: el rango del archivo; un número de otro archivo que vino con su producto no lo mueve.
function numerar(lista, archivo, primero, ocupados, hasta = Infinity) {
  let siguiente = primero;
  for (const anterior of versiones(archivo)) {
    siguiente = Math.max(siguiente, Number(anterior.match(/^\/\/ Siguiente número: (\d+)/m)?.[1] ?? 0));
    for (const n of anterior.matchAll(/producto#(\d+)/g)) if (Number(n[1]) < hasta) siguiente = Math.max(siguiente, Number(n[1]) + 1);
  }
  const dados = new Set();
  for (const p of lista) {
    p.numero = p.codigos.flatMap((c) => numerosDeAntes.get(c) ?? []).find((x) => !dados.has(x) && !ocupados.has(x));
    if (p.numero === undefined) {
      while (ocupados.has(siguiente)) siguiente++;
      p.numero = siguiente++;
    }
    dados.add(p.numero);
  }
  return siguiente;
}
const siguiente = numerar(elegidos, 'alimentos/marcas.txt', PRIMER_NUMERO, yaEstan.numeros, PRIMER_NUMERO_DE_AFUERA);

// ---------------------------------------------------------------- escribir
/** El archivo: el encabezado y, por categoría, una línea por producto. */
function escribir(archivo, encabezado, lista, detallesDe) {
  const lineas = [...encabezado];
  let categoria = null;
  for (const p of lista) {
    if (p.categoria !== categoria) {
      categoria = p.categoria;
      lineas.push('', `# ${categoria}`);
    }
    const detalles = [`marca=${p.marca}`, `orden=${p.orden}`, `ean=${p.codigos.join(',')}`, 'off', ...detallesDe(p)];
    if (p.liquido) detalles.push('densidad=1');
    for (const k of ['fibra', 'azucares', 'saturadas', 'sodio', 'alcohol']) if (p.v[k] !== null && p.v[k] !== undefined) detalles.push(`${k}=${texto(p.v[k])}`);
    const alias = p.otras.map((o) => (llano(p.es).includes(llano(o)) ? null : `${p.es} ${o}`)).filter(Boolean).join(' · ');
    lineas.push(`${p.es} | ${p.en} | producto#${p.numero} ${texto(p.v.kcal)} ${texto(p.v.proteina)} ${texto(p.v.carbohidratos)} ${texto(p.v.grasas)} | ${p.porciones.join(' · ')} | ${alias} | ${detalles.join(' · ')}`);
  }
  writeFileSync(join(raiz, archivo), `${lineas.join('\n')}\n`);
  return lineas;
}
const lineas = escribir('alimentos/marcas.txt', [
  '// Los productos de marca que se consiguen en Uruguay, de Open Food Facts (openfoodfacts.org, licencia ODbL; cada',
  '// línea lleva «off»). No se edita a mano: lo arma herramientas/marcas.mjs con la exportación que baja',
  '// herramientas/bajar-marcas.mjs. Entra solo lo que tiene código válido, valores por 100 g posibles y kcal que',
  '// cierran con los macros. Lo curado a mano está en productos.txt, y lo de aquí no lo repite. Lo de otro país lleva',
  '// «aproximado»: es la etiqueta de allá. «orden» es el lugar en que sale al buscar la marca.',
  '// Lo que se toma va por 100 ml, como dicen las etiquetas, con densidad 1: la diferencia con la real es de menos de 5 %.',
  `// Siguiente número: ${siguiente}. No baja nunca: el número de un producto que sale no se le da a otro.`,
  '// Todo es del mercado de Uruguay, también lo de una etiqueta de otro país: afuera, la búsqueda lo pone después de lo de ahí.',
  '@paises=UY',
], elegidos, (p) => (p.deAfuera ? ['aproximado', `fuente=Open Food Facts, etiqueta de ${p.deAfuera}`] : []));

const cuantos = [...Map.groupBy(elegidos, (p) => p.marca).entries()].map(([m, l]) => [m, l.length]).sort((a, b) => b[1] - a[1]);
console.log(`${filas.length} leídos, ${buenos.length} buenos, ${elegidos.length} en alimentos/marcas.txt, de ${cuantos.length} marcas.`);
console.log('Afuera:', [...motivos].sort((a, b) => b[1] - a[1]).map(([m, c]) => `${m}: ${c}`).join(' · '));
console.log('Marcas:', cuantos.slice(0, 60).map(([m, c]) => `${m} ${c}`).join(' · '));

// ---------------------------------------------------------------- afuera
// Lo de los mercados grandes de afuera, en su idioma. Lo que ya está por código en otro archivo no se repite.
const IDIOMA = { US: 'en', ES: 'es', MX: 'es', CL: 'es', CO: 'es' };
const enOtroArchivo = new Set([...yaEstan.codigos, ...elegidos.flatMap((p) => p.codigos)]);
const palabrasEnEspanol = new Set([...yaEstan.palabras, ...elegidos.flatMap((p) => llano(p.es).split(' '))]);
// Ni lo que se llama como uno de otro archivo de la misma marca: «Ketchup Hellmann's» es uno solo, el de acá.
const nombresEnOtroArchivo = new Set([...yaEstan.sinMarcaTodos, ...elegidos.map((p) => `${llano(p.marca)}|${sinLaMarca(p.es, p.marca)}`)]);
// Las cadenas tienen su menú en cadenas.txt, que vale en todos lados: lo de su marca en el súper no se mezcla.
const deCadenas = new Set(readFileSync(join(raiz, 'alimentos/cadenas.txt'), 'utf8').match(/\bmarca=[^·|]+/g).map((m) => m.slice(6).trim()));
motivos.clear();

function deAfuera(f) {
  if (!codigoValido(f.code)) return fuera('código no válido');
  if (enOtroArchivo.has(f.code)) return fuera('ya está en otro archivo');
  const populares = paisesDondeEsPopular(f.popularity_tags);
  if (!populares.length) return fuera('no fue popular los dos años');
  const m = marcaDe(f.brands, f.product_name, true);
  if (!m) return fuera('sin marca');
  m.marca = comoSeEscribe(m.marca);
  if (deCadenas.has(m.marca)) return fuera('marca de una cadena');
  if (!f.product_name || EN_PORTUGUES.test(llano(f.product_name)) || /[ãõç]/i.test(f.product_name)) return fuera('sin nombre o en portugués');
  const tags = f.categories_tags.split(',');
  if (NO_SE_ANOTA.some((t) => tags.includes(t))) return fuera('no se anota');
  if (enOtroIdioma(f.product_name)) return fuera('en otro idioma');
  const es = nombreLimpio(f.product_name, m.marca, false);
  if (!es) return fuera('nombre que no sirve');
  // Con la marca, que también puede venir en otro alfabeto: «Родопско Чудо».
  if (OTRO_ALFABETO.test(es)) return fuera('en otro idioma');
  if (/urugua|oriental|charrúa/i.test(es)) return fuera('nombra un país');
  const linea = sinLaMarca(es, m.marca);
  if (nombresEnOtroArchivo.has(`${llano(m.marca)}|${linea}`)) return fuera('ya está en otro archivo');
  if (OTRO_IDIOMA_DE_AFUERA.test(linea)) return fuera('en otro idioma');
  // En español, si al menos la mitad de sus palabras están en los nombres en español de lo curado: «Skyr auf frucht
  // heidelbeere» o «Biscuits coeur fondant» no.
  const palabras = linea.split(' ').filter((w) => w.length > 1 && !/\d/.test(w));
  const idiomas = {
    es: palabras.filter((w) => palabrasEnEspanol.has(w)).length >= palabras.length / 2 && !EN_INGLES.test(linea) && !MAS_EN_INGLES.test(linea) && !TAMBIEN_EN_INGLES.test(f.product_name),
    en: !NO_ES_INGLES.test(linea),
  };
  const suyos = populares.filter((pais) => idiomas[IDIOMA[pais]]);
  if (!suyos.length) return fuera('en otro idioma');
  const paises = suyos.filter((pais) => pais !== 'US' || CODIGO_DE_ESTADOS_UNIDOS.test(f.code));
  if (!paises.length) return fuera('de Estados Unidos, con un código de otro país');
  const medidas = medir(f, es, tags);
  if (!medidas) return null;
  return { es, en: nombreEnIngles(es), marca: m.marca, otras: m.otras, codigo: f.code, ...medidas, escaneos: numero(f.unique_scans_n) ?? 0, origen: 0, paises };
}

const filasDeAfuera = leer('paises.tsv');
// Los dos años más recientes de la exportación: «top-5000-es-scans-2026» es de los 5000 más escaneados en España ese año.
const ANIOS = [...new Set(filasDeAfuera.flatMap((f) => f.popularity_tags.split(',').map((t) => t.slice(-4))))].filter(Boolean).sort().slice(-2);
/** Los países donde fue popular los dos años (ENTRE_LOS). */
function paisesDondeEsPopular(etiquetas) {
  const tiene = new Set(etiquetas.split(',').flatMap((t) => {
    const [, n, pais, anio] = t.match(/^top-(\d+)-([a-z]{2})-scans-(\d{4})$/) ?? [];
    return pais && Number(n) <= ENTRE_LOS[pais.toUpperCase()] ? [`${pais.toUpperCase()} ${anio}`] : [];
  }));
  return Object.keys(ENTRE_LOS).filter((pais) => ANIOS.every((anio) => tiene.has(`${pais} ${anio}`)));
}
// Cada marca, como la escriben más productos: «Member's Mark», no «Members Mark» ni «Member’s Mark».
const claveDeMarca = (m) => llano(m).replace(/ /g, '').replace(/s$/, '');
const formas = new Map();
for (const f of filasDeAfuera) {
  const crudo = marcaDe(f.brands, f.product_name, true)?.marca;
  const m = crudo && (MISMA_MARCA[llano(crudo)] ?? crudo);
  if (m) formas.set(m, (formas.get(m) ?? 0) + 1);
}
const masUsada = new Map();
for (const [m] of [...formas].sort((a, b) => b[1] - a[1])) if (!masUsada.has(claveDeMarca(m))) masUsada.set(claveDeMarca(m), m);
const comoSeEscribe = (crudo) => {
  const m = MISMA_MARCA[llano(crudo)] ?? crudo;
  return masUsada.get(claveDeMarca(m)) ?? m;
};
const deAfueraBuenos = filasDeAfuera.map(deAfuera).filter(Boolean);
// Un producto popular en varios países va una vez, con todos.
const afuera = [...Map.groupBy(juntar(deAfueraBuenos), (p) => p.marca).values()]
  .flatMap((lista) => lista.sort((a, b) => b.escaneos - a.escaneos || a.codigos[0].localeCompare(b.codigos[0])).map((p, i) => ({ ...p, paises: p.paises.sort(), orden: i })))
  .sort((a, b) => a.categoria.localeCompare(b.categoria) || a.marca.localeCompare(b.marca) || a.orden - b.orden);
const siguienteDeAfuera = numerar(afuera, 'alimentos/marcas-afuera.txt', PRIMER_NUMERO_DE_AFUERA, new Set([...yaEstan.numeros, ...elegidos.map((p) => p.numero)]));
const lineasDeAfuera = escribir('alimentos/marcas-afuera.txt', [
  '// Los productos de marca más populares de cinco mercados grandes de afuera (Estados Unidos, España, México, Chile y',
  '// Colombia), de Open Food Facts (openfoodfacts.org, licencia ODbL; cada línea lleva «off»). No se edita a mano: lo arma',
  '// herramientas/marcas.mjs, después de marcas.txt, con la exportación que baja herramientas/bajar-marcas.mjs. Entra lo',
  `// que se escaneó en cada país en ${ANIOS.join(' y ')} (en Estados Unidos y España, entre los 5000 más escaneados los dos`,
  '// años), solo si tiene código válido, valores por 100 g posibles y kcal que cierran con los macros,',
  '// y con el nombre en el idioma de allá: en inglés lo de Estados Unidos y en español lo demás. Va el mismo nombre en las',
  '// dos columnas, y la marca como viene, escrita siempre igual. Lo que ya está por código en otro archivo (productos.txt, marcas.txt,',
  '// cadenas.txt, globales.txt) no se repite. «paises» dice dónde se vende: afuera de esos países, la búsqueda lo pone',
  '// después. «orden» es el lugar en que sale al buscar la marca.',
  '// Lo que se toma va por 100 ml, como dicen las etiquetas, con densidad 1: la diferencia con la real es de menos de 5 %.',
  `// Siguiente número: ${siguienteDeAfuera}. No baja nunca: el número de un producto que sale no se le da a otro.`,
], afuera, (p) => [`paises=${p.paises.join(' ')}`]);

// ODbL: quien usa una base derivada tiene que poder obtenerla. Va con el sitio (spec/fuentes.md).
mkdirSync(join(raiz, 'docs/datos'), { recursive: true });
writeFileSync(join(raiz, 'docs/datos/marcas-open-food-facts.txt'), `// Productos de marca que usa Moss, derivados de Open Food Facts (openfoodfacts.org). Licencia ODbL: https://opendatacommons.org/licenses/odbl/1-0/\n${lineas.join('\n')}\n\n${lineasDeAfuera.join('\n')}\n`);

const porPais = Object.keys(ENTRE_LOS).map((pais) => `${pais} ${afuera.filter((p) => p.paises.includes(pais)).length}`);
const marcasDeAfuera = [...Map.groupBy(afuera, (p) => p.marca).entries()].map(([m, l]) => [m, l.length]).sort((a, b) => b[1] - a[1]);
console.log(`\n${filasDeAfuera.length} leídos de afuera, ${deAfueraBuenos.length} buenos, ${afuera.length} en alimentos/marcas-afuera.txt (${porPais.join(', ')}), de ${marcasDeAfuera.length} marcas.`);
console.log('Afuera:', [...motivos].sort((a, b) => b[1] - a[1]).map(([m, c]) => `${m}: ${c}`).join(' · '));
console.log('Marcas:', marcasDeAfuera.slice(0, 60).map(([m, c]) => `${m} ${c}`).join(' · '));
