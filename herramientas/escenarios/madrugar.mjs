// «¿Te volviste a dormir?» (30/11, para aprobar): la pregunta, el sí y el no con su cambio y cómo queda la noche, con
// dos ratos en duda (la segunda pregunta después del primer sí), cambiar las horas, en inglés y con Reducir movimiento.
export default async function madrugar({ pagina, foto, propuesta, espera }) {
  const P = 'madrugar';
  const tocar = (selector) => pagina.evaluate((s) => document.querySelector(s).click(), selector);

  await propuesta(P, 'pregunta');
  await espera(1800);
  await foto('madrugar-pregunta');
  await tocar('.mdr-no');
  await espera(600);
  await foto('madrugar-no-contestando');
  await espera(1600);
  await foto('madrugar-no');

  await propuesta(P, 'si');
  await espera(2100);
  await foto('madrugar-si-contestando');
  await espera(1800);
  await foto('madrugar-si');

  await propuesta(P, 'dos');
  await espera(1800);
  await foto('madrugar-dos-1');
  await tocar('.mdr-si');
  await espera(2600);
  await foto('madrugar-dos-2');

  await propuesta(P, 'horas');
  await espera(2800);
  await foto('madrugar-horas');
  await tocar('.mdr-carta .sn-otra');
  await espera(1200);
  await foto('madrugar-horas-cancelar');

  await propuesta(P, 'en');
  await espera(1800);
  await foto('madrugar-en');

  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await propuesta(P, 'no');
  await espera(200);
  await foto('madrugar-quieto');
  await espera(900);
  await foto('madrugar-quieto-no');
  await pagina.emulateMedia({ reducedMotion: 'no-preference' });

  await propuesta(P, null);
  await espera(900);
  await foto('madrugar-al-cerrar');
}
