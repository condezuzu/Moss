// Progreso y el vínculo con Ascent, juntos (30/11/2026, para aprobar). Es la primera parte del vínculo rehecho
// (spec/estudio/lista-del-vinculo.md): solo lo que el dueño eligió de la lista para Moss, en tres lugares.
// - «El logo»: su idea. El logo de Ascent en Progreso; al tocarlo, su lugar crece desde ahí, se lee hacia abajo y «Progreso»,
//   arriba, siempre se ve para volver (la pantalla se achica hasta el logo).
// - «Todo junto»: no hay otro lugar; el peso y la fuerza son tarjetas de Progreso.
// - «Tres líneas»: «Tus últimas semanas» arriba de Progreso, y cada línea crece hasta su página.
// Lo del entrenamiento (busca 9, por qué baja, cuánto subes, estancado, metas, volver de una pausa) va en Ascent: acá hay
// una sola fila que la abre. Lo de abajo de Progreso es una copia quieta de la sección de verdad.
// Los textos recomiendan, no mandan. El peso y la cintura son los de la galería; la fuerza y el sueño son de ejemplo.
// El peso y la fuerza van en dos gráficos, uno arriba del otro: en uno solo, con dos escalas, parecerían compararse.

const T_PV = {
  es: {
    logo: 'Abrir lo de Ascent', volver: 'Progreso', lugar: 'Con Ascent',
    hoy: 'Hoy', semanas: 'Tus últimas semanas', pesoFuerza: 'Peso y fuerza', cintura: 'Cintura', peso: 'Peso', fuerza: 'Fuerza', sueno: 'Sueño',
    consejo: 'Consejo para ti', general: 'Consejo general', generales: 'Consejos generales', enAscent: 'Tu entrenamiento, en Ascent', desde: 'hace 7 semanas', hasta: 'hoy',
    antes: ['Entrenas piernas a las 18:40', 'Te recomiendo comer algo entre las 16:40 y las 17:40. Por ejemplo, avena con fruta.'],
    despues: ['Ya entrenaste piernas', 'Te recomiendo una cena con proteína y dormirte cerca de las 23:00: puede ayudarte a tener más energía mañana.'],
    suenoCorto: '20 min más por noche', suenoFrase: ['Duermes 20 min más por noche', 'Pasaste de 6 h 45 a 7 h 05.'],
    consejoTexto: 'Puedes guardar tu cena más repetida: la próxima vez la anotas con un toque.',
    escenas: {
      bajando: { pesoFuerza: ['Bajaste 2,1 kg y tu fuerza se mantiene', 'Buen camino.'], cintura: ['Tienes 3 cm menos de cintura', 'Probablemente, menos grasa.'], peso: ['Bajaste 2,1 kg', '75,0 kg', 'Vas al ritmo de tu plan.'], fuerza: 'Se mantiene', medida: '85,5 cm' },
      subiendo: { pesoFuerza: ['Subiste 2 kg y tu fuerza también subió', 'Buen camino.'], cintura: ['Tu cintura casi no cambió', 'Va bien con tu objetivo de subir.'], peso: ['Subiste 2 kg', '77,0 kg', 'Vas al ritmo de tu plan.'], fuerza: 'Sube', medida: '86 cm' },
      subeSinFuerza: { pesoFuerza: ['Subiste 2 kg y tu fuerza se mantiene', 'Puedes probar subir un poco más lento.'], cintura: ['Tienes 2 cm más de cintura', 'Puede ser parte de subir de peso.'], peso: ['Subiste 2 kg', '77,0 kg', 'Puedes probar subir un poco más lento.'], fuerza: 'Se mantiene', medida: '88 cm' },
      igual: { pesoFuerza: ['Tu peso y tu fuerza se mantienen', 'Vas parejo.'], cintura: ['Mismo peso y 3 cm menos de cintura', 'Probablemente, menos grasa.'], peso: ['Tu peso se mantiene', '75,0 kg', 'Vas parejo.'], fuerza: 'Se mantiene', medida: '85,5 cm' },
    },
    sinDatos: {
      hoy: 'Si hoy entrenas, comer algo una o dos horas antes puede ayudarte.',
      peso: 'Te recomiendo pesarte al despertar, después de ir al baño.', fuerza: 'En Ascent, puedes anotar las repeticiones de cada serie.', sueno: 'Si te desvelas, puede ayudarte no mirar la hora.',
    },
  },
  en: {
    logo: 'Open Ascent section', volver: 'Progress', lugar: 'With Ascent',
    hoy: 'Today', semanas: 'Your last few weeks', pesoFuerza: 'Weight and strength', cintura: 'Waist', peso: 'Weight', fuerza: 'Strength', sueno: 'Sleep',
    consejo: 'A tip for you', general: 'General tip', generales: 'General tips', enAscent: 'Your training, in Ascent', desde: '7 weeks ago', hasta: 'today',
    antes: ['You train legs at 18:40', 'I’d suggest eating something between 16:40 and 17:40. For example, oatmeal with fruit.'],
    despues: ['You’ve trained legs today', 'I’d suggest a dinner with protein and falling asleep around 23:00: it may help you have more energy tomorrow.'],
    suenoCorto: '20 min more a night', suenoFrase: ['You sleep 20 min more per night', 'You went from 6 h 45 to 7 h 05.'],
    consejoTexto: 'You can save the dinner you repeat most: next time, log it with one tap.',
    escenas: {
      bajando: { pesoFuerza: ['You lost 2.1 kg and kept your strength', 'You’re on a good path.'], cintura: ['Your waist is 3 cm smaller', 'Probably less fat.'], peso: ['You lost 2.1 kg', '75.0 kg', 'You’re on pace with your plan.'], fuerza: 'Holding steady', medida: '85.5 cm' },
      subiendo: { pesoFuerza: ['You gained 2 kg and your strength went up too', 'You’re on a good path.'], cintura: ['Your waist barely changed', 'That fits your goal of gaining weight.'], peso: ['You gained 2 kg', '77.0 kg', 'You’re on pace with your plan.'], fuerza: 'Going up', medida: '86 cm' },
      subeSinFuerza: { pesoFuerza: ['You gained 2 kg and your strength held steady', 'You could try gaining a bit more slowly.'], cintura: ['Your waist is 2 cm bigger', 'That can be part of gaining weight.'], peso: ['You gained 2 kg', '77.0 kg', 'You could try gaining a bit more slowly.'], fuerza: 'Holding steady', medida: '88 cm' },
      igual: { pesoFuerza: ['Your weight and strength are holding steady', 'Nice and steady.'], cintura: ['Same weight, 3 cm off your waist', 'Probably less fat.'], peso: ['Your weight is holding steady', '75.0 kg', 'Nice and steady.'], fuerza: 'Holding steady', medida: '85.5 cm' },
    },
    sinDatos: {
      hoy: 'If you train today, eating something an hour or two before can help.',
      peso: 'I’d suggest weighing yourself when you wake up, after using the bathroom.', fuerza: 'In Ascent, you can log the reps for each set.', sueno: 'If you can’t sleep, not checking the time may help.',
    },
  },
};

