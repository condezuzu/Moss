// Progreso, con «Cuerpo · Fuerza» (30/11/2026, para aprobar). Es la parte 1 del vínculo rehecho
// (spec/estudio/lista-del-vinculo.md), en el lugar que eligió el dueño: adentro de Progreso, con un selector que se cambia
// tocando o deslizando de costado.
// - «Cuerpo» es Progreso tal cual (otra copia de SeccionProgreso, sin la entrada de Ascent), con la cintura.
// - «Fuerza» tiene el fondo de Ascent (el cuerpo del rango, M.cuerpoDelRango), que entra con el dedo: lo de hoy, las
//   últimas semanas, los ejercicios y la fila que abre Ascent. Lo que hay que cambiar del entrenamiento va en Ascent.
// - Sin vincular, «Fuerza» son tres diapositivas con ejemplos, y siempre se ve cómo vincular.
// Los textos recomiendan, no mandan. El peso y la cintura son los de la galería; lo demás, de ejemplo. Cada medida va en
// su gráfico: en uno solo, con dos escalas, parecerían compararse.
// Las secciones de verdad quedan debajo, tapadas (la clase cf-tapa en .tel): se ve el mismo cielo con su velo.

const T_CF = {
  es: {
    cuerpo: 'Cuerpo', fuerza: 'Fuerza', selector: 'Qué ver en Progreso', peso: 'Peso', sueno: 'Sueño', cintura: 'Cintura',
    hoy: 'Hoy', semanas: 'Tus últimas semanas', ejercicios: 'Tus ejercicios', general: 'Consejo general',
    enAscent: 'Tu entrenamiento, en Ascent', desde: 'hace 7 semanas', hasta: 'hoy', ejemplo: 'Ejemplo',
    antes: ['Entrenas piernas a las 18:40', 'Comer algo entre las 16:40 y las 17:40 puede ayudarte. Por ejemplo, avena con fruta.'],
    despues: ['Ya entrenaste piernas', 'Te recomiendo una cena con proteína y dormirte cerca de las 23:00: puede ayudarte a tener más energía mañana.'],
    estados: { sube: 'Sube', igual: 'Se mantiene', baja: 'Baja' },
    escenas: {
      bajando: { semanas: ['Bajaste 2,1 kg y tu fuerza se mantiene', 'Buen camino.'], cintura: ['Tienes 3 cm menos de cintura', 'Probablemente, menos grasa.'], peso: '75,0 kg', sueno: '7 h 30', medida: '85,5 cm' },
      subiendo: { semanas: ['Subiste 2 kg y tu fuerza también subió', 'Buen camino.'], cintura: ['Tu cintura casi no cambió', 'Va bien con tu objetivo de subir.'], cuerpo: ['Subiste 2 kg', 'Vas al ritmo de tu plan.'], peso: '77,0 kg', sueno: '7 h 30', medida: '86 cm' },
      subeSinFuerza: { semanas: ['Subiste 2 kg y tu fuerza se mantiene', 'Puedes probar subir un poco más lento.'], cintura: ['Tienes 2 cm más de cintura', 'Puede ser parte de subir de peso.'], cuerpo: ['Subiste 2 kg', 'Puedes probar subir un poco más lento.'], peso: '77,0 kg', sueno: '7 h 30', medida: '88 cm' },
      igual: { semanas: ['Tu peso y tu fuerza se mantienen', 'Vas parejo.'], cintura: ['Mismo peso y 3 cm menos de cintura', 'Probablemente, menos grasa.'], cuerpo: ['Tu peso se mantiene', 'Vas parejo.'], peso: '75,0 kg', sueno: '7 h 30', medida: '85,5 cm' },
      baja: { semanas: ['Tu fuerza viene bajando', 'En las últimas 4 semanas bajaste 1,6 kg y dormiste 35 min menos por noche: las dos cosas pueden influir. Te recomiendo probar dormirte un poco antes.'], cintura: ['Tienes 3 cm menos de cintura', 'Probablemente, menos grasa.'], peso: '75,0 kg', sueno: '6 h 55', medida: '85,5 cm' },
    },
    sinDatos: {
      hoy: 'Si hoy entrenas, comer algo una o dos horas antes puede ayudarte.',
      peso: 'Te recomiendo pesarte al despertar, después de ir al baño.', fuerza: 'En Ascent, puedes anotar las repeticiones de cada serie.',
      cintura: 'Puedes medirte la cintura de vez en cuando: a veces cambia aunque tu peso siga igual.',
    },
    diapositivas: [
      ['Tu peso y tu fuerza', 'Si tu peso cambia, ves también cómo va tu fuerza.'],
      ['Qué comer cuando entrenas', 'Antes y después, según la hora a la que entrenas.'],
      ['Qué puede influir en tu fuerza', 'Si baja, ves cómo dormiste y cómo cambió tu peso.'],
    ],
    nombreDiapositivas: 'Diapositivas', diapositiva: '{n} de {de}: {titulo}',
    dia: [['17:00', 'Avena con fruta'], ['18:40', 'Entrenas piernas'], ['20:30', 'Cena con proteína']],
    menosSueno: '35 min menos',
  },
  en: {
    cuerpo: 'Body', fuerza: 'Strength', selector: 'What to see in Progress', peso: 'Weight', sueno: 'Sleep', cintura: 'Waist',
    hoy: 'Today', semanas: 'Your last few weeks', ejercicios: 'Your exercises', general: 'General tip',
    enAscent: 'Your training, in Ascent', desde: '7 weeks ago', hasta: 'today', ejemplo: 'Example',
    antes: ['You train legs at 18:40', 'Eating something between 16:40 and 17:40 may help. For example, oatmeal with fruit.'],
    despues: ['You’ve trained legs today', 'I’d suggest a dinner with protein and falling asleep around 23:00: it may help you have more energy tomorrow.'],
    estados: { sube: 'Going up', igual: 'Holding steady', baja: 'Going down' },
    escenas: {
      bajando: { semanas: ['You lost 2.1 kg and kept your strength', 'You’re on a good path.'], cintura: ['Your waist is 3 cm smaller', 'Probably less fat.'], peso: '75.0 kg', sueno: '7 h 30', medida: '85.5 cm' },
      subiendo: { semanas: ['You gained 2 kg and your strength went up too', 'You’re on a good path.'], cintura: ['Your waist barely changed', 'That fits your goal of gaining weight.'], cuerpo: ['You gained 2 kg', 'You’re on pace with your plan.'], peso: '77.0 kg', sueno: '7 h 30', medida: '86 cm' },
      subeSinFuerza: { semanas: ['You gained 2 kg and your strength held steady', 'You could try gaining a bit more slowly.'], cintura: ['Your waist is 2 cm bigger', 'That can be part of gaining weight.'], cuerpo: ['You gained 2 kg', 'You could try gaining a bit more slowly.'], peso: '77.0 kg', sueno: '7 h 30', medida: '88 cm' },
      igual: { semanas: ['Your weight and strength are holding steady', 'Nice and steady.'], cintura: ['Same weight, 3 cm off your waist', 'Probably less fat.'], cuerpo: ['Your weight is holding steady', 'Nice and steady.'], peso: '75.0 kg', sueno: '7 h 30', medida: '85.5 cm' },
      baja: { semanas: ['Your strength has been going down', 'Over the last 4 weeks, you lost 1.6 kg and slept 35 min less per night: both may play a part. I’d suggest trying to fall asleep a bit earlier.'], cintura: ['Your waist is 3 cm smaller', 'Probably less fat.'], peso: '75.0 kg', sueno: '6 h 55', medida: '85.5 cm' },
    },
    sinDatos: {
      hoy: 'If you train today, eating something an hour or two before can help.',
      peso: 'I’d suggest weighing yourself when you wake up, after using the bathroom.', fuerza: 'In Ascent, you can log the reps for each set.',
      cintura: 'You can measure your waist now and then: it sometimes changes even when your weight doesn’t.',
    },
    diapositivas: [
      ['Your weight and strength', 'When your weight changes, see how your strength is doing.'],
      ['What to eat when you train', 'Before and after, based on when you train.'],
      ['What may affect your strength', 'If it drops, see how you slept and how your weight changed.'],
    ],
    nombreDiapositivas: 'Slides', diapositiva: '{n} of {de}: {titulo}',
    dia: [['17:00', 'Oatmeal with fruit'], ['18:40', 'You train legs'], ['20:30', 'Dinner with protein']],
    menosSueno: '35 min less',
  },
};

