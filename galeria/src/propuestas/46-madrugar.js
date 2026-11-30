// La pregunta cuando Moss no sabe si volviste a dormirte (30/11/2026, para aprobar). Despertarse del todo muy temprano,
// usar el teléfono y dejarlo quieto se ve igual que un despertar, y la noche puede quedar unas 2 horas de más. Hoy esas
// noches ya no se dan por seguras (MADRUGAR, en src/dominio/sinReloj.ts) y Moss pregunta «¿Dormiste de 00:30 a 08:10?»:
// esto cambia esa pregunta por la que hace falta, y se contesta con un toque. Es la tarjeta de la mañana de Sueño
// (bloqueDeHora en galeria/src/sueno.js; Manana.tsx en la app), con una línea de la noche que marca el rato en duda.
// Debajo, «Anoche» resumida: hasta que contestes, la noche sigue entera.

// Las horas, en minutos desde las 18 del día anterior, como en Sueño.
const hMdr = (hh, mm) => ((hh + 6) % 24) * 60 + mm;
// Cada duda: cuándo agarraste el teléfono y cuándo te habrías vuelto a dormir (tu margen después de dejarlo).
const NOCHES_MDR = {
  una: [{ desde: hMdr(5, 37), hasta: hMdr(6, 17) }],
  dos: [{ desde: hMdr(4, 50), hasta: hMdr(5, 25) }, { desde: hMdr(6, 32), hasta: hMdr(7, 0) }],
};
const DORMIRSE_MDR = hMdr(0, 30), DESPERTAR_MDR = hMdr(8, 10);

const TEXTOS_MDR = {
  es: {
    pregunta: (h) => `¿Te volviste a dormir después de las ${h}?`,
    nota: (h) => `A esa hora tu teléfono se movió, y después quedó quieto hasta las ${h}.`,
    si: 'Sí', no: 'No, me levanté', cambiar: 'Cambiar las horas',
    dormiste: (a, b) => `Dormiste de ${a} a ${b}`,
    linea: (sueno, duda) => `Sueño: ${sueno}. En duda: ${duda}.`,
    tramo: (a, b) => `de ${a} a ${b}`, y: ' y ',
  },
  en: {
    pregunta: (h) => `Did you fall back asleep after ${h}?`,
    nota: (h) => `Your phone moved at that time, then stayed still until ${h}.`,
    si: 'Yes', no: 'No, I got up', cambiar: 'Change the times',
    dormiste: (a, b) => `You slept from ${a} to ${b}`,
    linea: (sueno, duda) => `Asleep: ${sueno}. Not sure: ${duda}.`,
    tramo: (a, b) => `from ${a} to ${b}`, y: ' and ',
  },
};