const PARES_PV = [100, 101.2, 99.4, 100.6, 99.8, 100.9, 99.9, 100.3];
const SUBE_PV = [100, 100.4, 101.6, 101.3, 102.7, 103.2, 103.9, 104.8];
const PESO_BAJA_PV = [77.1, 77, 76.8, 76.6, 76.2, 75.8, 75.4, 75];
const PESO_SUBE_PV = [75, 75.2, 75.6, 75.9, 76.1, 76.5, 76.7, 77];
const DATOS_PV = {
  bajando: { peso: PESO_BAJA_PV, fuerza: PARES_PV, cintura: [88.5, 87, 85.5] },
  subiendo: { peso: PESO_SUBE_PV, fuerza: SUBE_PV, cintura: [85.5, 85.8, 86] },
  subeSinFuerza: { peso: PESO_SUBE_PV, fuerza: PARES_PV, cintura: [86, 87.1, 88] },
  igual: { peso: [75, 75.2, 74.9, 75.1, 75, 75.2, 74.9, 75], fuerza: PARES_PV, cintura: [88.5, 87, 85.5] },
};
const SUENO_PV = [405, 408, 402, 411, 415, 418, 421, 425];

const CSS_PV = `
/* Los tres colores se distinguen también con daltonismo, sobre este fondo; además, cada línea lleva su nombre. */
.tel .pr-pantalla.pv { --pv-peso: #b48d38; --pv-sueno: #4f78e6; --pv-fuerza: #d4577f; --pv-2: rgba(239, 230, 207, 0.76); --pv-3: rgba(239, 230, 207, 0.62); background: radial-gradient(70% 28% at 50% -4%, rgba(70, 92, 170, 0.14), rgba(70, 92, 170, 0) 74%), linear-gradient(180deg, #050914 0%, #050815 46%, #03050d 100%); }
.pv button { -webkit-tap-highlight-color: transparent; }
.pv :focus-visible { outline: 2px solid var(--pv-2); outline-offset: 2px; }
.pv [tabindex='-1']:focus { outline: none; }
.pv-scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding: calc(var(--arriba) + 2px) 18px calc(var(--pestanas) + 40px); }
.pv-scroll::-webkit-scrollbar { display: none; }
/* La copia de Progreso, con el trazo de los íconos de las secciones (.pagina-app svg). */
.pv-copia svg:not(.luna) { stroke: currentColor; fill: none; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
.pv-taller { position: absolute; inset: 0; visibility: hidden; pointer-events: none; }

/* El logo, a la altura del título. */
.pv-logo { appearance: none; cursor: pointer; position: absolute; right: -4px; top: 2px; width: 52px; height: 52px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: none; transition: transform 0.18s ease; }
.pv-logo:active { transform: scale(0.93); }
.pv-logo svg { width: 38px; height: 38px; }
.pv-logo.llama::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; border: 1px solid rgba(239, 230, 207, 0.5); opacity: 0; animation: pv-llama 1.3s ease-out 0.9s 1; pointer-events: none; }

/* El lugar de Ascent y las páginas: crecen desde lo que se tocó. «Progreso» queda siempre arriba. */
.pv-lugar { position: absolute; inset: 0; z-index: 3; overflow: hidden; background: linear-gradient(180deg, #070b1c 0%, #060a18 50%, #04060f 100%); }
.pv-lugar[hidden] { display: none; }
.pv-lugar .pv-scroll { padding-top: calc(var(--arriba) + 62px); }
.pv-barra { position: absolute; z-index: 2; left: 0; right: 0; top: 0; display: flex; align-items: center; justify-content: space-between; height: calc(var(--arriba) + 62px); padding: var(--arriba) 14px 14px 8px; background: linear-gradient(180deg, #070b1c calc(100% - 14px), rgba(7, 11, 28, 0)); pointer-events: none; }
.pv-barra > button { pointer-events: auto; }
.pv-volver { appearance: none; cursor: pointer; display: inline-flex; align-items: center; gap: 2px; min-height: 44px; padding: 0 12px 0 4px; border: 0; border-radius: 14px; background: none; color: var(--oro-claro); font: 400 16px/1 var(--texto); }
.pv-volver:active { opacity: 0.6; }
.pv-volver svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.pv-barra > span { display: grid; place-items: center; width: 34px; height: 34px; }
.pv-barra > span svg { width: 28px; height: 28px; }
.pv-titulo { margin: 0 0 4px; font: 500 28px/1.1 var(--numeros); letter-spacing: -0.01em; color: var(--tinta); }

.pv .pg-carta.pv-carta { gap: 8px; padding: 16px; }
.pv-rotulo { display: flex; align-items: center; justify-content: space-between; gap: 10px; font: 400 13px/1.2 var(--texto); color: var(--pv-3); }
.pv-frase { margin: 0; font: 500 20px/1.25 var(--texto); color: var(--tinta); text-wrap: balance; }
.pv-cierre { margin: 0; font: 400 15px/1.45 var(--texto); color: var(--pv-2); text-wrap: pretty; }
.pv-consejo { border-style: dashed !important; background: rgba(8, 12, 26, 0.4) !important; }
.pv-consejo .pv-cierre { color: var(--tinta); }

/* Dos carriles con el mismo tiempo, cada uno con su nombre y su valor de hoy. */
.pv-carriles { display: grid; gap: 10px; margin-top: 6px; }
.pv-carril { display: grid; gap: 4px; }
.pv-carril-cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; font: 400 14px/1.2 var(--texto); color: var(--pv-2); }
.pv-carril-cab span { display: inline-flex; align-items: center; gap: 7px; }
.pv-carril-cab i { width: 14px; height: 3px; border-radius: 2px; background: var(--c); }
.pv-carril-cab b { font: 400 15px/1.2 var(--numeros); color: #fbf2d9; font-variant-numeric: tabular-nums; }
.pv-linea { display: block; width: 100%; overflow: visible; }
.pv-linea .base { stroke: rgba(239, 230, 207, 0.12); stroke-width: 1; vector-effect: non-scaling-stroke; }
.pv-linea path { fill: none; stroke: var(--c); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.pv-linea circle { fill: var(--c); stroke: #080c1a; stroke-width: 2; }
.pv-linea.animar path { stroke-dasharray: 1; animation: pv-traza 0.9s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
.pv-linea.animar circle { animation: pv-ap 0.3s ease 0.75s backwards; }
.pv-eje { display: flex; justify-content: space-between; font: 400 13px/1 var(--texto); color: var(--pv-3); }

/* Las tres líneas. */
.pv-tres { display: grid; margin: 2px -8px -6px; }
.pv-fila { appearance: none; display: grid; grid-template-columns: minmax(0, 1fr) 96px; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 8px; border: 0; border-radius: 14px; background: none; color: inherit; font: inherit; text-align: left; }
.pv-fila + .pv-fila { border-top: 1px solid rgba(239, 230, 207, 0.08); border-top-left-radius: 0; border-top-right-radius: 0; }
.pv-fila.sola { grid-template-columns: minmax(0, 1fr); }
button.pv-fila { grid-template-columns: minmax(0, 1fr) 96px 16px; cursor: pointer; transition: background-color 0.2s ease; }
button.pv-fila:active { background: rgba(239, 230, 207, 0.06); }
.pv-fila small { display: flex; align-items: center; gap: 7px; font: 400 13px/1.2 var(--texto); color: var(--pv-3); }
.pv-fila small i { width: 10px; height: 3px; border-radius: 2px; background: var(--c); }
.pv-fila b { display: block; margin-top: 4px; font: 400 17px/1.25 var(--texto); color: var(--tinta); }
.pv-fila > svg:last-child:not(.pv-linea), .pv-ascent > svg:last-child { width: 16px; height: 16px; fill: none; stroke: var(--pv-3); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }

.pv-ascent { appearance: none; cursor: pointer; display: grid; grid-template-columns: 30px minmax(0, 1fr) 16px; align-items: center; gap: 12px; width: 100%; min-height: 56px; margin-top: 12px; padding: 10px 16px; border: 1px solid rgba(239, 230, 207, 0.09); border-radius: 20px; background: rgba(8, 12, 26, 0.72); color: var(--tinta); font: 400 16px/1.25 var(--texto); text-align: left; }
.pv-ascent:active { opacity: 0.7; }
.pv-ascent > span:first-child svg { display: block; width: 28px; height: 28px; }
.pv .entra { animation: pv-sube 0.45s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; animation-delay: calc(var(--i, 0) * 60ms + var(--espera, 0ms)); }

@keyframes pv-ap { from { opacity: 0; } }
@keyframes pv-sube { from { opacity: 0; transform: translateY(8px); } }
@keyframes pv-traza { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes pv-llama { 0% { opacity: 0.9; transform: scale(0.8); } 100% { opacity: 0; transform: scale(1.35); } }
@media (prefers-reduced-motion: reduce) {
  .pv .entra, .pv-linea.animar path, .pv-linea.animar circle, .pv-logo.llama::after { animation: none; }
  .pv-logo, button.pv-fila { transition: none; }
}
`;

