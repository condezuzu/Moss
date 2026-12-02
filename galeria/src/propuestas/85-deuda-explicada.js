// La deuda, explicada (2/12/2026, para aprobar). La cuenta no cambia (deudaDeSueno en src/dominio/sueno.ts): cambia
// cómo se explica, en la misma tarjeta de Sueño. «Cómo se calcula» dice qué suma y qué resta, con un ejemplo, por qué
// pesan más las noches recientes, en qué estudios se basa (cada uno con su enlace) y qué tan precisa es. Debajo del
// número, de cuántas noches es; y la línea de la noche elegida en el gráfico dice que es esa noche, no la deuda.

const TEXTOS_DEX = {
  es: {
    bajo: 'En tus últimas 2 semanas',
    linea: ({ dia, dormido, diferencia, cuanto }) => (Math.abs(diferencia) < 5
      ? `${dia}: dormiste ${dormido}, justo lo que necesitas`
      : `${dia}: dormiste ${dormido}, ${cuanto} ${diferencia < 0 ? 'menos' : 'más'} de lo que necesitas`),
    que: 'Es lo que te faltó dormir en tus últimas 14 noches, comparado con lo que necesitas. Cada noche corta suma lo que le faltó, y cada noche larga resta lo que le sobró, hasta 1 hora.',
    ejemplo: 'Por ejemplo, si necesitas 8 h y empiezas a dormir 7 todas las noches, la deuda es de 1 h después de la primera noche, 1 h 52 después de la segunda, 4 h 45 a la semana y 6 h 30 a las dos semanas. No llega a 14 h porque las noches de antes ya pesan menos.',
    pesan: 'Las noches recientes pesan más: anoche cuenta entera, la de hace una semana, algo más de un tercio, y la de hace dos semanas, un sexto. Así una mala noche se va apagando de a poco y no desaparece de golpe a los 14 días.',
    detalles: 'Las siestas cuentan, y las noches sin datos no la bajan. Menos de 5 h es baja; de 5 a 10, media; desde 10, alta.',
    base: 'En qué se basa',
    precisa: 'Qué tan precisa es',
    precisaTexto: 'Es una estimación. Depende sobre todo de cuánto necesitas dormir: media hora más o menos la cambia en unas 3 horas. Y dos partes son reglas de Moss, no números medidos: el tope de 1 hora por noche larga y los tramos de baja, media y alta. Sirve para ver hacia dónde vas, no como un número exacto.',
    estudios: [
      { dice: 'Dormir menos de lo que necesitas se acumula noche a noche, aunque casi no lo notes.', quien: 'Van Dongen y otros, 2003', url: 'https://doi.org/10.1093/sleep/26.2.117' },
      { dice: 'Lo que dormiste de menos pesa cada vez menos con los días: a la semana, algo más de un tercio. De ahí sale cuánto pesa cada noche.', quien: 'Ramakrishnan y otros, 2016', url: 'https://doi.org/10.5665/sleep.5358' },
      { dice: 'Una noche larga ayuda, pero no alcanza para recuperar varios días de dormir poco.', quien: 'Banks y otros, 2010', url: 'https://doi.org/10.1093/sleep/33.8.1013' },
      { dice: 'Con 12 horas en la cama, a quienes dormían cerca de 1 hora menos de lo que necesitaban les llevó unos 4 días recuperarse.', quien: 'Kitamura y otros, 2016', url: 'https://doi.org/10.1038/srep35812' },
    ],
  },
  en: {
    bajo: 'Over your last 2 weeks',
    linea: ({ dia, dormido, diferencia, cuanto }) => (Math.abs(diferencia) < 5
      ? `${dia}: you slept ${dormido}, just what you need`
      : `${dia}: you slept ${dormido}, ${cuanto} ${diferencia < 0 ? 'less' : 'more'} than you need`),
    que: 'It’s how much sleep you were short over your last 14 nights, compared with what you need. Each short night adds what it was missing, and each long night takes off what it had extra, up to 1 hour.',
    ejemplo: 'For example, if you need 8 h and start sleeping 7 every night, your debt is 1 h after the first night, 1 h 52 after the second, 4 h 45 after a week and 6 h 30 after two weeks. It doesn’t reach 14 h because earlier nights already count less.',
    pesan: 'Recent nights count more: last night counts in full, the one a week ago a bit over a third, and the one two weeks ago a sixth. That way a bad night fades little by little instead of vanishing all at once after 14 days.',
    detalles: 'Naps count, and nights without data don’t lower it. Under 5 h is low; 5 to 10, medium; 10 or more, high.',
    base: 'What it’s based on',
    precisa: 'How precise it is',
    precisaTexto: 'It’s an estimate. It depends mostly on how much sleep you need: half an hour more or less changes it by about 3 hours. And two parts are Moss’s own rules, not measured numbers: the 1-hour cap per long night and the low, medium and high ranges. It shows where you’re heading, not an exact number.',
    estudios: [
      { dice: 'Sleeping less than you need adds up night after night, even when you barely notice it.', quien: 'Van Dongen et al., 2003', url: 'https://doi.org/10.1093/sleep/26.2.117' },
      { dice: 'Sleep you missed weighs less as days go by: after a week, a bit over a third. That’s where each night’s weight comes from.', quien: 'Ramakrishnan et al., 2016', url: 'https://doi.org/10.5665/sleep.5358' },
      { dice: 'A long night helps, but it isn’t enough to make up for several days of short sleep.', quien: 'Banks et al., 2010', url: 'https://doi.org/10.1093/sleep/33.8.1013' },
      { dice: 'With 12 hours in bed, people who slept about 1 hour less than they needed took about 4 days to recover.', quien: 'Kitamura et al., 2016', url: 'https://doi.org/10.1038/srep35812' },
    ],
  },
};