// Las series de ejemplo, de hace 7 semanas a hoy. La fuerza, en % de la primera semana; el sueño, en minutos.
const PAREJA_CF = [100, 101.2, 99.4, 100.6, 99.8, 100.9, 99.9, 100.3];
const SUBE_CF = [100, 100.4, 101.6, 101.3, 102.7, 103.2, 103.9, 104.8];
const BAJA_CF = [100, 100.6, 99.8, 100.2, 98.9, 97.2, 95.9, 94.6];
const OTRA_PAREJA_CF = [100, 99.3, 100.8, 100.1, 101, 99.6, 100.4, 100.1];
const PESO_BAJA_CF = [77.1, 77, 76.8, 76.6, 76.2, 75.8, 75.4, 75];
const PESO_SUBE_CF = [75, 75.2, 75.6, 75.9, 76.1, 76.5, 76.7, 77];
const DUERME_MAS_CF = [430, 433, 427, 436, 440, 443, 446, 450];
const DUERME_MENOS_CF = [450, 453, 447, 450, 438, 427, 420, 415];
const DATOS_CF = {
  bajando: { peso: PESO_BAJA_CF, fuerza: ['igual', PAREJA_CF], sueno: DUERME_MAS_CF, cintura: [88.5, 87, 85.5], ejercicios: [['sentadilla', 'igual', PAREJA_CF], ['press_banca', 'sube', SUBE_CF.map((v, i) => v - i * 0.2)], ['peso_muerto', 'igual', OTRA_PAREJA_CF]] },
  subiendo: { peso: PESO_SUBE_CF, fuerza: ['sube', SUBE_CF], sueno: DUERME_MAS_CF, cintura: [85.5, 85.8, 86], ejercicios: [['sentadilla', 'sube', SUBE_CF], ['press_banca', 'sube', SUBE_CF.map((v, i) => v - i * 0.12 + (i % 2 ? 0.6 : 0))], ['peso_muerto', 'igual', PAREJA_CF]] },
  subeSinFuerza: { peso: PESO_SUBE_CF, fuerza: ['igual', PAREJA_CF], sueno: DUERME_MAS_CF, cintura: [86, 87.1, 88], ejercicios: [['sentadilla', 'igual', OTRA_PAREJA_CF], ['press_banca', 'igual', PAREJA_CF], ['peso_muerto', 'igual', PAREJA_CF.map((v, i) => v + (i % 2 ? -0.7 : 0.5))]] },
  igual: { peso: [75, 75.2, 74.9, 75.1, 75, 75.2, 74.9, 75], fuerza: ['igual', PAREJA_CF], sueno: DUERME_MAS_CF, cintura: [88.5, 87, 85.5], ejercicios: [['sentadilla', 'igual', PAREJA_CF], ['press_banca', 'igual', OTRA_PAREJA_CF], ['peso_muerto', 'igual', PAREJA_CF.map((v, i) => v + (i % 2 ? -0.7 : 0.5))]] },
  baja: { peso: PESO_BAJA_CF, fuerza: ['baja', BAJA_CF], sueno: DUERME_MENOS_CF, cintura: [88.5, 87, 85.5], ejercicios: [['press_banca', 'baja', BAJA_CF.map((v, i) => v - i * 0.1)], ['sentadilla', 'baja', BAJA_CF.map((v, i) => v + (i % 2 ? 0.5 : -0.2))], ['peso_muerto', 'igual', PAREJA_CF]] },
};

// Cada vista: la escena, el momento del día, la parte en la que abre (0 es Cuerpo) y el rango de Ascent (sin él, el polvo
// del día uno, como en la sección de Ascent).
const VISTAS_CF = {
  cuerpo: { seg: 0 }, entrenado: { momento: 'despues' }, subiendo: { escena: 'subiendo' }, subeSinFuerza: { escena: 'subeSinFuerza' },
  igual: { escena: 'igual', seg: 0 }, baja: { escena: 'baja' }, sinDatos: { escena: 'sinDatos' }, saturno: { rango: [4, 'Saturno'] }, sol: { rango: [5, null] },
};

// Las reglas del gesto de la galería (galeria.js): cambia con un quinto de la pantalla o con un tirón; el viaje dura
// 340 ms con la curva de Ascent, y donde no hay nada cede un cuarto de lo que se mueve el dedo.
const DECIDE_CF = 14;
const UMBRAL_CF = 0.22;
const VELOCIDAD_CF = 0.35;
const VIAJE_CF = 340;
const CEDE_CF = 0.25;
const CURVA_CF = 'cubic-bezier(0.16, 1, 0.3, 1)';
// El cuerpo de Ascent está lejos: se corre poco con el scroll, al cambiar de parte y con cada diapositiva. Los que tienen
// borde van más arriba que en la sección de Ascent: si no, su lado con luz queda detrás de la primera tarjeta.
const CUERPO_CF = { arriba: 84, scroll: 0.12, tope: 40, entra: 56, diapositiva: 10 };

function bezierCF(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (u) => {
    let t = u;
    for (let i = 0; i < 8; i++) {
      const d = (3 * ax * t + 2 * bx) * t + cx;
      if (Math.abs(d) < 1e-6) break;
      t = Math.min(1, Math.max(0, t - (((ax * t + bx) * t + cx) * t - u) / d));
    }
    return ((ay * t + by) * t + cy) * t;
  };
}
const curvaCF = bezierCF(0.16, 1, 0.3, 1);

