// Progreso y el vínculo, juntos (30/11, para aprobar): el logo, la pantalla creciendo desde él, adentro (arriba y abajo) y
// la vuelta; todo junto; las tres líneas y cada página; después de entrenar, los otros estados, sin datos en las tres
// ideas, en inglés y con Reducir movimiento.
export default async function progresoYVinculo({ pagina, foto, propuesta, espera }) {
  const P = 'progresoYVinculo';
  const tocar = (selector, i = 0) => pagina.evaluate(([s, k]) => document.querySelectorAll(s)[k].click(), [selector, i]);
  const bajar = (selector) => pagina.evaluate((s) => { const n = document.querySelector(s); n.scrollTop = n.scrollHeight; }, selector);
  // El render por software no llega a tiempo: la pantalla que crece se frena en un instante.
  const aMitad = (ms) => pagina.evaluate((t) => document.querySelector('.pv-lugar').getAnimations().forEach((a) => { a.pause(); a.currentTime = t; }), ms);
  const seguir = () => pagina.evaluate(() => document.querySelector('.pv-lugar').getAnimations().forEach((a) => a.play()));

  await propuesta(P, 'logo');
  await espera(1800);
  await foto('pv-logo');
  await tocar('.pv-logo');
  await aMitad(120);
  await espera(300);
  await foto('pv-logo-creciendo');
  await seguir();
  await espera(1800);
  await foto('pv-lugar');
  await bajar('.pv-lugar .pv-scroll');
  await espera(500);
  await foto('pv-lugar-abajo');
  await tocar('.pv-volver');
  await espera(1200);
  await foto('pv-logo-de-vuelta');

  await propuesta(P, 'entrenado');
  await espera(1800);
  await foto('pv-entrenado');

  await propuesta(P, 'junto');
  await espera(1800);
  await foto('pv-junto');
  await bajar('.pv > .pv-scroll');
  await espera(500);
  await foto('pv-junto-abajo');

  await propuesta(P, 'lineas');
  await espera(1800);
  await foto('pv-lineas');
  for (const [i, nombre] of ['peso', 'fuerza', 'sueno'].entries()) {
    await tocar('.pv > .pv-scroll button.pv-fila', i);
    if (i === 1) { await aMitad(120); await espera(300); await foto('pv-lineas-creciendo'); await seguir(); }
    await espera(1700);
    await foto('pv-lineas-' + nombre);
    await tocar('.pv-volver');
    await espera(900);
  }
  await propuesta(P, 'sinDatos');
  await espera(1500);
  await foto('pv-lineas-sin-datos');

  await propuesta(P, 'junto');
  await espera(600);
  for (const v of ['subiendo', 'subeSinFuerza', 'igual', 'sinDatos']) {
    await propuesta(P, v);
    await espera(1700);
    await foto('pv-junto-' + v);
  }
  await propuesta(P, 'logo');
  await espera(600);
  await propuesta(P, 'sinDatos');
  await espera(1700);
  await foto('pv-lugar-sin-datos');

  await propuesta(P, 'en');
  await espera(1800);
  await foto('pv-en');

  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await propuesta(P, 'lineas');
  await espera(300);
  await foto('pv-quieto');
  await tocar('.pv > .pv-scroll button.pv-fila', 0);
  await espera(500);
  await foto('pv-quieto-abierta');
  await pagina.emulateMedia({ reducedMotion: 'no-preference' });

  await propuesta(P, null);
  await espera(900);
  await foto('pv-al-cerrar');
}