const CSS_MDR = `
.tel .pr-pantalla.mdr {
  --mdr-2: rgba(214, 226, 250, 0.82); --mdr-3: rgba(196, 212, 246, 0.7); --mdr-despierto: #efb08c; --mdr-cifra: #fbf2d9;
  color: var(--tinta);
  background: radial-gradient(70% 30% at 50% -4%, rgba(70, 92, 170, 0.16), rgba(70, 92, 170, 0) 74%), linear-gradient(180deg, #040812 0%, #050916 46%, #03050d 100%);
}
.mdr-scroll { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; padding: calc(var(--arriba) + 2px) 18px calc(var(--pestanas) + 40px); }
.mdr-scroll::-webkit-scrollbar { display: none; }
.mdr button { -webkit-tap-highlight-color: transparent; }
.mdr :focus-visible { outline: 2px solid var(--mdr-2); outline-offset: 2px; }
.mdr-fecha { font: 400 13px/1.2 var(--texto); letter-spacing: 0.18em; text-transform: uppercase; color: var(--mdr-3); }
.mdr-pagina { margin: 8px 0 0; font: 500 28px/1 var(--numeros); letter-spacing: -0.01em; color: var(--tinta); }

/* La pregunta: la tarjeta de la mañana. Al contestar se cierra y lo de abajo sube con ella. */
.mdr-carta { margin-top: 14px; padding: 16px 17px 8px; border-radius: 20px; border: 1px solid rgba(120, 220, 200, 0.14); background: linear-gradient(135deg, rgba(30, 92, 92, 0.3), rgba(30, 34, 92, 0.34)); overflow: hidden; transition: height 0.42s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease, margin 0.42s ease, padding 0.42s ease, border-color 0.42s ease; }
.mdr-carta.entra, .mdr-anoche.entra { animation: mdr-sube 0.5s cubic-bezier(0.2, 0.7, 0.2, 1) backwards; }
.mdr-anoche.entra { animation-delay: 90ms; }
/* Cerrada siguen sus bordes: los 2 px de menos evitan el saltito al sacarla. */
.mdr-carta.cerrando { height: 0 !important; opacity: 0; margin-top: -2px; padding-top: 0; padding-bottom: 0; border-color: transparent; }
.mdr-cuerpo { transition: opacity 0.2s ease; }
.mdr-cuerpo.sale { opacity: 0; }
.mdr-cuerpo.entra { animation: mdr-ap 0.32s ease; }
.mdr-pregunta { margin: 2px 0 12px; font: 500 19px/1.22 var(--texto); color: var(--tinta); text-wrap: balance; }
.mdr-nota { margin: 10px 0 14px; font: 400 13px/1.4 var(--texto); color: rgba(239, 230, 207, 0.62); text-wrap: pretty; }
.mdr-cambiar { appearance: none; cursor: pointer; display: block; min-height: 44px; margin: 2px auto 0; padding: 0 14px; border: 0; background: none; color: rgba(239, 230, 207, 0.62); font: 400 13px/1 var(--texto); }
.mdr-cambiar:active { opacity: 0.6; }
.mdr-cuerpo .sn-editor { padding-bottom: 8px; }

/* La línea de la noche: lo dormido, el rato con el teléfono y, rayado, lo que está en duda. */
.mdr-linea { position: relative; height: 46px; }
.mdr-linea svg { position: absolute; inset: 0 0 auto; width: 100%; height: 22px; overflow: visible; }
.mdr-linea .pista { fill: rgba(150, 178, 240, 0.1); }
.mdr-linea .duda, .mdr-linea .lleno, .mdr-linea .sigue { transition: opacity 0.45s ease; }
.mdr-linea .lleno { opacity: 0; }
.mdr-linea .telefono { fill: var(--mdr-despierto); }
.mdr-linea .si .lleno { opacity: 1; }
.mdr-linea .si .duda, .mdr-linea .no .duda, .mdr-linea .no .sigue { opacity: 0; }
.mdr-linea.animar .revela { animation: mdr-revela 0.9s cubic-bezier(0.3, 0.7, 0.2, 1) backwards; }
.mdr-linea b { position: absolute; top: 28px; font: 400 13px/18px var(--numeros); color: var(--mdr-3); font-variant-numeric: tabular-nums; white-space: nowrap; transition: opacity 0.45s ease; }
.mdr-linea b.marcada { color: #ffd6bd; }
.mdr-linea b.apagada { opacity: 0; }

/* «Anoche», resumida: cuánto y de qué hora a qué hora. */
.mdr-anoche { display: grid; gap: 8px; margin-top: 14px; padding: 14px 16px 16px; border-radius: 20px; border: 1px solid rgba(150, 178, 240, 0.11); background: linear-gradient(178deg, rgba(10, 18, 48, 0.82) 0%, rgba(14, 26, 66, 0.82) 62%, rgba(20, 36, 84, 0.8) 100%); }
.mdr-cab { display: flex; align-items: center; justify-content: space-between; min-height: 26px; }
.mdr-cab span { font: 400 13px/1 var(--texto); letter-spacing: 0.16em; text-transform: uppercase; color: var(--mdr-2); }
.mdr-cab em { padding: 6px 10px; border-radius: 999px; font: 500 13px/1 var(--texto); font-style: normal; color: var(--mdr-2); background: rgba(150, 178, 240, 0.12); }
.mdr-cuanto { font: 400 34px/1 var(--numeros); letter-spacing: -0.015em; color: var(--mdr-cifra); font-variant-numeric: tabular-nums; }
.mdr-horas { font: 400 15px/1.3 var(--texto); color: var(--mdr-2); font-variant-numeric: tabular-nums; }
.mdr-cab em, .mdr-cuanto, .mdr-horas { transition: opacity 0.18s ease; }
.mdr-anoche .sale { opacity: 0; }
.mdr-pregunta:focus, .mdr-anoche:focus { outline: none; }

@keyframes mdr-ap { from { opacity: 0; } }
@keyframes mdr-sube { from { opacity: 0; transform: translateY(8px); } }
@keyframes mdr-revela { from { transform: scaleX(0); } }
@media (prefers-reduced-motion: reduce) {
  /* Un fundido no es movimiento: se queda. Lo que cambia de alto, no. */
  .mdr-carta { transition: opacity 0.3s ease; }
  .mdr-carta.apagando { opacity: 0; }
  .mdr-carta.entra, .mdr-anoche.entra, .mdr-linea.animar .revela { animation: none; }
}
`;

