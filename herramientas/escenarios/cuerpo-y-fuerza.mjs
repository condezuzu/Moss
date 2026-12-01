// Progreso con «Cuerpo · Fuerza» (30/11, para aprobar): Fuerza con el fondo de Ascent (arriba, abajo y con el dedo a
// mitad de camino), Cuerpo con la cintura, las tres diapositivas sin vincular (y entre dos), vincular desde ahí, después
// de entrenar, los otros estados, sin datos en las dos partes, otros rangos, en inglés y con Reducir movimiento.
export default async function cuerpoYFuerza({ pagina, foto, propuesta, espera }) {
  const P = 'cuerpoYFuerza';
  const ver = async (vista, ms = 1900) => { await propuesta(P, vista); await espera(ms); };
  const tocar = (selector, i = 0) => pagina.evaluate(([s, k]) => document.querySelectorAll(s)[k].click(), [selector, i]);
  const bajar = async (selector) => { await pagina.evaluate((s) => { const n = document.querySelector(s); n.scrollTop = n.scrollHeight; }, selector); await espera(500); };
  /** Un dedo que arrastra de costado y se queda abajo. */
  const arrastrar = async (x0, y, dx) => {
    await pagina.mouse.move(x0, y);
    await pagina.mouse.down();
    await pagina.mouse.move(x0 + dx, y + 3, { steps: 14 });
    await espera(400);
  };
  const siguiente = () => pagina.evaluate(() => { const r = document.querySelector('.cf-puntos').getBoundingClientRect(); document.querySelector('.cf-puntos').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.right - 8 })); });
  const levantar = async () => { await pagina.mouse.up(); await pagina.mouse.move(1, 1); await espera(1300); };

  await ver('fuerza');
  await foto('cf-fuerza');
  await bajar('.cf-scroll');
  await foto('cf-fuerza-abajo');
  await ver('fuerza');
  await arrastrar(120, 520, 170);
  await foto('cf-entre-las-dos');
  await levantar();
  await foto('cf-cuerpo-deslizando');

  await ver('cuerpo');
  await pagina.evaluate(() => { const sc = document.querySelector('.cf .pg-scroll'); sc.scrollTop += sc.querySelector('.cf-carta').getBoundingClientRect().top - 250; });
  await espera(500);
  await foto('cf-cuerpo-cintura');

  await ver('sinVincular', 2200);
  await foto('cf-diapositiva-1');
  await arrastrar(300, 420, -150);
  await foto('cf-entre-diapositivas');
  await levantar();
  await foto('cf-diapositiva-2');
  await siguiente();
  await espera(1900);
  await foto('cf-diapositiva-3');
  await arrastrar(120, 420, 170);
  await levantar();
  await arrastrar(120, 420, 170);
  await levantar();
  await arrastrar(120, 420, 170);
  await foto('cf-de-la-primera-a-cuerpo');
  await levantar();

  await ver('sinVincular', 1500);
  await tocar('.cf-boton');
  await espera(900);
  await foto('cf-vincular');
  await tocar('.as-hoja-vincular');
  await espera(3200);
  await foto('cf-vinculada');

  for (const v of ['entrenado', 'subiendo', 'subeSinFuerza', 'baja', 'sinDatos', 'saturno', 'sol']) { await ver(v); await foto('cf-' + v); }
  await ver('igual');
  await foto('cf-igual');
  for (const v of ['subiendo', 'sinDatos']) {
    await ver(v, 600);
    await tocar('.cf-segmento', 0);
    await espera(900);
    await foto(`cf-${v}-cuerpo`);
  }
  await ver('en');
  await foto('cf-en');

  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await ver('sinVincular', 400);
  await foto('cf-quieto');
  await siguiente();
  await espera(200);
  await foto('cf-quieto-2');
  await pagina.emulateMedia({ reducedMotion: 'no-preference' });

  await propuesta(P, null);
  await espera(900);
  await foto('cf-al-cerrar');
}
