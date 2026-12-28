/**
 * Búsquedas de verdad, de cada país, con lo que tiene que salir primero, contra la base de verdad (assets/alimentos.db).
 * Lo esperado: un nombre es ese alimento; «[Marca]», cualquiera de esa marca; una expresión, contra «nombre [marca]».
 * @jest-environment node
 */
/// <reference types="node" />

import { describe, expect, it } from '@jest/globals';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

import { buscarAlimentos, type Opciones } from './buscar';

const db = new DatabaseSync(join(__dirname, '../../assets/alimentos.db'), { readOnly: true });
const base = { getAllAsync: async <T,>(sql: string, ...parametros: (string | number)[]) => db.prepare(sql).all(...parametros) as T[] };

const BUSQUEDAS: Record<string, [string, string | RegExp][]> = {
  'UY es': [
    ['leche', 'Leche entera'], ['arroz', 'Arroz blanco cocido'], ['pan', 'Pan francés'], ['manzana', 'Manzana'], ['banana', 'Banana'],
    ['huevo', 'Huevo'], ['pollo', /^Pollo/], ['milanesa', 'Milanesa'], ['chivito', 'Chivito'], ['muzzarella', 'Muzzarella'],
    ['dulce de leche', 'Dulce de leche'], ['bizcochos', /^Bizcocho/], ['criollos', 'Bizcochos de grasa'], ['manteca de maní', 'Pasta de maní'],
    ['galletitas', /^Galletitas/], ['galletitas oreo', '[Oreo]'], ['oreo', 'Galletitas Oreo'], ['merengadas', 'Galletitas Merengadas'],
    ['tita', /^Tita/], ['coca', 'Gaseosa cola'], ['coca cola', 'Coca-Cola original'], ['cocacola', 'Coca-Cola original'],
    ['coca zero', /^(Gaseosa light|Coca-Cola Zero)/], ['pepsi', 'Pepsi'], ['sprite', 'Sprite'], ['fanta', /^Fanta (?!.*zero)/i],
    ['conaprole', '[Conaprole]'], ['leche conaprole', /^Leche .*\[Conaprole\]$/], ['yogur conaprole', /^Yogur .*\[Conaprole\]$/],
    ['zucaritas', /Zucaritas.*\[Kellogg's\]$/], ['kelloggs', "[Kellogg's]"], ['corn flakes', 'Copos de maíz'], ['nesquik', '[Nesquik]'],
    ['lays', "[Lay's]"], ['pringles', '[Pringles]'], ['doritos', '[Doritos]'], ['cheetos', '[Cheetos]'], ['m&m', "[M&M's]"],
    ['kit kat', '[Kit Kat]'], ['nutella', 'Crema de avellanas Nutella'], ['milka', '[Milka]'], ['snickers', '[Snickers]'],
    ['bagley', '[Bagley]'], ['club social', '[Club Social]'], ['mcdonalds', "[McDonald's]"], ['big mac', 'Big Mac'], ['whopper', 'Whopper'],
    ['grido', '[Grido]'], ['la pasiva', '[La Pasiva]'], ['dominos', "[Domino's]"], ['kfc', '[KFC]'], ['burger king', '[Burger King]'],
    ['subway', '[Subway]'], ['red bull', '[Red Bull]'], ['monster', '[Monster]'], ['gatorade', '[Gatorade]'], ['powerade', '[Powerade]'],
    ['heinz', '[Heinz]'], ['hellmanns', "[Hellmann's]"], ['quaker', '[Quaker]'], ['avena', 'Avena arrollada'], ['ferrero rocher', /Ferrero Rocher/],
    ['kinder', '[Kinder]'], ['kinder bueno', 'Kinder Bueno'], ['toblerone', '[Toblerone]'], ['chips ahoy', '[Chips Ahoy!]'], ['pepitos', '[Pepitos]'],
    ['gaseosa', 'Gaseosa'], ['cerveza', 'Cerveza'], ['pilsen', 'Cerveza'], ['patricia', 'Cerveza'], ['salus', '[Salus]'], ['agua', 'Agua'],
    ['café', 'Café'], ['mate', 'Mate'], ['alfajor', /^Alfajor/], ['portezuelo', '[Portezuelo]'], ['chocolate', 'Chocolate con leche'],
    ['helado', /^Helado/], ['tortilla', 'Tortilla de papas'], ['tortilla de maiz', 'Tortilla de maíz'],
    ['oreo blancas', 'Galletitas Oreo Golden'], ['oreo vainilla', '[Oreo]'], ['patitas', 'Patitas de pollo'], ['nuggets', 'Nuggets de pollo'],
    ['chicken breast', /^Pechuga de pollo/], ['oats', /^Avena/], ['rice', 'Arroz blanco cocido'], ['sweet potato', 'Boniato'],
    ['milk', 'Leche entera'], ['peanut butter', 'Pasta de maní'], ['ground beef', 'Carne picada'],
    ['queso', 'Queso fresco'], ['queso cremoso', 'Queso fresco'], ['brótola', 'Merluza'], ['verduras al vapor', 'Verduras mixtas cocidas'],
    ['empanada criolla', 'Empanada de carne'], ['torta de jamón y queso', 'Torta de fiambre'], ['fernet', 'Destilado'], ['fernet con coca', 'Fernet con cola'],
    ['galletitas de agua', 'Galletitas de agua'], ['tostado', 'Sándwich caliente'], ['grappa', 'Destilado'], ['tannat', 'Vino tinto'],
    ['pan de miga', 'Pan de molde'], ['locro', 'Locro'], ['rosca de pascua', 'Rosca de reyes'], ['dulce de leche repostero', 'Dulce de leche'],
    ['barrita de proteína', 'Barra de proteínas'], ['zanahoria rallada', 'Zanahoria'], ['ñoquis de papa', 'Ñoquis'], ['tallarines con tuco', 'Fideos con tuco'],
    ['lays al horno', "Papas fritas Lay's horneadas"], ['torta', 'Torta'], ['barbacoa', 'Salsa barbacoa'], ['tortita negra', 'Bizcocho'], ['cake', 'Torta'],
    ['cupcake', 'Torta'], ['nuts', 'Mix de frutos secos'], ['corn', 'Choclo'], ['burger', 'Hamburguesa'],
  ],
  'AR es': [
    ['leche', 'Leche entera'], ['manteca de maní', 'Pasta de maní'], ['merengadas', 'Galletitas Merengadas'], ['galletitas oreo', '[Oreo]'],
    ['la serenisima', /La Seren[ií]sima\]$/], ['havanna', '[Havanna]'], ['terrabusi', '[Terrabusi]'], ['quilmes', 'Cerveza'], ['coca', 'Gaseosa cola'],
    ['chocolinas', /Chocolinas/], ['tita', /^Tita/], ['rhodesia', /^Rhodesia/], ['milka', '[Milka]'], ['mostaza', 'Mostaza'],
    ['alfajor jorgito', '[Jorgito]'], ['cindor', 'Chocolatada'], ['speed', 'Bebida energética'], ['tortilla', 'Tortilla de papas'],
    ['queso', 'Queso fresco'], ['queso cremoso', 'Queso fresco'], ['empanada tucumana', 'Empanada de carne'], ['empanada salteña', 'Empanada de carne'],
    ['malbec', 'Vino tinto'], ['gancia', 'Vino dulce'], ['pan de miga', 'Pan lactal'], ['tostado', 'Tostado de jamón y queso'],
    ['don satur', '[Don Satur]'], ['alfajor fantoche', '[Fantoche]'], ['rosca de pascua', 'Rosca de reyes'], ['locro', 'Locro'],
    ['tortita negra', 'Factura'], ['fernet con coca', 'Fernet con cola'],
  ],
  'ES es': [
    ['leche', 'Leche entera'], ['oreo', 'Galletas Oreo'], ['coca cola', 'Coca-Cola original'], ['cola cao', /^Cola ?Cao/i], ['colacao', /^Cola ?Cao/i],
    ['hacendado', '[Hacendado]'], ['nocilla', /^Nocilla/], ['danone', '[Danone]'], ['actimel', /Actimel/], ['pringles', '[Pringles]'],
    ['lays', "[Lay's]"], ['patatas fritas', 'Patatas fritas'], ['doritos', '[Doritos]'], ['kit kat', '[Kit Kat]'], ['kinder bueno', 'Kinder Bueno'],
    ['m&m', "[M&M's]"], ['nutella', 'Crema de avellanas Nutella'], ['fanta', '[Fanta]'], ['aquarius', '[Aquarius]'], ['mahou', 'Cerveza'],
    ['estrella damm', 'Cerveza'], ['chips ahoy', '[Chips Ahoy!]'], ['principe', 'Galletas Príncipe'], ['donuts', 'Dónuts'], ['bimbo', '[Bimbo]'],
    ['pan bimbo', 'Pan Bimbo'], ['el pozo', '[Elpozo]'], ['campofrio', '[Campofrio]'], ['central lechera asturiana', '[Central Lechera Asturiana]'],
    ['caña', 'Caña'], ['zumo de naranja', 'Zumo de naranja'], ['yogur', 'Yogur natural'], ['galletas maria', 'Galletas María'], ['cuetara', '[Cuétara]'],
    ['red bull', '[Red Bull]'], ['monster', '[Monster]'], ['heinz', '[Heinz]'], ['ketchup', 'Kétchup'], ['chorizo', 'Chorizo'],
    ['jamon serrano', 'Jamón serrano'], ['tortilla de patatas', 'Tortilla de patatas'], ['tortilla', 'Tortilla de patatas'],
    ['paella valenciana', 'Paella'], ['patatas a lo pobre', 'Patatas a lo pobre'], ['cocido madrileño', 'Cocido madrileño'], ['chopitos', 'Calamares a la romana'],
    ['atún claro', 'Atún en aceite'], ['chistorra', 'Chorizo'], ['butifarra', 'Salchicha de cerdo'], ['morcilla de burgos', 'Morcilla'],
    ['empanada gallega', 'Empanada gallega'], ['empanadilla', 'Empanada de atún'], ['pimientos de padrón', 'Pimientos de padrón'], ['porras', 'Churros'],
    ['mosto', 'Zumo de uva'], ['granizado de limón', 'Granizado'], ['rioja', 'Vino tinto'], ['vermut', 'Vino dulce'],
    ['tinto de verano', 'Tinto de verano'], ['calimocho', 'Calimocho'], ['bocadillo', 'Bocadillo de jamón'], ['bocadillo de tortilla', 'Bocadillo de tortilla de patatas'],
    ['bocadillo de calamares', 'Bocadillo de calamares'], ['croquetas', 'Croquetas de jamón'], ['croquetas de jamón', 'Croquetas de jamón'], ['churros con chocolate', 'Churros con chocolate'],
    ['roscón de reyes', 'Roscón de reyes'], ['tostada con aceite', 'Tostada con aceite'], ['sobrasada', 'Sobrasada'], ['queso curado', 'Queso curado'],
    ['queso semicurado', 'Queso semicurado'], ['bollycao', '[Bollycao]'], ['phoskitos', '[Phoskitos]'], ['filipinos', '[Filipinos]'],
    ['lacasitos', '[Lacasa]'], ['conguitos', '[Lacasa]'], ['calippo', '[Calippo]'], ['cornetto', '[Cornetto]'],
    ['tarta', 'Tarta'],
  ],
  'MX es': [
    ['leche', 'Leche entera'], ['bimbo', '[Bimbo]'], ['gansito', /Gansito/], ['takis', /Takis/], ['sabritas', '[Sabritas]'],
    ['coca cola', 'Coca-Cola original'], ['jumex', '[Jumex]'], ['lala', '[Lala]'], ['maruchan', '[Maruchan]'], ['chips ahoy', '[Chips Ahoy!]'],
    ['oreo', 'Galletas Oreo'], ['emperador', /emperador/i], ['marinela', '[Marinela]'], ['barcel', '[Barcel]'], ['nescafe', '[Nescafé]'],
    ['tortilla', 'Tortilla'], ['frijoles', 'Frijoles pintos'], ['doritos', '[Doritos]'], ['cheetos', /Cheetos/], ['sprite', '[Sprite]'],
    ['yakult', '[Yakult]'], ['danone', '[Danone]'], ['pan bimbo', '[Bimbo]'], ['principe', /Pr[ií]ncipe.*\[Marinela\]$/],
    ['mantequilla de cacahuate', 'Crema de cacahuate'], ['mazapan', 'Mazapán'], ['chocolate abuelita', /abuelita/i],
    ['zucaritas', /Zucaritas.*\[Kellogg's\]$/], ['boing', /Boing/],
    ['queso', 'Queso fresco'], ['huevos divorciados', 'Huevos rancheros'], ['gringa', 'Quesadilla de carne'], ['sincronizada', 'Quesadilla de carne'],
    ['sopes', 'Sope'], ['frijoles de la olla', 'Frijoles pintos'], ['arroz a la mexicana', 'Arroz rojo'],
    ['carne asada', 'Bistec'], ['milanesa de res', 'Bistec empanizado'], ['telera', 'Bolillo'], ['cuernito', 'Cuerno'],
    ['molletes', 'Molletes'], ['torta de jamón', 'Sándwich de jamón y queso'], ['torta', 'Torta de pierna'], ['barbacoa', 'Barbacoa'],
    ['rosca de reyes', 'Rosca de reyes'], ['pingüinos', '[Marinela]'], ['bubulubu', '[Ricolino]'], ['paleta payaso', '[Ricolino]'],
    ['pastel', 'Pastel'],
  ],
  'CL es': [
    ['leche', 'Leche entera'], ['super 8', '[Super 8]'], ['soprole', '[Soprole]'], ['colun', '[Colun]'], ['costa', '[Costa]'],
    ['coca cola', 'Coca-Cola original'], ['lays', "[Lay's]"], ['marraqueta', 'Marraqueta'], ['palta', 'Palta'], ['mckay', '[McKay]'],
  ],
  'CO es': [
    ['leche', 'Leche entera'], ['alpina', '[Alpina]'], ['postobon', '[Postobón]'], ['colombina', /Colombina/], ['coca cola', 'Coca-Cola original'],
    ['arepa', 'Arepa'], ['festival', '[Festival]'], ['chocoramo', '[Chocoramo]'], ['gatorade', '[Gatorade]'],
  ],
  'US en': [
    ['milk', 'Whole milk'], ['rice', 'Cooked white rice'], ['bread', 'White bread'], ['apple', 'Apple'], ['banana', 'Banana'], ['egg', 'Egg'],
    ['chicken breast', /chicken breast/i], ['oreo', 'Oreo cookies'], ['coca cola', 'Coca-Cola original'], ['coke', 'Coca-Cola original'],
    ['diet coke', 'Diet Coke'], ['pepsi', 'Pepsi'], ['lays', "[Lay's]"], ['doritos', /Doritos/], ['cheerios', 'Cheerios'],
    ['honey nut cheerios', /^Honey nut cheerios/i], ['kirkland', '[Kirkland Signature]'], ['chips ahoy', '[Chips Ahoy!]'], ['m&m', "[M&M's]"],
    ['reeses', "[Reese's]"], ['snickers', 'Snickers'], ['pringles', '[Pringles]'], ['cheetos', /Cheetos/], ['gatorade', '[Gatorade]'],
    ['quest bar', '[Quest]'], ['pop tarts', '[Pop-Tarts]'], ['goldfish', /Goldfish/], ['peanut butter', 'Peanut butter'], ['skippy', '[Skippy]'],
    ['jif', '[Jif]'], ['twix', '[Twix]'], ['kit kat', '[Kit Kat]'], ['red bull', /Red Bull/], ['monster', '[Monster]'],
    ['lucky charms', /^Lucky Charms/], ['frosted flakes', /Frosted Flakes/i], ['cinnamon toast crunch', /^Cinnamon Toast Crunch/i],
    ['mcdonalds', /McDonald/], ['big mac', 'Big Mac'], ['starbucks', '[Starbucks]'], ['greek yogurt', 'Greek yogurt'], ['chobani', '[Chobani]'],
    ['fairlife', '[Fairlife]'], ['premier protein', '[Premier Protein]'], ['cheez it', /Cheez-It/], ['ritz', /Ritz/], ['heinz ketchup', '[Heinz]'],
    ['ben & jerrys', "[Ben & Jerry's]"], ['tortilla', 'Corn tortilla'],
    ['cheddar cheese', 'Cheddar'], ['pb&j', 'Peanut butter and jelly sandwich'], ['breakfast sausage', 'Pork sausage'], ['omelette', 'Plain omelet'],
    ['pizza slice', 'Cheese pizza'], ['tacos', 'Beef taco'], ['garden salad', 'Mixed salad'], ['chili', 'Chili con carne'],
    ['pulled pork', 'Pulled pork in barbecue sauce'], ['sirloin', 'Grilled top sirloin steak'], ['filet mignon', 'Beef tenderloin'], ['canned tuna', 'Tuna in water'],
    ['black coffee', 'Coffee'], ['donut', 'Glazed doughnut'], ['chips', 'Potato chips'], ['mayo', 'Mayonnaise'],
    ['nuts', 'Mixed nuts'], ['corn', 'Sweet corn'], ['burger', 'Hamburger'], ['juice', 'Orange juice'],
    ['rotisserie chicken', 'Roast chicken'], ['cake', 'Cake'], ['cupcake', 'Cake'], ['casein', '[Optimum Nutrition]'],
    ['oreo thins', 'Oreo Thins cookies'], ['sprite', 'Sprite'], ['shredded beef', 'Shredded barbecue beef'],
    // El 0 con cifra es el «zero» de los nombres, y los nombres de otro país también (27/12/2026).
    ['0 sugar yogurt', '[Chobani Zero Sugar]'], ['0 sugar red bull', 'Red Bull Sugarfree'], ['0 calorie drink', 'Diet soft drink'],
    ['porotos', 'Red kidney beans'], ['medialunas', 'Croissant'],
  ],
};

describe.each(Object.entries(BUSQUEDAS))('en %s', (donde, casos) => {
  const [region, idioma] = donde.split(' ') as [string, Opciones['idioma']];
  it.each(casos)('«%s»', async (texto, esperado) => {
    const [r] = await buscarAlimentos(base, texto, { idioma, region });
    if (esperado instanceof RegExp) expect(`${r?.nombre} [${r?.marca ?? ''}]`).toMatch(esperado);
    else if (esperado.startsWith('[')) expect(`[${r?.marca}]`).toBe(esperado);
    else expect(r?.nombre).toBe(esperado);
  });
});

// Lo general da arriba el de siempre (el promedio, lo casero) y abajo los tipos y las marcas (9/12/2026): con el plural
// cambiado, aunque bm25 prefiera otro texto, y lo crudo después de lo cocido.
const DE_SIEMPRE: Record<string, [string, string][]> = {
  'UY es': [
    ['puré de papa', 'Puré de papas'], ['puré de papas', 'Puré de papas'], ['bife de carne', 'Bife'], ['bife de vaca', 'Bife'], ['carne', 'Bife'],
    ['papas fritas', 'Papas fritas'], ['matambre', 'Matambre asado'], ['entraña', 'Entraña asada'], ['bondiola', 'Bondiola asada'],
    ['cerdo', 'Cerdo al horno'], ['pescado', 'Pescado al horno'], ['atún', 'Atún en agua'], ['ensalada', 'Ensalada mixta'],
    ['guiso', 'Guiso de carne'], ['sopa', 'Sopa de verduras'], ['arroz cocido', 'Arroz blanco cocido'], ['tarta', 'Tarta de jamón y queso'], ['empanadas', 'Empanada de carne'],
  ],
  'AR es': [['empanadas', 'Empanada de carne'], ['bife de carne', 'Bife'], ['tarta', 'Tarta de jamón y queso'], ['pure de papas', 'Puré de papas']],
  'MX es': [['agua de jamaica', 'Agua de jamaica'], ['esquites', 'Esquites'], ['puré de papa', 'Puré de papas'], ['ensalada', 'Ensalada mixta']],
  'ES es': [
    ['salmorejo', 'Salmorejo'], ['pollo', 'Pollo asado'], ['ternera', 'Filete de ternera a la plancha'],
    ['filete de ternera', 'Filete de ternera a la plancha'], ['tarta', 'Tarta'],
  ],
  'US en': [
    ['mashed potato', 'Mashed potatoes'], ['spaghetti', 'Cooked pasta'], ['soup', 'Vegetable soup'], ['chicken soup', 'Chicken noodle soup'],
    ['omelet', 'Plain omelet'], ['brown rice', 'Cooked brown rice'], ['cooked rice', 'Cooked white rice'], ['pork', 'Roast pork'],
  ],
};

describe.each(Object.entries(DE_SIEMPRE))('lo general en %s, con el de siempre primero', (donde, casos) => {
  const [region, idioma] = donde.split(' ') as [string, Opciones['idioma']];
  it.each(casos)('«%s»', async (texto, esperado) => {
    const [r] = await buscarAlimentos(base, texto, { idioma, region });
    expect(r?.nombre).toBe(esperado);
  });
});

// La hoja de agregar pide además lo que tiene todas las palabras menos una, solo si nada coincide ni se parece: los
// errores de tipeo se corrigen antes.
describe('en la hoja de agregar, con todas las palabras menos una', () => {
  const buscar = (texto: string) => buscarAlimentos(base, texto, { idioma: 'es', region: 'UY', casiTodas: true });
  it.each([
    ['oreo blancas', '[Oreo]'], ['jugo de naranaj', 'Jugo de naranja'], ['pan integarl', 'Pan integral'],
    ['dulce de lehce', 'Dulce de leche'], ['de frutilas', 'Torta de frutillas'],
  ])('«%s»', async (texto, esperado) => {
    const [r] = await buscar(texto);
    if (esperado.startsWith('[')) expect(`[${r?.marca}]`).toBe(esperado);
    else expect(r?.nombre).toBe(esperado);
  });

  it('lo que solo se parece queda marcado, y lo que coincide entero no', async () => {
    const [parecido] = await buscar('tortilla de papas con mermelada');
    expect(parecido?.parcial).toBe(true);
    expect((await buscar('tortilla de papas'))[0]?.parcial).toBeUndefined();
  });

  it('lo que queda de una o dos letras no trae cualquier cosa', async () => {
    expect(await buscar('a xyzq')).toEqual([]);
  });
});

describe('la búsqueda de bugs del 14/12/2026', () => {
  const buscar = (texto: string, idioma: Opciones['idioma'], region: string) => buscarAlimentos(base, texto, { idioma, region });

  it('el cucurucho y el cono de helado son con helado; el cono vacío se llama así', async () => {
    for (const [texto, idioma, region, esperado] of [
      ['cucurucho', 'es', 'UY', 'Cucurucho de helado'], ['cono de helado', 'es', 'AR', 'Cucurucho de helado'],
      ['ice cream cone', 'en', 'US', 'Ice cream cone'], ['cucurucho vacío', 'es', 'UY', 'Cono de galleta sin helado'],
    ] as const) {
      expect([texto, (await buscar(texto, idioma, region))[0]?.nombre]).toEqual([texto, esperado]);
    }
    // El cucurucho es un nombre de algunos países, no de todos.
    for (const texto of ['cucurucho', 'cucurucho vacío']) {
      const conos = (await buscar(texto, 'es', 'MX')).filter((r) => r.nombre === 'Helado en cono' || r.nombre === 'Cono de galleta sin helado');
      expect([texto, conos.length > 0 && conos.every((r) => r.deOtraRegion)]).toEqual([texto, true]);
    }
  });

  it('el termo no es el mate', async () => {
    for (const texto of ['termo', 'termo de café']) {
      expect([texto, (await buscar(texto, 'es', 'UY')).some((r) => r.nombre === 'Mate')]).toEqual([texto, false]);
    }
  });

  it('con la app en inglés, lo escrito en plural en español es lo de siempre, no un plato que lo lleva', async () => {
    for (const [texto, esperado] of [['manzanas', 'Apple'], ['tomates', 'Tomato'], ['zanahorias', 'Carrot'], ['huevos duros', 'Hard-boiled egg']]) {
      expect([texto, (await buscar(texto, 'en', 'US'))[0]?.nombre]).toEqual([texto, esperado]);
    }
  });

  it('lo de USDA que se llama como un curado no sale dos veces, y una cadena da su menú', async () => {
    for (const [texto, repetido] of [['bagel', 2707684], ['honey', 169640], ['big mac', 2706916]] as const) {
      expect([texto, (await buscar(texto, 'en', 'US')).some((r) => r.id === repetido)]).toEqual([texto, false]);
    }
    // Con otras kcal es otra cosa y sigue: el ruibarbo de USDA es el cocido con azúcar, y el pulpo, el cocido.
    for (const texto of ['rhubarb', 'octopus', 'falafel', 'potato pancakes']) {
      expect([texto, (await buscar(texto, 'en', 'US')).some((r) => !r.curado && r.nombre.toLowerCase() === texto)]).toEqual([texto, true]);
    }
    expect((await buscar('mcdonalds', 'en', 'US'))[0]?.marca).toBe("McDonald's");
    // Lo de USDA con otro nombre sigue: el Whopper Jr. no está curado.
    expect((await buscar('whopper', 'en', 'US')).some((r) => r.id === 2706923)).toBe(true);
  });

  it('mientras se escribe, lo de siempre antes que un nombre de acá más largo: «arro» es el arroz, no el yamaní', async () => {
    for (const [texto, esperado] of [['arro', 'Arroz blanco cocido'], ['lech', 'Leche entera'], ['manz', 'Manzana'], ['milan', 'Milanesa']]) {
      expect([texto, (await buscar(texto, 'es', 'UY'))[0]?.nombre]).toEqual([texto, esperado]);
    }
    expect((await buscar('pap', 'es', 'UY'))[0]?.nombre).toBe('Papa');
  });

  it('mientras se escribe, lo que se empuja es el nombre que se ve, no otro de sus nombres: «mer» no es el vino por «merlot»', async () => {
    for (const [texto, region, otro] of [['mer', 'UY', 'Vino tinto'], ['mer', 'ES', 'Vino tinto'], ['bi', 'MX', 'Cerveza'], ['ac', 'UY', 'Pulpa de açaí'],
      ['ca', 'UY', 'Castañas de cajú'], ['du', 'UY', 'Shawarma'], ['em', 'UY', 'Queso suizo'], ['ja', 'ES', 'Jaca'], ['cho', 'ES', 'Choripán']] as const) {
      expect([texto, region, (await buscar(texto, 'es', region))[0]?.nombre]).toEqual([texto, region, expect.not.stringMatching(new RegExp(`^${otro}$`))]);
    }
    expect((await buscar('cer', 'es', 'UY'))[0]?.nombre).toMatch(/^Cerveza/);
    for (const [texto, otro] of [['tor', 'Pomelo'], ['fi', 'Jerez seco']]) {
      expect([texto, (await buscar(texto, 'es', 'UY')).slice(0, 3).map((r) => r.nombre)]).toEqual([texto, expect.not.arrayContaining([otro])]);
    }
    expect((await buscar('naranja', 'es', 'UY'))[1]?.nombre).not.toBe('Gaseosa de naranja');
    // En inglés, como siempre.
    for (const [texto, esperado] of [['ri', 'Cooked white rice'], ['mil', 'Whole milk'], ['chic', 'Grilled chicken breast']]) {
      expect([texto, (await buscar(texto, 'en', 'US'))[0]?.nombre]).toEqual([texto, esperado]);
    }
  });
});