const CSS_CF = `
/* Sin verse, tampoco se llega con el teclado ni con VoiceOver. */
.tel.cf-tapa > .pagina-app, .tel.cf-tapa > .as-techo { opacity: 0 !important; visibility: hidden !important; transition: opacity 0.3s ease, visibility 0s 0.3s; }
/* Los tres colores se distinguen también con daltonismo sobre este fondo; además, cada línea lleva su nombre. */
.tel .pr-pantalla.cf { --cf-peso: #b48d38; --cf-sueno: #4f78e6; --cf-fuerza: #d4577f; --cf-2: rgba(239, 230, 207, 0.78); --cf-3: rgba(239, 230, 207, 0.64); background: transparent; -webkit-user-select: none; user-select: none; }
.cf .pagina-app::after { display: none; }
.cf button { -webkit-tap-highlight-color: transparent; }
.cf :focus-visible { outline: 2px solid var(--cf-2); outline-offset: 2px; }
.cf-vista { position: absolute; inset: 0; animation: cf-ap 0.3s ease both; }
.cf-vista.cf-sigue { animation: none; }

/* El fondo de Ascent, detrás de Fuerza: entra con el dedo. */
.cf-fondo { position: absolute; inset: 0; overflow: hidden; pointer-events: none; background: #05060a; opacity: 0; }
/* Corrido, su borde no corta el cuerpo: lo corta el de la pantalla. */
.cf-fondo > .as-cielo { overflow: visible; transform: translateX(var(--cf-x, 0px)); }
/* Detrás de la fecha y el título, apenas más oscuro. */
.cf-fondo::after { content: ''; position: absolute; inset: 0; background: radial-gradient(ellipse 250px 130px at 0 76px, rgba(5, 6, 10, 0.82), rgba(5, 6, 10, 0.5) 45%, rgba(5, 6, 10, 0)); }

/* Arriba, la fecha, el título y el selector; al bajar, el título se va y el selector queda. */
.cf-cab { position: absolute; z-index: 3; left: 0; right: 0; top: 0; padding: calc(var(--arriba) + 2px) 18px 0; pointer-events: none; }
.cf-cab::before { content: ''; position: absolute; left: 0; right: 0; top: 0; bottom: -18px; background: linear-gradient(180deg, rgba(3, 5, 12, 0.99), rgba(3, 5, 12, 0.985) calc(100% - 18px), rgba(3, 5, 12, 0)); opacity: var(--cf-k, 0); }
.cf-cab > * { position: relative; }
.cf-titulos { display: grid; gap: 2px; padding-bottom: 16px; }
.cf-selector { pointer-events: auto; touch-action: pan-y; position: relative; display: grid; grid-template-columns: 1fr 1fr; height: 44px; padding: 3px; border-radius: 13px; background: rgba(13, 15, 22, 0.78); border: 1px solid rgba(239, 230, 207, 0.11); }
.cf-selector > i { position: absolute; left: 3px; top: 3px; bottom: 3px; width: calc(50% - 3px); border-radius: 10px; background: rgba(239, 230, 207, 0.15); box-shadow: 0 1px 8px rgba(0, 0, 0, 0.35); }
.cf-selector button { position: relative; appearance: none; border: 0; background: none; cursor: pointer; padding: 0; font: 500 15px/1 var(--texto); letter-spacing: 0.01em; color: rgba(239, 230, 207, 0.62); }
/* Cada parte mide 36 px por dentro del borde: lo que se toca llega a los 44 del selector. */
.cf-selector button::after { content: ''; position: absolute; inset: -4px 0; }
.cf-pistas { position: absolute; inset: 0; overflow: hidden; }
.cf-panel { position: absolute; inset: 0; }
.cf-scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; padding: 0 18px calc(var(--pestanas) + 40px); scrollbar-width: none; touch-action: pan-y; color: var(--tinta); }
.cf-scroll::-webkit-scrollbar { display: none; }
.cf-vista .pg-cab, .cf-vista .dt-franja { display: none; }
.cf-vista .pg-scroll, .cf-vista .cf-scroll { padding-top: var(--cf-cab, 180px); scroll-padding-top: calc(var(--arriba) + 70px); }
.cf-suelto { display: contents; }
/* Con otro estado, sin lo de Progreso que lo contradice (el plan de bajar, su peso, su grasa y sus medidas). */
.cf-otra .pg-plan, .cf-otra .pg-llegada, .cf-otra .pg-peso, .cf-otra .pg-grasa, .cf-otra .pg-mas, .cf-sin-datos .pg-control { display: none; }

.cf .pg-carta.cf-carta { gap: 8px; padding: 16px; }
/* Sobre el fondo de Ascent, llenas: el cuerpo no se ve debajo del texto. */
.cf-panel.as-vars .pg-carta, .cf-ascent, .cf-dib { background: #0a0c12; border: 1px solid rgba(62, 70, 89, 0.62); }
.cf-rotulo { display: flex; align-items: center; justify-content: space-between; gap: 10px; font: 400 13px/1.2 var(--texto); color: var(--cf-3); }
.cf-frase { margin: 0; font: 500 20px/1.25 var(--texto); color: var(--tinta); text-wrap: balance; }
.cf-cierre { margin: 0; font: 400 15px/1.45 var(--texto); color: var(--cf-2); text-wrap: pretty; }
.cf .pg-carta.cf-consejo { border-style: dashed; }
.cf-consejo .cf-cierre { color: var(--tinta); }

/* Un carril por medida, con el mismo tiempo, su nombre y su valor de hoy. */
.cf-carriles { position: relative; display: grid; gap: 10px; margin-top: 6px; }
.cf-carril { position: relative; display: grid; gap: 4px; }
.cf-carril-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; font: 400 14px/1.2 var(--texto); color: var(--cf-2); }
.cf-carril-cab span { display: inline-flex; align-items: center; gap: 7px; }
.cf-carril-cab i { flex: none; width: 14px; height: 3px; border-radius: 2px; background: var(--c); }
.cf-carril-cab b { font: 400 15px/1.2 var(--numeros); color: #fbf2d9; font-variant-numeric: tabular-nums; text-align: right; }
.cf-linea { display: block; width: 100%; overflow: visible; }
.cf-linea .base { stroke: rgba(239, 230, 207, 0.12); stroke-width: 1; vector-effect: non-scaling-stroke; }
.cf-linea path { fill: none; stroke: var(--c); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.cf-linea circle { fill: var(--c); stroke: #0a0c12; stroke-width: 2; }
.cf .animar path { stroke-dasharray: 1; animation: cf-traza 0.9s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
.cf .animar circle { animation: cf-ap 0.3s ease 0.75s backwards; }
.cf-eje { display: flex; justify-content: space-between; font: 400 13px/1 var(--texto); color: var(--cf-3); }

.cf-filas { display: grid; margin-bottom: -6px; }
.cf-fila { display: grid; grid-template-columns: minmax(0, 1fr) 96px; align-items: center; gap: 12px; min-height: 56px; padding: 8px 0; }
.cf-fila + .cf-fila { border-top: 1px solid rgba(239, 230, 207, 0.08); }
.cf-fila b { display: block; font: 400 16px/1.3 var(--texto); color: var(--tinta); }
.cf-fila small { display: block; margin-top: 3px; font: 400 14px/1.2 var(--texto); color: var(--cf-2); }

.cf-ascent { appearance: none; cursor: pointer; display: grid; grid-template-columns: 30px minmax(0, 1fr) 16px; align-items: center; gap: 12px; width: 100%; min-height: 56px; margin-top: 12px; padding: 10px 16px; border-radius: 20px; color: var(--tinta); font: 400 16px/1.25 var(--texto); text-align: left; transition: transform 0.15s; }
.cf-ascent:active { transform: scale(0.985); }
.cf-ascent > span:first-child svg { display: block; width: 28px; height: 28px; }
.cf-ascent > svg { width: 16px; height: 16px; fill: none; stroke: var(--cf-3); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

/* Sin vincular: las diapositivas, los puntos y, siempre a la vista, cómo vincular. */
.cf-scroll.con-diapositivas { display: flex; flex-direction: column; padding-bottom: calc(var(--pestanas) + 10px); }
.cf-ventana { flex: 1 0 auto; display: flex; margin: 0 -18px; overflow: hidden; }
.cf-riel { display: flex; flex: 1; min-width: 0; }
.cf-diapo { flex: 0 0 100%; box-sizing: border-box; min-width: 0; display: flex; flex-direction: column; padding: 6px 18px 0; }
.cf-dib { position: relative; flex: 1 0 auto; max-height: 330px; min-height: 176px; display: flex; flex-direction: column; justify-content: center; gap: 12px; padding: 38px 18px 18px; border-radius: 22px; overflow: hidden; }
.cf-dib .cf-ejemplo { position: absolute; left: 18px; top: 14px; font: 400 13px/1.2 var(--texto); color: var(--cf-3); }
.cf-dib .cf-carriles { margin: 0; gap: 14px; }
.cf-diapo h3 { margin: 18px 0 6px; font: 500 23px/1.2 var(--numeros); letter-spacing: -0.01em; color: var(--tinta); text-wrap: balance; }
.cf-diapo > p { min-height: 2.9em; }
/* Las semanas en las que bajó, marcadas en los dos carriles a la vez. */
.cf-banda { position: absolute; left: 43%; right: -8px; top: -5px; bottom: -5px; border-radius: 8px; background: rgba(239, 230, 207, 0.07); transform-origin: right; }
.cf-dia { --lado: 50px; --aire: 18px; list-style: none; margin: 0; padding: 0; display: grid; gap: var(--aire); }
.cf-dia li { position: relative; display: grid; grid-template-columns: 44px var(--lado) minmax(0, 1fr); align-items: center; gap: 14px; font: 400 17px/1.25 var(--texto); color: var(--tinta); }
.cf-dia li + li::before { content: ''; position: absolute; left: calc(57px + var(--lado) / 2); top: calc(var(--aire) * -1); height: var(--aire); border-left: 1.5px solid rgba(239, 230, 207, 0.2); }
.cf-dia time { font: 400 15px/1 var(--numeros); font-variant-numeric: tabular-nums; color: var(--cf-3); }
.cf-dia i { display: grid; place-items: center; width: var(--lado); height: var(--lado); border-radius: 50%; background: rgba(239, 230, 207, 0.06); border: 1px solid rgba(239, 230, 207, 0.14); box-sizing: border-box; }
.cf-dia li.fuerte i { border-color: var(--as-claro); color: var(--as-claro); }
.cf-dia svg { width: 23px; height: 23px; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
/* En un teléfono bajo, todo más junto. */
.bajo .cf-dib { min-height: 0; padding: 32px 16px 12px; gap: 8px; }
.bajo .cf-dib .cf-ejemplo { top: 10px; left: 16px; }
.bajo .cf-dib .cf-carriles { gap: 8px; }
.bajo .cf-dia { --lado: 28px; --aire: 4px; }
.bajo .cf-dia li { font-size: 15px; }
.bajo .cf-dia svg { width: 16px; height: 16px; }
.bajo .cf-diapo h3 { margin-top: 12px; font-size: 20px; }
.bajo .cf-que { order: 1; margin: 0; }
/* El dibujo de cada diapositiva se arma cuando asoma. */
.cf-diapo:not(.asoma) .cf-linea path { stroke-dasharray: 1; stroke-dashoffset: 1; }
.cf-diapo:not(.asoma) .cf-linea circle, .cf-diapo:not(.asoma) .cf-dia li, .cf-diapo:not(.asoma) .cf-banda { opacity: 0; }
.cf-diapo.asoma .cf-linea path { stroke-dasharray: 1; animation: cf-traza 1s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
.cf-diapo.asoma .cf-linea circle { animation: cf-ap 0.3s ease 0.85s backwards; }
.cf-diapo.asoma .cf-banda { animation: cf-banda 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) 0.7s backwards; }
.cf-diapo.asoma .cf-dia li { animation: cf-sube 0.45s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; animation-delay: calc(var(--i) * 130ms); }
.cf-puntos { flex: none; align-self: center; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 14px; min-width: 132px; height: 44px; border-radius: 22px; }
.cf-puntos i { display: block; width: calc(7px + 13px * var(--cf-a, 0)); height: 7px; border-radius: 4px; background: rgba(239, 230, 207, calc(0.34 + 0.56 * var(--cf-a, 0))); }
.cf-pie { flex: none; display: grid; gap: 4px; }
.cf-que { display: flex; align-items: center; justify-content: center; gap: 10px; margin: 0 0 8px; font: 400 14px/1.35 var(--texto); color: var(--cf-2); }
.cf-que svg { flex: none; width: 30px; height: 30px; }
.cf-boton { appearance: none; cursor: pointer; min-height: 50px; border: 0; border-radius: 14px; background: var(--oro); color: #1a1406; font: 500 16px/1.2 var(--texto); transition: transform 0.15s, background 0.2s; }
.cf-boton:active { transform: scale(0.98); background: var(--oro-claro); }
.cf-pie .cm-enlace { justify-self: center; min-height: 44px; padding: 0 8px; font-size: 14px; line-height: 1.3; text-align: center; }

/* Con su propio nombre: el polvo de Ascent usa «entra» en sus capas, y dejaría de girar. */
.cf-entra { animation: cf-sube 0.45s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; animation-delay: calc(var(--i, 0) * 60ms); }
/* Al vincular, lo de antes se va mientras lo nuevo entra. */
.cf-se-va { position: absolute; inset: 0; pointer-events: none; animation: cf-desap 0.28s ease both; }
.cf-se-va * { animation: none !important; }
@keyframes cf-ap { from { opacity: 0; } }
@keyframes cf-desap { to { opacity: 0; } }
@keyframes cf-sube { from { opacity: 0; transform: translateY(10px); } }
@keyframes cf-traza { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes cf-banda { from { opacity: 0; transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) {
  .cf-vista, .cf-entra, .cf .animar path, .cf .animar circle, .cf-se-va, .cf-diapo.asoma * { animation: none !important; }
  .tel.cf-tapa > .pagina-app, .tel.cf-tapa > .as-techo, .cf-boton, .cf-ascent { transition: none; }
}
`;