let serieMdr = 0;

Galeria.propuesta({
  id: 'madrugar',
  titulo: '¿Te volviste a dormir?',
  texto: 'Si te despertás muy temprano, usás el teléfono y lo dejás, Moss no puede saber si volviste a dormirte. En vez de preguntarte por toda la noche, te pregunta solo eso, con un toque. <b>Hasta que contestás, la noche sigue entera.</b> Si decís que no, termina a esa hora.',
  vistas: [['pregunta', 'La pregunta'], ['si', 'Si decís que sí'], ['no', 'Si decís que no']],
  mas: [['dos', 'Con dos ratos en duda'], ['horas', 'Cambiar las horas'], ['en', 'En inglés']],
  principal: 0,
  crear(g) {
    g.estilo('mdr-css', CSS_MDR);
    const p = g.pantalla('mdr', { conBarra: true });
    const u = Util.crear(g.opciones);
    const { tx, el, boton } = u;
    const quieto = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const textos = () => TEXTOS_MDR[g.idioma] || TEXTOS_MDR.es;
    const reloj = (min) => u.horaMin(min + 18 * 60);
    // Lo contestado va en `estado`: si cambia el idioma, se pinta de nuevo donde estaba.
    const estado = { vista: null, idioma: null, idiomaAntes: null, pestanaAntes: null, modo: 'duda', i: 0, desde: 0, hasta: 0, cambiadas: false, noche: null };
    let carta = null, anoche = null, dudas = [], esperas = [], sola = 0, soltar = 0, ocupada = false;
    const despues = (f, ms) => { const id = setTimeout(f, ms); esperas.push(id); return id; };
    const parar = () => { esperas.forEach(clearTimeout); esperas = []; ocupada = false; };
    /** De a un toque: mientras la tarjeta cambia, los demás no cuentan, tampoco el que se hace solo en «sí» y «no». */
    const deAUno = (f) => () => { if (ocupada) return; ocupada = true; clearTimeout(sola); f(); };

    /** La línea de la noche: lo dormido, cada uso del teléfono y, rayado, lo que está en duda (la que se pregunta y las que siguen). */
    function lineaDe(animar) {
      const { i } = estado, t = textos();
      const a0 = DORMIRSE_MDR - 12, a1 = DESPERTAR_MDR + 12, ancho = 320;
      const x = (m) => ((m - a0) / (a1 - a0)) * ancho;
      const id = 'mdr' + (++serieMdr), color = `url(#${id}c)`, rayas = `url(#${id}r)`;
      const rect = (clase, [a, b], relleno, y = 4, alto = 14) => `<rect class="${clase}" x="${x(a).toFixed(1)}" y="${y}" width="${Math.max(2, x(b) - x(a)).toFixed(1)}" height="${alto}" rx="4" ${relleno ? `fill="${relleno}"` : ''}/>`;
      // Cada rato quieto, entre un uso y el que sigue: hasta la duda `i` ya se sabe.
      const ratos = [DORMIRSE_MDR, ...dudas.map((d) => d.hasta)].map((m, k) => [m, dudas[k] ? dudas[k].desde : DESPERTAR_MDR]);
      const usos = (k) => rect('telefono', [dudas[k].desde, dudas[k].hasta], null, 1, 20);
      const indices = dudas.map((_, k) => k);
      const caja = el('div', 'mdr-linea' + (animar ? ' animar' : ''));
      const dicho = (lista) => lista.map(([a, b]) => t.tramo(reloj(a), reloj(b))).join(t.y);
      caja.setAttribute('role', 'img');
      caja.setAttribute('aria-label', t.linea(dicho(ratos.slice(0, i + 1)), dicho(ratos.slice(i + 1))));
      caja.innerHTML = `<svg viewBox="0 0 ${ancho} 22" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="${id}c" gradientUnits="userSpaceOnUse" x1="0" x2="${ancho}" y1="0" y2="0"><stop offset="0" stop-color="#5a5fd0"/><stop offset="0.5" stop-color="#6b8ff0"/><stop offset="1" stop-color="#a8e2f0"/></linearGradient>
        <pattern id="${id}r" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="7" fill="rgba(168, 206, 246, 0.6)"/></pattern></defs>
        <rect class="pista" x="0" y="4" width="${ancho}" height="14" rx="4"/>
        <g class="revela"><g class="en-duda">${rect('duda', ratos[i + 1], rayas)}${rect('lleno', ratos[i + 1], color)}<g class="sigue">${ratos.slice(i + 2).map((r) => rect('', r, rayas)).join('')}${indices.slice(i + 1).map(usos).join('')}</g></g>${ratos.slice(0, i + 1).map((r) => rect('', r, color)).join('')}${indices.slice(0, i + 1).map(usos).join('')}</g></svg>`;
      // Las horas debajo, cada una en su lugar: las de los extremos, pegadas al borde.
      const hora = (m, clase) => {
        const b = el('b', clase, reloj(m));
        const k = (x(m) / ancho) * 100;
        if (k < 12) b.style.left = '0';
        else if (k > 88) b.style.right = '0';
        else { b.style.left = k + '%'; b.style.transform = 'translateX(-50%)'; }
        caja.appendChild(b);
        return b;
      };
      hora(DORMIRSE_MDR);
      hora(dudas[i].desde, 'marcada');
      const ultima = hora(DESPERTAR_MDR);
      return {
        caja,
        contestar(si) {
          caja.querySelector('.en-duda').classList.add(si ? 'si' : 'no');
          if (!si) ultima.classList.add('apagada');
        },
      };
    }

    /** «Anoche»: solo se funde lo que cambia. Lo despierto que cae adentro de la noche se resta, como en la app. */
    function pintarAnoche(animar) {
      const n = estado.noche;
      const despierto = dudas.reduce((suma, d) => suma + Math.max(0, Math.min(d.hasta, n.hasta) - Math.max(d.desde, n.desde)), 0);
      if (!anoche.firstChild) {
        const cab = el('header', 'mdr-cab');
        cab.append(el('span', null, tx('sueno.anoche')), el('em'));
        anoche.append(cab, el('b', 'mdr-cuanto'), el('span', 'mdr-horas'));
      }
      [['em', tx('sueno.origen.' + n.origen)], ['.mdr-cuanto', u.duracion(n.hasta - n.desde - despierto)], ['.mdr-horas', textos().dormiste(reloj(n.desde), reloj(n.hasta))]].forEach(([cual, texto]) => {
        const nodo = anoche.querySelector(cual);
        if (nodo.textContent === texto) return;
        if (!animar) { nodo.textContent = texto; return; }
        nodo.classList.add('sale');
        despues(() => { nodo.textContent = texto; nodo.classList.remove('sale'); }, 180);
      });
    }

    function cerrarCarta() {
      const c = carta, conFoco = c.contains(document.activeElement);
      if (quieto()) c.classList.add('apagando');
      else {
        c.style.height = c.offsetHeight + 'px';
        void c.offsetHeight;
        c.classList.add('cerrando');
      }
      despues(() => c.remove(), quieto() ? 320 : 440);
      if (conFoco) anoche.focus({ preventScroll: true });
    }

    /** Un cuerpo reemplaza al otro con un fundido, y la tarjeta va del alto que tiene al nuevo sin saltar. */
    function cambiarCuerpo(arma) {
      const viejo = carta.querySelector('.mdr-cuerpo'), conFoco = viejo.contains(document.activeElement);
      viejo.classList.add('sale');
      despues(() => {
        const nuevo = arma(), alto = carta.offsetHeight;
        clearTimeout(soltar);
        nuevo.classList.add('entra');
        viejo.replaceWith(nuevo);
        // Sin el alto fijo de un cambio anterior: si no, se mide ese y no el de lo nuevo.
        carta.style.height = '';
        const final = carta.offsetHeight;
        if (!quieto()) {
          carta.style.height = alto + 'px';
          void carta.offsetHeight;
          carta.style.height = final + 'px';
          soltar = despues(() => { carta.style.height = ''; }, 450);
        }
        ocupada = false;
        if (conFoco) nuevo.querySelector('.mdr-pregunta').focus({ preventScroll: true });
      }, 200);
    }

    function pregunta(texto) {
      const q = el('p', 'mdr-pregunta', texto);
      q.tabIndex = -1;
      return q;
    }

    function cuerpoDeLaDuda(animar) {
      const t = textos(), cuerpo = el('div', 'mdr-cuerpo'), { i } = estado;
      const linea = lineaDe(animar);
      const contestar = (si) => {
        g.haptico('suave');
        linea.contestar(si);
        const queda = si && i + 1 < dudas.length;
        if (queda) estado.i = i + 1;
        else Object.assign(estado, { modo: 'lista', noche: { desde: DORMIRSE_MDR, hasta: si ? DESPERTAR_MDR : dudas[i].desde, origen: 'confirmada' } });
        // La línea termina de llenarse (o de apagarse) y recién ahí sigue.
        despues(() => {
          if (queda) { cambiarCuerpo(() => cuerpoDeLaDuda(!quieto())); return; }
          cerrarCarta();
          pintarAnoche(true);
        }, 750);
      };
      const acciones = el('div', 'sn-hora-acciones');
      acciones.append(boton('sn-si mdr-si', t.si, deAUno(() => contestar(true))), boton('sn-otra mdr-no', t.no, deAUno(() => contestar(false))));
      cuerpo.append(
        pregunta(t.pregunta(reloj(dudas[i].desde))), linea.caja,
        el('p', 'mdr-nota', t.nota(reloj(dudas[i + 1] ? dudas[i + 1].desde : DESPERTAR_MDR))), acciones,
        boton('mdr-cambiar', t.cambiar, deAUno(() => {
          Object.assign(estado, { modo: 'editor', desde: DORMIRSE_MDR, hasta: DESPERTAR_MDR, cambiadas: false });
          cambiarCuerpo(editor);
        })),
      );
      return cuerpo;
    }

    /** «Cambiar las horas»: el editor de hoy, de a 5 minutos y con los topes de la app. «Cancelar» vuelve a la pregunta. */
    function editor() {
      const cuerpo = el('div', 'mdr-cuerpo'), caja = el('div', 'sn-editor');
      const fila = (texto, cual, mover) => {
        const f = el('div', 'sn-editor-fila'), valor = el('b', null, reloj(estado[cual]));
        valor.setAttribute('aria-live', 'polite');
        const paso = (d) => {
          const nueva = mover(estado.desde, estado.hasta, d);
          if (nueva === estado[cual]) return;
          Object.assign(estado, { [cual]: nueva, cambiadas: true });
          valor.textContent = reloj(nueva);
        };
        f.append(el('span', null, texto), boton('sn-paso', '−', () => paso(-5), `${texto}: ${tx('sueno.manana.antes')}`), valor, boton('sn-paso', '+', () => paso(5), `${texto}: ${tx('sueno.manana.despues')}`));
        return f;
      };
      const acciones = el('div', 'sn-hora-acciones');
      acciones.append(
        boton('sn-otra', tx('comun.cancelar'), deAUno(() => { estado.modo = 'duda'; cambiarCuerpo(() => cuerpoDeLaDuda(false)); })),
        boton('sn-si', tx('sueno.manana.guardar'), deAUno(() => {
          g.haptico('suave');
          // Guardar sin mover nada es confirmar, como en la app.
          Object.assign(estado, { modo: 'lista', noche: { desde: estado.desde, hasta: estado.hasta, origen: estado.cambiadas ? 'corregida' : 'confirmada' } });
          cerrarCarta();
          pintarAnoche(true);
        })),
      );
      caja.append(fila(tx('sueno.manana.teDormiste'), 'desde', SinReloj.moverDormirse), fila(tx('sueno.manana.teDespertaste'), 'hasta', SinReloj.moverDespertar), acciones);
      cuerpo.append(pregunta(tx('sueno.manana.sinProponer')), caja);
      return cuerpo;
    }

    /** `otraVez`: la misma vista, donde estaba (al cambiar el idioma), sin volver a entrar ni tocarse sola. */
    function pintar(vista, otraVez) {
      parar();
      dudas = NOCHES_MDR[vista === 'dos' ? 'dos' : 'una'];
      if (!otraVez) Object.assign(estado, { modo: 'duda', i: 0, noche: { desde: DORMIRSE_MDR, hasta: DESPERTAR_MDR, origen: 'estimada' } });
      Object.assign(estado, { vista, idioma: g.idioma });
      const animar = !otraVez && !quieto();
      const hoy = u.partes(Datos.HOY), scroll = el('div', 'mdr-scroll');
      scroll.append(
        el('div', 'mdr-fecha', tx('cielo.fecha', { dia: tx('fecha.dias.' + hoy.dia), num: hoy.num, mes: tx('fecha.mesesCortos.' + hoy.mes) })),
        el('h2', 'mdr-pagina', tx('sueno.titulo')),
      );
      carta = el('article', 'mdr-carta' + (animar ? ' entra' : ''));
      if (estado.modo !== 'lista') {
        carta.appendChild(estado.modo === 'editor' ? editor() : cuerpoDeLaDuda(animar));
        scroll.appendChild(carta);
      }
      anoche = el('article', 'mdr-anoche' + (animar ? ' entra' : ''));
      anoche.tabIndex = -1;
      pintarAnoche(false);
      scroll.appendChild(anoche);
      p.el.replaceChildren(scroll);
      // En «sí», «no» y «horas» se toca solo, para ver cómo cambia.
      const toca = { si: '.mdr-si', no: '.mdr-no', horas: '.mdr-cambiar' }[vista];
      if (toca && !otraVez) sola = despues(() => carta.querySelector(toca)?.click(), quieto() ? 300 : 1500);
    }

    /** «En inglés» pone toda la galería en inglés y, al salir de esa vista, la deja como estaba. */
    function ingles(si) {
      if (si && g.idioma !== 'en') { estado.idiomaAntes = g.idioma; window.__idioma('en'); }
      if (!si && estado.idiomaAntes) { const antes = estado.idiomaAntes; estado.idiomaAntes = null; if (g.idioma !== antes) window.__idioma(antes); }
    }
    const selector = document.getElementById('s-idioma');
    if (selector) selector.addEventListener('click', () => { if (p.abierta && estado.idioma !== g.idioma) pintar(estado.vista, true); });
    // Como en Sueño: de costado no se cambia de sección mientras se mira la tarjeta.
    document.addEventListener('pointerdown', (ev) => { if (p.abierta && p.el.contains(ev.target)) ev.stopPropagation(); }, true);

    return {
      abrir(vista) {
        ingles(vista === 'en');
        if (!p.abierta && estado.pestanaAntes == null) estado.pestanaAntes = g.pestana;
        if (g.pestana !== 3) g.irA(3, quieto());
        pintar(vista);
        p.abrir();
      },
      cerrar() {
        parar();
        p.cerrar();
        ingles(false);
        if (estado.pestanaAntes != null && estado.pestanaAntes !== g.pestana) g.irA(estado.pestanaAntes, quieto());
        estado.pestanaAntes = null;
      },
    };
  },
});