Galeria.propuesta({
  id: 'progresoYVinculo',
  titulo: 'Progreso y el vínculo, juntos',
  texto: 'Tres ideas, solo con lo que elegiste para Moss. <b>El logo</b> es la tuya: lo tocás en Progreso, entrás a su lugar y arriba siempre tenés cómo volver. <b>Todo junto</b> no tiene otro lugar: el peso y la fuerza son tarjetas de Progreso. <b>Tres líneas</b> es un resumen arriba, y cada línea se abre al tocarla. Lo del entrenamiento va en Ascent.',
  vistas: [['logo', 'El logo en Progreso'], ['lugar', 'Adentro, al tocarlo'], ['junto', 'Todo junto'], ['lineas', 'Tres líneas que se abren']],
  mas: [['entrenado', 'Después de entrenar'], ['subiendo', 'Subiste y tu fuerza también'], ['subeSinFuerza', 'Subiste y tu fuerza se mantiene'], ['igual', 'Mismo peso, menos cintura'], ['sinDatos', 'Sin datos: los consejos'], ['en', 'En inglés']],
  principal: 0,
  crear(g) {
    g.estilo('pv-css', CSS_PV);
    const M = window.AscentDeMentira;
    const p = g.pantalla('pv', { conBarra: true });
    const u = Util.crear(g.opciones);
    const { tx, el, boton } = u;
    const quieto = () => g.movimientoReducido || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = () => T_PV[g.idioma] || T_PV.es;
    const marca = M.marcaChica.replace(/class="(as-marca(?:-chica)?)"/, 'class="$1 unida"');
    const estado = { elegida: 'logo', idea: 'logo', escena: 'bajando', momento: 'antes', abierto: null, idioma: null, idiomaAntes: null, pestanaAntes: null };
    let base = null, viaje = null, origen = null, orden = 0;
    const lugar = el('section', 'pv-lugar');
    lugar.hidden = true;
    const sinDatos = () => estado.escena === 'sinDatos';
    const escena = () => t().escenas[sinDatos() ? 'bajando' : estado.escena];
    const datos = () => DATOS_PV[sinDatos() ? 'bajando' : estado.escena];

    // ------------------------------------------------------------ Progreso de verdad, en una copia quieta
    function bloquesDeProgreso(clases) {
      // Con otro estado, sin lo que lo contradice (el plan de bajar, su peso y su grasa): lo demás queda.
      if (estado.escena !== 'bajando') clases = clases.filter((c) => c === '.pg-mas' || (c === '.pg-control' && !sinDatos()));
      const taller = el('div', 'pv-taller');
      const copia = SeccionProgreso.crear(el('div'), Object.assign({}, g.opciones, {
        comida: g.secciones.comida, persona: g.persona, metaDeMoss: () => g.secciones.comida.meta,
        ponerEstrategia() {}, ponerMeta() {}, registrarPeso() {}, medir() {}, sinDeficit: () => false, asomoDeAscent: () => null,
      }));
      taller.appendChild(copia.zona);
      p.el.appendChild(taller);
      copia.pintar();
      const nodos = clases.map((c) => copia.zona.querySelector(c)).filter(Boolean).map((n) => { const x = n.cloneNode(true); x.inert = true; x.removeAttribute('style'); x.classList.add('pv-copia');
        // Lo ya hecho del plan toma su ancho en el cuadro que sigue.
        const hecho = n.querySelector('.pg-pista-hecho');
        if (hecho) requestAnimationFrame(() => { x.querySelector('.pg-pista-hecho').style.width = hecho.style.width; });
        return x;
      });
      taller.remove();
      return nodos;
    }

    // ------------------------------------------------------------ las piezas
    const entra = (n) => { if (!quieto() && orden >= 0) { n.classList.add('entra'); n.style.setProperty('--i', String(orden++)); } return n; };
    function carta(rotulo, clase) {
      const c = el('article', 'pg-carta pv-carta ' + (clase || ''));
      if (rotulo) c.appendChild(el('div', 'pv-rotulo', rotulo));
      return entra(c);
    }
    function consejo(texto, general) {
      const c = carta(general ? t().general : t().consejo, 'pv-consejo');
      c.appendChild(el('p', 'pv-cierre', texto));
      return c;
    }
    /** Una línea en el tiempo, en su propia escala: la forma de una serie, sin compararla con otra. */
    function linea(serie, color, alto, minimo, ancho = 300) {
      const min = Math.min(...serie), max = Math.max(...serie);
      // Un mínimo de escala: si no, un cambio chico parecería una montaña.
      const medio = (min + max) / 2, rango = Math.max(max - min, minimo);
      const x = (i) => 5 + (i / (serie.length - 1)) * (ancho - 10), y = (v) => 6 + (1 - (v - (medio - rango / 2)) / rango) * (alto - 12);
      const caja = el('div');
      caja.innerHTML = `<svg class="pv-linea${quieto() || orden < 0 ? '' : ' animar'}" viewBox="0 0 ${ancho} ${alto}" style="--c: ${color}" aria-hidden="true"><line class="base" x1="0" x2="${ancho}" y1="${alto - 1}" y2="${alto - 1}"/><path pathLength="1" d="${serie.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(serie.length - 1).toFixed(1)}" cy="${y(serie[serie.length - 1]).toFixed(1)}" r="5"/></svg>`;
      return caja.firstElementChild;
    }
    function carril(nombre, valor, serie, color, alto, minimo) {
      const c = el('div', 'pv-carril'), cab = el('div', 'pv-carril-cab'), n = el('span');
      c.style.setProperty('--c', color);
      n.append(el('i'), nombre);
      cab.append(n, el('b', null, valor));
      c.append(cab, linea(serie, color, alto, minimo));
      return c;
    }
    const eje = (desde, hasta) => { const e = el('div', 'pv-eje'); e.append(el('span', null, desde), el('span', null, hasta)); return e; };
    const deLasMedidas = () => [Datos.MEDIDAS[0], Datos.MEDIDAS[Datos.MEDIDAS.length - 1]].map((m) => u.fechaCorta(m.fecha));
    function cartaCon(rotulo, [frase, cierre], carriles, fechas = [t().desde, t().hasta]) {
      const c = carta(rotulo), dentro = el('div', 'pv-carriles');
      dentro.append(...carriles, eje(...fechas));
      c.append(el('h3', 'pv-frase', frase), el('p', 'pv-cierre', cierre), dentro);
      return c;
    }
    const carrilPeso = (alto) => carril(t().peso, escena().peso[1], datos().peso, 'var(--pv-peso)', alto, 2);
    const carrilFuerza = (alto) => carril(t().fuerza, escena().fuerza, datos().fuerza, 'var(--pv-fuerza)', alto, 8);
    const carrilSueno = (alto) => carril(t().sueno, '7 h 05', SUENO_PV, 'var(--pv-sueno)', alto, 40);
    const cartaPeso = () => cartaCon(null, [escena().peso[0], escena().peso[2]], [carrilPeso(72)]);
    const cartaFuerza = () => cartaCon(t().pesoFuerza, escena().pesoFuerza, [carrilFuerza(64), carrilPeso(64)]);
    const cartaCintura = () => (sinDatos() ? null : cartaCon(t().cintura, escena().cintura, [carril(t().cintura, escena().medida, datos().cintura, 'var(--pv-peso)', 56, 4)], deLasMedidas()));
    const cartaSueno = () => cartaCon(null, t().suenoFrase, [carrilSueno(72)]);
    const cartaSemanas = () => (sinDatos() ? cartaTres() : cartaCon(t().semanas, escena().pesoFuerza, [carrilPeso(44), carrilFuerza(44), carrilSueno(44)]));
    function cartaHoy() {
      if (sinDatos()) return consejo(t().sinDatos.hoy, true);
      const c = carta(t().hoy), [frase, cierre] = t()[estado.momento];
      c.append(el('h3', 'pv-frase', frase), el('p', 'pv-cierre', cierre));
      return c;
    }
    /** «Tus últimas semanas», en tres líneas. Con `alTocar`, cada una se abre. Sin datos, en cada lugar va su consejo. */
    function cartaTres(alTocar) {
      const c = carta(t().semanas), tres = el('div', 'pv-tres');
      if (sinDatos()) { c.classList.add('pv-consejo'); c.querySelector('.pv-rotulo').appendChild(el('span', null, t().generales)); }
      [
        ['peso', escena().peso[0], datos().peso, 2],
        ['fuerza', escena().fuerza, datos().fuerza, 8],
        ['sueno', t().suenoCorto, SUENO_PV, 40],
      ].forEach(([clave, frase, serie, minimo]) => {
        const f = alTocar && !sinDatos() ? boton('pv-fila', '', () => alTocar(clave, f)) : el('div', 'pv-fila' + (sinDatos() ? ' sola' : ''));
        const textos = el('span'), n = el('small');
        f.style.setProperty('--c', `var(--pv-${clave})`);
        n.append(el('i'), t()[clave]);
        textos.append(n, el('b', null, sinDatos() ? t().sinDatos[clave] : frase));
        f.append(textos);
        if (!sinDatos()) {
          f.append(linea(serie, `var(--pv-${clave})`, 40, minimo, 96));
          if (alTocar) f.insertAdjacentHTML('beforeend', Util.icono('adelante'));
        }
        tres.appendChild(f);
      });
      c.appendChild(tres);
      return c;
    }
    const cartaConsejo = () => (sinDatos() ? null : consejo(t().consejoTexto));
    const filaAscent = () => entra(boton('pv-ascent', `<span>${marca}</span><span>${t().enAscent}</span>${Util.icono('adelante')}`, () => g.haptico('suave')));
    const juntar = (...nodos) => nodos.filter(Boolean);
    /** Con el mismo peso, lo que cambió es la cintura: va primero. */
    const cuerpo = () => (estado.escena === 'igual' ? [cartaCintura(), cartaSemanas()] : [cartaSemanas(), cartaCintura()]);

    // ------------------------------------------------------------ el lugar de Ascent y las páginas de cada línea
    const PAGINAS = {
      ascent: () => juntar(cartaHoy(), ...cuerpo(), cartaConsejo(), filaAscent()),
      peso: () => juntar(cartaPeso(), cartaCintura()),
      fuerza: () => juntar(cartaFuerza(), filaAscent()),
      sueno: () => juntar(cartaSueno()),
    };
    function pintarLugar(clave, animar) {
      orden = animar ? 0 : -1;
      const barra = el('div', 'pv-barra'), scroll = el('div', 'pv-scroll');
      barra.appendChild(boton('pv-volver', `${Util.icono('atras')}<span>${t().volver}</span>`, () => cerrarLugar()));
      if (clave === 'ascent') { const m = el('span'); m.innerHTML = marca; barra.appendChild(m); }
      // Las tarjetas entran cuando la pantalla ya creció.
      scroll.style.setProperty('--espera', '160ms');
      scroll.append(el('h2', 'pv-titulo', clave === 'ascent' ? t().lugar : t()[clave]), ...PAGINAS[clave]());
      lugar.setAttribute('aria-label', clave === 'ascent' ? t().lugar : t()[clave]);
      lugar.setAttribute('role', 'region');
      lugar.replaceChildren(barra, scroll);
    }
    /** Del marco de lo tocado a toda la pantalla, o al revés. Con Reducir movimiento, un fundido. */
    function cuadros() {
      if (quieto() || !origen || !origen.isConnected) return [{ opacity: 0 }, { opacity: 1 }];
      const a = origen.getBoundingClientRect(), b = p.el.getBoundingClientRect(), k = b.width / p.el.offsetWidth || 1;
      const radio = origen.classList.contains('pv-logo') ? a.width / k / 2 : 16;
      const px = (x) => `${Math.max(0, x / k).toFixed(1)}px`;
      return [
        { clipPath: `inset(${px(a.top - b.top)} ${px(b.right - a.right)} ${px(b.bottom - a.bottom)} ${px(a.left - b.left)} round ${radio}px)`, opacity: 0.2 },
        { opacity: 1, offset: 0.3 },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 },
      ];
    }
    function viajar() {
      base.inert = !!estado.abierto;
      // Si se toca a mitad de camino, la pantalla vuelve desde donde está.
      if (viaje) { viaje.reverse(); return; }
      viaje = lugar.animate(cuadros(), { duration: quieto() ? 180 : 440, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', direction: estado.abierto ? 'normal' : 'reverse', fill: 'both' });
      viaje.onfinish = () => {
        viaje.cancel();
        viaje = null;
        if (estado.abierto) return;
        lugar.hidden = true;
        lugar.replaceChildren();
      };
    }
    function abrirLugar(clave, desde) {
      if (estado.abierto) return;
      g.haptico('suave');
      // Otra línea mientras la anterior se cierra: esa ya no vuelve.
      if (viaje && desde !== origen) { viaje.onfinish = null; viaje.cancel(); viaje = null; }
      estado.abierto = clave;
      origen = desde;
      if (!viaje) pintarLugar(clave, true);
      lugar.hidden = false;
      viajar();
      lugar.querySelector('.pv-volver').focus({ preventScroll: true });
    }
    function cerrarLugar() {
      if (!estado.abierto) return;
      g.haptico('suave');
      estado.abierto = null;
      viajar();
      if (origen && origen.isConnected) origen.focus({ preventScroll: true });
    }

    // ------------------------------------------------------------ Progreso, en cada idea
    function pintarBase(animar) {
      orden = animar ? 0 : -1;
      base = el('div', 'pv-scroll');
      const hoy = u.partes(Datos.HOY), cab = el('header', 'pg-cab');
      cab.append(el('div', 'pg-fecha', tx('cielo.fecha', { dia: tx('fecha.dias.' + hoy.dia), num: hoy.num, mes: tx('fecha.mesesCortos.' + hoy.mes) })), el('h2', 'pg-titulo', tx('progreso.titulo')));
      base.appendChild(cab);
      if (estado.idea === 'logo') {
        const b = boton('pv-logo' + (animar && !quieto() ? ' llama' : ''), marca, () => abrirLugar('ascent', b), t().logo);
        cab.appendChild(b);
        base.append(...bloquesDeProgreso(['.pg-control', '.pg-plan', '.pg-peso', '.pg-grasa', '.pg-mas']).map(entra));
      } else if (estado.idea === 'junto') {
        base.append(...juntar(...cuerpo(), cartaConsejo(), filaAscent()), ...bloquesDeProgreso(['.pg-control', '.pg-plan', '.pg-grasa', '.pg-mas']).map(entra));
      } else {
        base.append(...juntar(cartaTres((clave, f) => abrirLugar(clave, f)), estado.escena === 'igual' ? cartaCintura() : null, cartaConsejo()), ...bloquesDeProgreso(['.pg-control', '.pg-plan', '.pg-peso', '.pg-grasa', '.pg-mas']).map(entra));
      }
    }
    function pintar(animar) {
      if (viaje) { viaje.onfinish = null; viaje.cancel(); viaje = null; }
      const arriba = animar ? [0, 0] : [base ? base.scrollTop : 0, lugar.querySelector('.pv-scroll') ? lugar.querySelector('.pv-scroll').scrollTop : 0];
      const abierto = estado.abierto;
      pintarBase(animar && !abierto);
      p.el.replaceChildren(base, lugar);
      lugar.hidden = !abierto;
      if (abierto) {
        pintarLugar(abierto, animar);
        lugar.querySelector('.pv-scroll').scrollTop = arriba[1];
        // Para volver, la pantalla se achica hasta lo que la habría abierto.
        origen = base.querySelector('.pv-logo') || base.querySelectorAll('.pv-fila')[['peso', 'fuerza', 'sueno'].indexOf(abierto)] || null;
      } else lugar.replaceChildren();
      base.inert = !!abierto;
      base.scrollTop = arriba[0];
      estado.idioma = g.idioma;
    }

    /** «En inglés» pone toda la galería en inglés y, al salir de esa vista, la deja como estaba. */
    function ingles(si) {
      if (si && g.idioma !== 'en') { estado.idiomaAntes = g.idioma; window.__idioma('en'); }
      if (!si && estado.idiomaAntes) { const antes = estado.idiomaAntes; estado.idiomaAntes = null; if (g.idioma !== antes) window.__idioma(antes); }
    }
    const selector = document.getElementById('s-idioma');
    if (selector) selector.addEventListener('click', () => { if (p.abierta && estado.idioma !== g.idioma) pintar(false); });
    // Como en Progreso: de costado no se cambia de sección mientras se mira.
    document.addEventListener('pointerdown', (ev) => { if (p.abierta && p.el.contains(ev.target)) ev.stopPropagation(); }, true);

    return {
      abrir(vista) {
        ingles(vista === 'en');
        if (!p.abierta && estado.pestanaAntes == null) estado.pestanaAntes = g.pestana;
        if (g.pestana !== 2) g.irA(2, quieto());
        if (vista === 'logo' || vista === 'junto' || vista === 'lineas') Object.assign(estado, { elegida: vista, idea: vista, escena: 'bajando', momento: 'antes', abierto: null });
        else if (vista === 'lugar' || vista === 'entrenado') Object.assign(estado, { elegida: vista === 'lugar' ? 'logo' : estado.elegida, idea: 'logo', escena: 'bajando', momento: vista === 'lugar' ? 'antes' : 'despues', abierto: 'ascent' });
        // Los demás estados se ven en la última idea elegida; la del logo, ya adentro.
        else Object.assign(estado, { idea: estado.elegida, escena: DATOS_PV[vista] || vista === 'sinDatos' ? vista : 'bajando', momento: 'antes', abierto: estado.elegida === 'logo' ? 'ascent' : null });
        pintar(true);
        p.abrir();
      },
      cerrar() {
        p.cerrar();
        ingles(false);
        if (estado.pestanaAntes != null && estado.pestanaAntes !== g.pestana) g.irA(estado.pestanaAntes, quieto());
        estado.pestanaAntes = null;
      },
    };
  },
});