Galeria.propuesta({
  id: 'cuerpoYFuerza',
  titulo: 'Progreso: Cuerpo y Fuerza',
  texto: 'Lo que elegiste, adentro de Progreso; se cambia tocando o deslizando. <b>Cuerpo</b> es Progreso como hoy, con la cintura. <b>Fuerza</b> tiene el fondo de Ascent: lo de hoy, tu peso con tu fuerza y tus ejercicios. Cuerpo acá es una copia: se despliega, pero no cambia tu plan. <b>Sin vincular</b>, Fuerza muestra tres diapositivas con ejemplos: deslizá para verlas.',
  vistas: [['fuerza', 'Fuerza, antes de entrenar'], ['cuerpo', 'Cuerpo'], ['sinVincular', 'Sin vincular: las diapositivas']],
  mas: [['entrenado', 'Después de entrenar'], ['subiendo', 'Subiste y tu fuerza también'], ['subeSinFuerza', 'Subiste y tu fuerza se mantiene'], ['igual', 'Mismo peso, menos cintura'], ['baja', 'Tu fuerza viene bajando'], ['sinDatos', 'Sin datos: los consejos'], ['saturno', 'El fondo con otro rango: Saturno'], ['sol', 'El fondo con otro rango: el Sol'], ['en', 'En inglés']],
  principal: 0,
  crear(g) {
    g.estilo('cf-css', CSS_CF);
    const M = window.AscentDeMentira;
    const u = Util.crear(g.opciones);
    const { tx, el, boton } = u;
    const tel = g.tel;
    const ascent = g.secciones.ascent;
    const p = g.pantalla('cf', { conBarra: true });
    const quieto = () => g.movimientoReducido || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = () => T_CF[g.idioma] || T_CF.es;
    const marcaUnida = M.marcaChica.replace(/class="(as-marca(?:-chica)?)"/, 'class="$1 unida"');
    const entre01 = (v) => Math.max(0, Math.min(1, v));

    const s = { vista: null, escena: 'bajando', momento: 'antes', seg: 1, antes: null, idiomaEn: null, rango: null, diapositiva: 0, mirar: 0, seVinculo: false, porLaBarra: -1e9 };
    let sel = null;
    // Cuántas tarjetas entraron ya (una detrás de la otra); en −1, se pinta sin animar.
    let orden = 0;
    const conAscent = () => s.vista !== 'sinVincular' || s.seVinculo;
    const sinDatos = () => s.escena === 'sinDatos';
    const escena = () => t().escenas[sinDatos() ? 'bajando' : s.escena];
    const datos = () => DATOS_CF[sinDatos() ? 'bajando' : s.escena];

    // ------------------------------------------------------------ las piezas
    const entra = (n) => { if (!quieto() && orden >= 0) { n.classList.add('cf-entra'); n.style.setProperty('--i', String(orden++)); } return n; };
    function carta(rotulo, clase) {
      const c = el('article', 'pg-carta cf-carta ' + (clase || ''));
      c.appendChild(el('div', 'cf-rotulo', rotulo));
      return entra(c);
    }
    /** Una línea en el tiempo, en su propia escala: la forma de una serie, sin compararla con otra. */
    function linea(serie, color, alto, minimo, ancho = 300, animar = !quieto() && orden >= 0) {
      const min = Math.min(...serie), max = Math.max(...serie);
      // Un mínimo de escala: si no, un cambio chico parecería una montaña.
      const medio = (min + max) / 2, rango = Math.max(max - min, minimo);
      const x = (i) => 5 + (i / (serie.length - 1)) * (ancho - 10), y = (v) => 6 + (1 - (v - (medio - rango / 2)) / rango) * (alto - 12);
      const caja = el('div');
      caja.innerHTML = `<svg class="cf-linea${animar ? ' animar' : ''}" viewBox="0 0 ${ancho} ${alto}" style="--c: ${color}" aria-hidden="true"><line class="base" x1="0" x2="${ancho}" y1="${alto - 1}" y2="${alto - 1}"/><path pathLength="1" d="${serie.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(serie.length - 1).toFixed(1)}" cy="${y(serie[serie.length - 1]).toFixed(1)}" r="5"/></svg>`;
      return caja.firstElementChild;
    }
    function carril(clave, valor, serie, alto, animar) {
      const c = el('div', 'cf-carril'), cab = el('div', 'cf-carril-cab'), n = el('span');
      const color = `var(--cf-${clave === 'cintura' ? 'peso' : clave})`;
      c.style.setProperty('--c', color);
      n.append(el('i'), t()[clave]);
      cab.append(n, el('b', null, valor));
      c.append(cab, linea(serie, color, alto, { peso: 2, fuerza: 8, sueno: 40, cintura: 4 }[clave], 300, animar));
      return c;
    }
    const eje = (desde, hasta) => { const e = el('div', 'cf-eje'); e.append(el('span', null, desde), el('span', null, hasta)); return e; };
    function cartaCon(rotulo, [frase, cierre], carriles, fechas = [t().desde, t().hasta]) {
      const c = carta(rotulo), dentro = el('div', 'cf-carriles');
      dentro.append(...carriles, eje(...fechas));
      c.append(el('h3', 'cf-frase', frase), el('p', 'cf-cierre', cierre), dentro);
      return c;
    }
    function consejo(rotulo, texto) {
      const c = carta(rotulo, 'cf-consejo');
      c.querySelector('.cf-rotulo').appendChild(el('span', null, t().general));
      c.appendChild(el('p', 'cf-cierre', texto));
      return c;
    }

    // ------------------------------------------------------------ Cuerpo: Progreso, con la cintura
    // Cada vista abre con su copia, como recién abierta. Se puede desplegar y cambiar el período del peso; el plan, las metas
    // y registrar son de la sección de verdad.
    const SE_TOCA = '.pg-cc-fila, .pg-mas-fila, .pg-peso .aj-seg, .cm-enlace:not(.pg-plan-cambiar)';
    let progreso = null, pgScroll = null;
    const crearProgreso = () => SeccionProgreso.crear(el('div'), Object.assign({}, g.opciones, {
      comida: g.secciones.comida,
      persona: g.persona,
      metaDeMoss: () => g.secciones.comida.meta,
      ponerEstrategia() {},
      ponerMeta() {},
      registrarPeso() {},
      medir() {},
      sinDeficit: () => !!(g.secciones.perfil && g.secciones.perfil.sinDeficit),
      // La sección suma esto al final de todo: la cintura va antes de la grasa, que sale de ella.
      asomoDeAscent() {
        const caja = el('div', 'cf-suelto');
        caja.append(...deCuerpo());
        queueMicrotask(() => { const grasa = caja.isConnected && caja.parentNode.querySelector('.pg-grasa'); if (grasa) grasa.before(caja); });
        return caja;
      },
    }));
    function estrenarProgreso() {
      progreso = crearProgreso();
      pgScroll = progreso.zona.querySelector('.pg-scroll');
      pgScroll.addEventListener('scroll', () => alDesplazar(0), { passive: true });
      progreso.zona.addEventListener('click', (ev) => { if (ev.target.closest('button') && !ev.target.closest(SE_TOCA)) ev.stopPropagation(); }, true);
    }
    function deCuerpo() {
      // Al desplegar algo de Progreso, la sección se vuelve a pintar: la cintura no entra otra vez.
      const antes = orden;
      orden = -1;
      const medidas = [Datos.MEDIDAS[0], Datos.MEDIDAS[Datos.MEDIDAS.length - 1]].map((m) => u.fechaCorta(m.fecha));
      const cartas = sinDatos() ? [consejo(t().peso, t().sinDatos.peso), consejo(t().cintura, t().sinDatos.cintura)] : [
        escena().cuerpo ? cartaCon(t().peso, escena().cuerpo, [carril('peso', escena().peso, datos().peso, 64)]) : null,
        cartaCon(t().cintura, escena().cintura, [carril('cintura', escena().medida, datos().cintura, 56)], medidas),
      ];
      orden = antes;
      // Con el mismo peso, lo que cambió es la cintura: va primero.
      return (s.escena === 'igual' ? cartas.reverse() : cartas).filter(Boolean);
    }

    // ------------------------------------------------------------ Fuerza, con Ascent vinculada
    function cartaHoy() {
      if (sinDatos()) return consejo(t().hoy, t().sinDatos.hoy);
      const c = carta(t().hoy), [frase, cierre] = t()[s.momento];
      c.append(el('h3', 'cf-frase', frase), el('p', 'cf-cierre', cierre));
      return c;
    }
    function cartaSemanas() {
      if (sinDatos()) return consejo(t().semanas, t().sinDatos.fuerza);
      const d = datos(), e = escena();
      return cartaCon(t().semanas, e.semanas, [carril('peso', e.peso, d.peso, 44), carril('fuerza', t().estados[d.fuerza[0]], d.fuerza[1], 44), carril('sueno', e.sueno, d.sueno, 44)]);
    }
    function cartaEjercicios() {
      if (sinDatos()) return null;
      const c = carta(t().ejercicios), filas = el('div', 'cf-filas');
      datos().ejercicios.forEach(([id, estado, serie]) => {
        const fila = el('div', 'cf-fila'), textos = el('span');
        textos.append(el('b', null, tx('ascent.ejercicios.' + id)), el('small', null, t().estados[estado]));
        fila.append(textos, linea(serie, 'var(--cf-fuerza)', 40, 8, 96));
        filas.appendChild(fila);
      });
      c.appendChild(filas);
      return c;
    }
    const filaAscent = () => entra(boton('cf-ascent', `<span>${marcaUnida}</span><span>${t().enAscent}</span>${Util.icono('adelante')}`, () => g.haptico('suave')));

    // ------------------------------------------------------------ Fuerza, sin vincular: las diapositivas
    // En un teléfono bajo, los dibujos son más chicos: así se ve el botón sin bajar.
    const bajo = () => tel.clientHeight < 720;
    const altoDelDibujo = () => (tel.clientHeight < 600 ? 24 : bajo() ? 34 : 72);
    const DIBUJOS = [
      () => {
        const c = el('div', 'cf-carriles'), d = DATOS_CF.bajando;
        c.append(carril('peso', t().escenas.bajando.peso, d.peso, altoDelDibujo(), false), carril('fuerza', t().estados.igual, d.fuerza[1], altoDelDibujo(), false));
        return c;
      },
      () => {
        const dia = el('ol', 'cf-dia');
        t().dia.forEach(([hora, texto], i) => {
          const li = el('li', i === 1 ? 'fuerte' : ''), icono = el('i');
          li.style.setProperty('--i', String(i));
          icono.innerHTML = Util.icono(i === 1 ? 'pesa' : 'comida');
          li.append(el('time', null, hora), icono, el('span', null, texto));
          dia.appendChild(li);
        });
        return dia;
      },
      () => {
        const c = el('div', 'cf-carriles'), d = DATOS_CF.baja;
        c.append(el('div', 'cf-banda'), carril('fuerza', t().estados.baja, d.fuerza[1], altoDelDibujo(), false), carril('sueno', t().menosSueno, d.sueno, altoDelDibujo(), false));
        return c;
      },
    ];
    function diapositivas() {
      const ventana = el('div', 'cf-ventana'), riel = el('div', 'cf-riel'), puntos = el('div', 'cf-puntos'), pie = el('div', 'cf-pie');
      const todas = t().diapositivas;
      const hojas = todas.map(([titulo, texto], i) => {
        const d = el('section', 'cf-diapo'), dib = el('div', 'cf-dib');
        dib.append(el('span', 'cf-ejemplo', t().ejemplo), DIBUJOS[i]());
        d.append(dib, el('h3', null, titulo), el('p', 'cf-cierre', texto));
        riel.appendChild(d);
        return d;
      });
      // Como el control de páginas de iOS: tocando a la derecha pasa a la que sigue, y a la izquierda, a la de antes.
      const mover = (d) => { const i = sel.carrusel.destino + d; if (hojas[i]) sel.carrusel.ir(i); };
      puntos.innerHTML = todas.map(() => '<i></i>').join('');
      puntos.tabIndex = 0;
      Object.entries({ role: 'slider', 'aria-label': t().nombreDiapositivas, 'aria-valuemin': 1, 'aria-valuemax': todas.length }).forEach(([k, v]) => puntos.setAttribute(k, v));
      puntos.addEventListener('click', (ev) => { const r = puntos.getBoundingClientRect(); mover(ev.clientX < r.left + r.width / 2 ? -1 : 1); });
      puntos.addEventListener('keydown', (ev) => {
        const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[ev.key];
        if (d) { ev.preventDefault(); mover(d); }
      });
      ventana.appendChild(riel);
      const que = el('p', 'cf-que');
      que.innerHTML = M.marcaChica;
      que.appendChild(el('span', null, M.frases().queEsAscent));
      pie.append(que, boton('cf-boton', tx('ascent.vincular'), () => ascent.abrirVincular()), boton('cm-enlace', tx('ascent.conseguir'), () => g.haptico('suave')));
      sel.carrusel = crearTira({
        inicio: s.diapositiva,
        ancho: () => ventana.clientWidth || tel.clientWidth || 1,
        vecina: (i, d) => (hojas[i + d] ? i + d : null),
        pintar(k) {
          riel.style.transform = `translateX(${(-100 * k).toFixed(2)}%)`;
          hojas.forEach((h, i) => {
            if (Math.abs(k - i) < 0.7) h.classList.add('asoma');
            else if (Math.abs(k - i) >= 1) h.classList.remove('asoma');
            puntos.children[i].style.setProperty('--cf-a', entre01(1 - Math.abs(k - i)).toFixed(3));
          });
          pintarFondo();
        },
        alLlegar(i) {
          s.diapositiva = i;
          hojas.forEach((h, j) => { h.inert = j !== i; });
          puntos.setAttribute('aria-valuenow', i + 1);
          puntos.setAttribute('aria-valuetext', t().diapositiva.replace('{n}', i + 1).replace('{de}', todas.length).replace('{titulo}', todas[i][0]));
        },
      });
      return [ventana, puntos, pie];
    }
    /** Lo de Fuerza, con lo de antes yéndose si cambia (al vincular). */
    function armarFuerza(conSalida) {
      const sc = sel.fScroll;
      if (conSalida && !quieto()) {
        const copia = sc.cloneNode(true);
        copia.classList.add('cf-se-va');
        copia.inert = true;
        sc.after(copia);
        copia.scrollTop = sc.scrollTop;
        copia.addEventListener('animationend', (ev) => { if (ev.target === copia) copia.remove(); });
      }
      if (sel.carrusel) sel.carrusel.parar();
      sel.carrusel = null;
      sel.bajo = bajo();
      sc.classList.toggle('con-diapositivas', !conAscent());
      sc.classList.toggle('bajo', sel.bajo);
      sc.replaceChildren(...(conAscent() ? [cartaHoy(), cartaSemanas(), cartaEjercicios(), filaAscent()] : diapositivas()).filter(Boolean));
      if (sel.carrusel) { sel.carrusel.poner(s.diapositiva); sel.carrusel.alLlegar(s.diapositiva); }
    }
    /** Lo que cambia desde afuera con la propuesta abierta: el vínculo (en la hoja de verdad o en el panel) y el rango. */
    function mirar() {
      const r = ascent.rango;
      if (r.rango !== s.rango[0] || r.planeta !== s.rango[1]) {
        s.rango = s.antes.rango = [r.rango, r.planeta];
        pintarCielo();
        pintarFondo();
      }
      if (!ascent.vinculada || conAscent()) return;
      s.seVinculo = true;
      gesto = null;
      orden = 0;
      armarFuerza(true);
      sel.fScroll.scrollTop = 0;
      if (Math.round(sel.tira.destino) === 1) {
        sel.tira.ir(1);
        ponerCab(0);
        // El botón que tenía el foco ya no está.
        if (document.activeElement === document.body) sel.botones[1].focus({ preventScroll: true });
      }
    }

    // ------------------------------------------------------------ lo que se desliza de costado
    /** Una tira de páginas: las dos partes, o las diapositivas. `pintar(k)`, con k en páginas. */
    function crearTira(o) {
      let k = o.inicio || 0;
      let destino = k;
      let animacion = 0;
      const tira = {
        get k() { return k; },
        get destino() { return destino; },
        get moviendo() { return !!animacion; },
        alLlegar: o.alLlegar,
        parar() { cancelAnimationFrame(animacion); animacion = 0; },
        poner(v) { k = v; o.pintar(k); },
        ir(i) {
          tira.parar();
          destino = i;
          const desde = k;
          if (quieto() || Math.abs(desde - i) < 0.001) { tira.poner(i); o.alLlegar(i); return; }
          const t0 = performance.now();
          const paso = (ahora) => {
            const x = entre01((ahora - t0) / VIAJE_CF);
            tira.poner(desde + (i - desde) * curvaCF(x));
            if (x < 1) animacion = requestAnimationFrame(paso);
            else { animacion = 0; o.alLlegar(i); }
          };
          animacion = requestAnimationFrame(paso);
        },
        arrastrar(desde, dx) {
          let corrida = -dx / o.ancho();
          if (o.vecina(desde, dx < 0 ? 1 : -1) === null) corrida *= CEDE_CF;
          tira.poner(desde + Math.max(-1, Math.min(1, corrida)));
        },
        soltar(desde, dx, v) {
          const vecina = o.vecina(desde, dx < 0 ? 1 : -1);
          const rapido = dx < 0 ? v <= -VELOCIDAD_CF : v >= VELOCIDAD_CF;
          tira.ir(vecina !== null && (Math.abs(dx) >= o.ancho() * UMBRAL_CF || rapido) ? vecina : desde);
        },
      };
      return tira;
    }

    // ------------------------------------------------------------ el selector y el fondo
    function montar(inicial, volver) {
      const v = el('div', 'cf-vista' + (volver ? ' cf-sigue' : '') + (escena().cuerpo || sinDatos() ? ' cf-otra' : '') + (sinDatos() ? ' cf-sin-datos' : ''));
      const fondo = el('div', 'cf-fondo as-vars'), cielo = el('div');
      fondo.setAttribute('aria-hidden', 'true');
      fondo.appendChild(cielo);
      const cab = el('header', 'cf-cab'), titulos = el('div', 'cf-titulos'), selector = el('div', 'cf-selector'), pulgar = el('i');
      const hoy = u.partes(Datos.HOY);
      titulos.append(el('div', 'pg-fecha', tx('cielo.fecha', { dia: tx('fecha.dias.' + hoy.dia), num: hoy.num, mes: tx('fecha.mesesCortos.' + hoy.mes) })), el('h2', 'pg-titulo', tx('progreso.titulo')));
      selector.setAttribute('role', 'tablist');
      selector.setAttribute('aria-label', t().selector);
      pulgar.setAttribute('aria-hidden', 'true');
      const botones = ['cuerpo', 'fuerza'].map((clave, i) => {
        const b = boton('cf-segmento', t()[clave], () => irASegmento(i));
        b.setAttribute('role', 'tab');
        b.id = 'cf-tab-' + clave;
        b.setAttribute('aria-controls', 'cf-parte-' + clave);
        return b;
      });
      selector.addEventListener('keydown', (ev) => {
        const i = { ArrowLeft: 0, ArrowRight: 1 }[ev.key];
        if (i === undefined) return;
        ev.preventDefault();
        irASegmento(i);
        botones[i].focus({ preventScroll: true });
      });
      selector.append(pulgar, ...botones);
      cab.append(titulos, selector);
      const pistas = el('div', 'cf-pistas'), panelCuerpo = el('div', 'cf-panel'), panelFuerza = el('div', 'cf-panel as-vars'), fScroll = el('div', 'cf-scroll');
      [panelCuerpo, panelFuerza].forEach((panel, i) => {
        const clave = ['cuerpo', 'fuerza'][i];
        panel.id = 'cf-parte-' + clave;
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', 'cf-tab-' + clave);
      });
      panelCuerpo.appendChild(progreso.zona);
      panelFuerza.appendChild(fScroll);
      pistas.append(panelCuerpo, panelFuerza);
      // La cabecera va primero: así se lee y se recorre antes que el contenido.
      v.append(fondo, cab, pistas);
      sel = { v, fondo, cielo, cab, titulos, selector, pulgar, botones, paneles: [panelCuerpo, panelFuerza], scrolls: [pgScroll, fScroll], fScroll, c: 0, C: 1, carrusel: null };
      sel.tira = crearTira({
        inicio: inicial,
        ancho: () => v.clientWidth || tel.clientWidth || 1,
        vecina: (i, d) => (i + d >= 0 && i + d <= 1 ? i + d : null),
        pintar: pintarSelector,
        alLlegar: (i) => llegarSegmento(i, true),
      });
      pintarCielo();
      armarFuerza(false);
      fScroll.addEventListener('scroll', () => { pintarFondo(); alDesplazar(1); }, { passive: true });
      p.el.replaceChildren(v);
      p.abrir();
      progreso.pintar();
      medirCab();
      pintarSelector(inicial);
      llegarSegmento(inicial);
      sel.scrolls[inicial].scrollTop = volver ? volver.scroll : 0;
      ponerCab(sel.scrolls[inicial].scrollTop);
    }
    function pintarCielo() {
      sel.cielo.className = `as-cielo ${{ polvo: 'polvo', galaxia: 'sin-cuerpo', sol: 'brilla', agujeroNegro: 'negro' }[M.rango().cuerpo] || ''}`;
      sel.cielo.innerHTML = `<i>${M.cuerpoDelRango()}</i>`;
    }
    /** El fondo entra con el dedo y el cuerpo, que está lejos, se corre apenas. */
    function pintarFondo() {
      if (!sel || !sel.tira) return;
      const k = entre01(sel.tira.k), q = quieto();
      sel.fondo.style.opacity = k.toFixed(3);
      const diapo = sel.carrusel ? Math.max(0, sel.carrusel.k) : 0;
      sel.cielo.style.setProperty('--cf-x', q ? '0px' : `${((1 - k) * CUERPO_CF.entra - diapo * CUERPO_CF.diapositiva).toFixed(1)}px`);
      const base = sel.cielo.classList.contains('polvo') ? 0 : CUERPO_CF.arriba;
      sel.cielo.style.setProperty('--baja', `${(-base - (q ? 0 : Math.min(CUERPO_CF.tope, sel.fScroll.scrollTop * CUERPO_CF.scroll))).toFixed(1)}px`);
    }
    // La cabecera mide distinto según el idioma y el teléfono: el alto va a las dos partes y el título se va al bajar.
    function medirCab() {
      const arriba = parseFloat(getComputedStyle(sel.cab).paddingTop) || 0;
      sel.C = Math.max(1, sel.selector.offsetTop - arriba);
      sel.v.style.setProperty('--cf-cab', `${sel.cab.offsetHeight + 4}px`);
    }
    function ponerCab(y) {
      const c = Math.max(0, Math.min(sel.C, y));
      sel.c = c;
      sel.cab.style.transform = c ? `translateY(${(-c).toFixed(1)}px)` : '';
      sel.titulos.style.opacity = Math.max(0, 1 - c / (sel.C * 0.7)).toFixed(3);
      sel.cab.style.setProperty('--cf-k', (c / sel.C).toFixed(3));
    }
    function alDesplazar(i) {
      if (!sel || !p.abierta || sel.tira.moviendo || (gesto && gesto.decidido && gesto.tira === sel.tira)) return;
      if (Math.round(sel.tira.k) === i) ponerCab(sel.scrolls[i].scrollTop);
    }
    // La otra parte queda a la misma altura de la cabecera: así el selector no salta al cambiar.
    function sincronizarCab(i) {
      const sc = sel.scrolls[i];
      if (sel.c < sel.C - 0.5) sc.scrollTop = sel.c;
      else if (sc.scrollTop < sel.C) sc.scrollTop = sel.C;
    }
    function pintarSelector(k) {
      const w = sel.v.clientWidth || tel.clientWidth || 1;
      sel.paneles.forEach((panel, i) => {
        panel.style.translate = `${((i - k) * w).toFixed(1)}px 0`;
        panel.style.visibility = Math.abs(i - k) >= 1 ? 'hidden' : '';
      });
      sel.pulgar.style.transform = `translateX(${(k * 100).toFixed(2)}%)`;
      sel.botones.forEach((b, i) => { b.style.color = `rgba(239, 230, 207, ${(0.62 + 0.38 * entre01(1 - Math.abs(k - i))).toFixed(3)})`; });
      pintarFondo();
    }
    function llegarSegmento(i, alMoverse) {
      s.seg = i;
      sel.botones.forEach((b, j) => { b.setAttribute('aria-selected', String(j === i)); b.tabIndex = j === i ? 0 : -1; });
      sel.paneles.forEach((panel, j) => { panel.inert = j !== i; });
      const antes = { c: sel.c, titulos: sel.titulos.style.opacity || '1' };
      ponerCab(sel.scrolls[i].scrollTop);
      // La parte a la que se llegó no da para bajar tanto (las diapositivas entran enteras): el título vuelve deslizándose.
      if (alMoverse && Math.abs(sel.c - antes.c) > 1 && !quieto()) {
        const o = { duration: VIAJE_CF, easing: CURVA_CF };
        sel.cab.animate([{ transform: `translateY(${-antes.c}px)` }, { transform: `translateY(${-sel.c}px)` }], o);
        sel.cab.animate([{ opacity: antes.c / sel.C }, { opacity: sel.c / sel.C }], Object.assign({ pseudoElement: '::before' }, o));
        sel.titulos.animate([{ opacity: antes.titulos }, { opacity: sel.titulos.style.opacity }], o);
      }
    }
    function irASegmento(i) {
      if (!sel || sel.tira.destino === i) return;
      g.haptico('suave');
      sincronizarCab(i);
      sel.tira.ir(i);
    }

    // ------------------------------------------------------------ el dedo
    // La galería mira el dedo en captura sobre .tel para deslizar entre sus secciones: acá se mira antes, en window, y
    // lo que empieza en esta propuesta no le llega. Los click siguen llegando como siempre.
    let gesto = null;
    let finDeArrastre = -1e9;
    const enMia = (n) => p.abierta && p.el.contains(n);
    /** En las diapositivas se pasa de una a otra; en la primera, hacia la derecha se vuelve a Cuerpo. */
    function tiraPara(dx) {
      const c = sel.carrusel;
      return c && !sel.tira.moviendo && Math.round(sel.tira.k) === 1 && (dx < 0 || Math.round(c.k) > 0) ? c : sel.tira;
    }
    window.addEventListener('pointerdown', (ev) => {
      if (gesto && gesto.decidido) {
        // Con un dedo arrastrando, otro no cuenta: si no, la pantalla quedaría a mitad de camino.
        if (ev.pointerId !== gesto.id) { if (enMia(ev.target)) ev.stopPropagation(); return; }
        gesto.tira.ir(gesto.desde);
      }
      gesto = null;
      if (!enMia(ev.target)) return;
      ev.stopPropagation();
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      if (sel) gesto = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, decidido: false, t0: 0, tira: null, desde: 0 };
    }, true);
    window.addEventListener('pointermove', (ev) => {
      const x = gesto;
      if (!x || ev.pointerId !== x.id) return;
      const dx = ev.clientX - x.x0, dy = ev.clientY - x.y0;
      if (!x.decidido) {
        if (Math.abs(dy) >= DECIDE_CF && Math.abs(dy) > Math.abs(dx)) { gesto = null; return; }
        if (Math.abs(dx) < DECIDE_CF || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        x.tira = tiraPara(dx);
        x.decidido = true;
        x.t0 = performance.now();
        x.tira.parar();
        x.desde = Math.round(x.tira.k);
        if (x.tira === sel.tira) sincronizarCab(1 - x.desde);
        try { p.el.setPointerCapture(ev.pointerId); } catch (_) { /* sin captura igual anda */ }
      }
      ev.stopPropagation();
      ev.preventDefault();
      x.tira.arrastrar(x.desde, dx);
    }, true);
    const soltar = (ev) => {
      const x = gesto;
      if (!x || ev.pointerId !== x.id) return;
      gesto = null;
      if (!x.decidido) return;
      ev.stopPropagation();
      finDeArrastre = performance.now();
      if (ev.type === 'pointercancel') { x.tira.ir(x.desde); return; }
      const dx = ev.clientX - x.x0;
      x.tira.soltar(x.desde, dx, dx / Math.max(1, performance.now() - x.t0));
    };
    window.addEventListener('pointerup', soltar, true);
    window.addEventListener('pointercancel', soltar, true);
    window.addEventListener('click', (ev) => {
      // El click que llega después de arrastrar no es un toque.
      if (performance.now() - finDeArrastre < 400 && enMia(ev.target)) { ev.stopImmediatePropagation(); ev.preventDefault(); }
      // Tocar la barra de verdad cierra la propuesta y va a esa sección: al cerrar, no se vuelve a la de antes.
      if (ev.target.closest && ev.target.closest('.pestanas')) s.porLaBarra = performance.now();
    }, true);
    new ResizeObserver(() => {
      if (!sel || !p.abierta) return;
      if (sel.bajo !== bajo()) { orden = -1; armarFuerza(false); }
      medirCab();
      pintarSelector(sel.tira.k);
      ponerCab(sel.scrolls[Math.round(sel.tira.k)].scrollTop);
    }).observe(tel);

    // ------------------------------------------------------------ abrir, cambiar de idioma y volver a como estaba
    let idiomaPropio = false;
    const ponerIdioma = (i) => { if (g.idioma === i) return; idiomaPropio = true; window.__idioma(i); idiomaPropio = false; };
    document.querySelectorAll('#s-idioma').forEach((n) => n.addEventListener('click', () => {
      if (idiomaPropio) return;
      // En el idioma nuevo, donde estaba: la parte, la altura y la diapositiva.
      setTimeout(() => {
        if (!p.abierta || !sel) return;
        s.idiomaEn = null;
        gesto = null;
        orden = -1;
        sel.tira.parar();
        if (sel.carrusel) { sel.carrusel.parar(); s.diapositiva = sel.carrusel.destino; }
        montar(sel.tira.destino, { scroll: sel.scrolls[sel.tira.destino].scrollTop });
      }, 0);
    }));
    const ponerRango = ([n, planeta]) => { const r = ascent.rango; if (r.rango !== n || r.planeta !== planeta) ascent.ponerRango(n, planeta); };

    return {
      abrir(vista) {
        if (!s.antes) s.antes = { pestana: g.pestana, vinculada: ascent.vinculada, idioma: g.idioma, rango: [ascent.rango.rango, ascent.rango.planeta] };
        clearInterval(s.mirar);
        // Lo que quedaba a mitad de vincular no vincula después.
        ascent.cerrarVincular();
        gesto = null;
        if (s.idiomaEn && vista !== 'en') { ponerIdioma(s.idiomaEn); s.idiomaEn = null; }
        if (vista === 'en' && g.idioma !== 'en') { s.idiomaEn = g.idioma; ponerIdioma('en'); }
        const v = Object.assign({ escena: 'bajando', momento: 'antes', seg: 1, rango: [1, null] }, VISTAS_CF[vista]);
        Object.assign(s, { vista, escena: v.escena, momento: v.momento, seVinculo: false, diapositiva: 0, rango: v.rango });
        if (ascent.vinculada !== conAscent()) g.vincular(conAscent());
        ponerRango(v.rango);
        tel.classList.add('cf-tapa');
        if (ascent.ocupada) ascent.cerrar();
        if (g.pestana !== 2) g.irA(2);
        if (sel) { sel.tira.parar(); if (sel.carrusel) sel.carrusel.parar(); }
        orden = 0;
        estrenarProgreso();
        montar(v.seg);
        s.mirar = setInterval(mirar, 300);
      },
      cerrar() {
        clearInterval(s.mirar);
        ascent.cerrarVincular();
        gesto = null;
        p.cerrar();
        tel.classList.remove('cf-tapa');
        // Las secciones de verdad vuelven de a poco, mientras esta se va.
        if (!quieto()) tel.querySelectorAll(':scope > .pagina-app').forEach((n) => n.animate({ opacity: [0, 1] }, { duration: 300, easing: 'ease' }));
        const porLaBarra = performance.now() - s.porLaBarra <= 300;
        const a = s.antes;
        Object.assign(s, { vista: null, antes: null, idiomaEn: null });
        if (!a) return;
        ponerIdioma(a.idioma);
        if (ascent.vinculada !== a.vinculada) g.vincular(a.vinculada);
        ponerRango(a.rango);
        if (!porLaBarra && g.pestana !== a.pestana) g.irA(a.pestana, true);
      },
    };
  },
});
