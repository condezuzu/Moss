// La deuda, explicada (2/12, para aprobar): «Cómo se calcula» abierto, el número y la noche elegida, en inglés y como
// está hoy, para comparar.
export default async function deudaExplicada({ pagina, foto, propuesta, espera }) {
  const P = 'deuda-explicada';
  await propuesta(P, 'como');
  await espera(1800);
  await foto('deuda-explicada-como');
  await pagina.evaluate(() => {
    const c = document.querySelector('.sn-deuda .dex-estudios');
    if (c) c.scrollIntoView({ block: 'center' });
  });
  await espera(500);
  await foto('deuda-explicada-estudios');

  await propuesta(P, 'arriba');
  await espera(1600);
  await foto('deuda-explicada-arriba');

  await propuesta(P, 'en');
  await espera(1800);
  await foto('deuda-explicada-en');

  await propuesta(P, 'hoy');
  await espera(1600);
  await foto('deuda-explicada-hoy');

  await propuesta(P, null);
  await espera(900);
  await foto('deuda-explicada-al-cerrar');
}