const CSS_DEX = `
.sueno .dex-bajo { margin: -4px 0 2px; font: 400 13px/1.3 var(--texto); color: var(--sn-3); }
.sueno .dex-como { display: grid; gap: 10px; padding: 4px 0 2px; }
.sueno .dex-como p { margin: 0; font: 400 13.5px/1.45 var(--texto); color: var(--sn-2); text-wrap: pretty; }
.sueno .dex-como .dex-ejemplo { padding: 10px 12px; border-radius: 12px; background: rgba(150, 178, 240, 0.07); color: var(--tinta); }
.sueno .dex-como h5 { margin: 6px 0 0; font: 500 12px/1.2 var(--texto); letter-spacing: 0.14em; text-transform: uppercase; color: var(--sn-3); }
.sueno .dex-estudios { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; }
.sueno .dex-estudios a { display: grid; gap: 3px; min-height: 44px; padding: 8px 0; border-bottom: 1px solid rgba(150, 178, 240, 0.09); color: inherit; text-decoration: none; }
.sueno .dex-estudios li:last-child a { border-bottom: 0; }
.sueno .dex-estudios span { font: 400 13.5px/1.4 var(--texto); color: var(--tinta); }
.sueno .dex-estudios em { display: inline-flex; align-items: center; gap: 4px; font: 400 12.5px/1.2 var(--texto); font-style: normal; color: var(--oro-claro); }
.sueno .dex-estudios em svg { width: 12px; height: 12px; }
.sueno .dex-estudios a:active span { opacity: 0.7; }
`;

window.Galeria.propuesta({
  id: 'deuda-explicada',
  titulo: 'La deuda, explicada',
  texto: 'La cuenta no cambia: cambia cómo se explica. <b>Cómo se calcula</b> dice qué suma y qué resta, con un ejemplo (por qué 7 noches de 1 hora no dan 7 horas), por qué pesan más las noches recientes, en qué estudios se basa (con sus enlaces, releídos el 2/12) y qué tan precisa es, con lo que es regla de Moss y no un dato medido. Debajo del número, de cuántas noches es, y la noche elegida en el gráfico ya no parece la deuda.',
  vistas: [['como', 'Cómo se calcula'], ['arriba', 'El número y la noche elegida'], ['en', 'En inglés']],
  mas: [['hoy', 'Como está hoy']],
  crear(g) {
    g.estilo('dex-css', CSS_DEX);
    const sueno = g.secciones.sueno;
    const quieto = () => g.movimientoReducido;
    const estado = { idiomaAntes: null, pestanaAntes: null };
    const t = () => TEXTOS_DEX[g.idioma === 'en' ? 'en' : 'es'];
    const nodo = (tag, clase, texto) => {
      const n = document.createElement(tag);
      if (clase) n.className = clase;
      if (texto != null) n.textContent = texto;
      return n;
    };
    const FLECHA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>';
    const nueva = {
      bajoElNumero: () => nodo('p', 'dex-bajo', t().bajo),
      linea: (x) => t().linea(x),
      como(caja, { conTelefono }) {
        const x = t();
        const dentro = nodo('div', 'dex-como');
        dentro.append(nodo('p', null, x.que), nodo('p', 'dex-ejemplo', x.ejemplo), nodo('p', null, x.pesan), nodo('p', null, x.detalles));
        dentro.appendChild(nodo('h5', null, x.base));
        const lista = nodo('ul', 'dex-estudios');
        for (const e of x.estudios) {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = e.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.append(nodo('span', null, e.dice));
          const quien = nodo('em', null, e.quien);
          quien.insertAdjacentHTML('beforeend', FLECHA);
          a.appendChild(quien);
          li.appendChild(a);
          lista.appendChild(li);
        }
        dentro.append(lista, nodo('h5', null, x.precisa), nodo('p', null, x.precisaTexto));
        if (conTelefono) dentro.appendChild(nodo('p', null, g.idioma === 'en'
          ? 'Without a watch, Moss counts as sleep all the time your phone stayed still, minus your margin to fall asleep, which you can change in Fine-tune, further down.'
          : 'Sin reloj, Moss cuenta como sueño todo el rato que tu teléfono estuvo quieto, menos tu margen para dormirte, que se cambia en Afinar, más abajo.'));
        caja.appendChild(dentro);
      },
    };

    function ingles(si) {
      if (si && g.idioma !== 'en') { estado.idiomaAntes = g.idioma; window.__idioma('en'); }
      if (!si && estado.idiomaAntes) { const antes = estado.idiomaAntes; estado.idiomaAntes = null; if (g.idioma !== antes) window.__idioma(antes); }
    }
    function mostrar(vista) {
      sueno.deudaNueva(vista === 'hoy' ? null : nueva);
      sueno.abrirDeuda(true);
      sueno.abrir(vista === 'arriba' ? null : 'deuda');
      // Baja hasta lo que se mira: el número arriba, o «Cómo se calcula».
      setTimeout(() => sueno.bajarA(vista === 'arriba' ? '.sn-deuda' : '.sn-deuda .cm-enlace'), quieto() ? 0 : 60);
    }
    return {
      abrir(vista) {
        ingles(vista === 'en');
        if (estado.pestanaAntes == null) estado.pestanaAntes = g.pestana;
        if (g.pestana !== 3) g.irA(3, quieto());
        mostrar(vista);
      },
      cerrar() {
        sueno.deudaNueva(null);
        sueno.abrir(null);
        sueno.abrirDeuda(false);
        sueno.subir();
        ingles(false);
        if (estado.pestanaAntes != null && estado.pestanaAntes !== g.pestana) g.irA(estado.pestanaAntes, quieto());
        estado.pestanaAntes = null;
      },
    };
  },
});
