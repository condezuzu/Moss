// Los despertares de la noche sin reloj: qué despertar se lee según dónde se toca el arco, y cuándo dejaste el teléfono.

import { describe, expect, it } from '@jest/globals';

import { angulo, ARCO, dejasteElTelefono, despertarEn, GRUESO, punto, type Despertar, type Escala } from './arco';

// En minutos desde las 18 del día anterior: de las 0 a las 11, como la galería.
const h = (hh: number, mm: number) => ((hh + 6) % 24) * 60 + mm;
const e: Escala = { desde: h(0, 0), hasta: h(11, 0) };
/** El punto de la franja a esa hora, en la caja de 325 × 170. */
const en = (m: number, r: number = GRUESO.r) => punto(r, angulo(e, m));
/** Los minutos que caben en `pt` puntos de la franja, con la caja a escala `s`. */
const minutosEn = (pt: number, s = 1) => (pt / s / GRUESO.r / Math.PI) * (e.hasta - e.desde);
const tocar = (m: number, des: readonly Despertar[], s = 1, r: number = GRUESO.r) => {
  const p = en(m, r);
  return despertarEn(p.x, p.y, e, des, s);
};

describe('despertarEn', () => {
  const dos: Despertar[] = [{ desde: h(3, 21), hasta: h(3, 31) }, { desde: h(6, 48), hasta: h(7, 11) }];

  it('tocar el medio de cada despertar lo lee; lejos de los dos, ninguno', () => {
    expect(tocar(h(3, 26), dos)).toBe(0);
    expect(tocar(h(7, 0), dos)).toBe(1);
    expect(tocar(h(5, 0), dos)).toBe(-1);
    expect(tocar(h(1, 0), dos)).toBe(-1);
  });

  it('solo sobre la franja: ni el medio del arco, ni afuera, ni debajo del horizonte', () => {
    expect(tocar(h(3, 26), dos, 1, 60)).toBe(-1);
    expect(tocar(h(3, 26), dos, 1, 170)).toBe(-1);
    expect(despertarEn(ARCO.cx - GRUESO.r, ARCO.cy + 4, e, [{ desde: e.desde, hasta: e.desde + 5 }], 1)).toBe(-1);
    // Lo que cabe en la franja, de adentro hacia afuera, lee el mismo.
    expect(tocar(h(3, 26), dos, 1, 100)).toBe(0);
    expect(tocar(h(3, 26), dos, 1, 150)).toBe(0);
  });

  it('uno corto se toca a 22 puntos de su medio para cada lado (44 en la pantalla), también con otra escala', () => {
    const uno: Despertar[] = [{ desde: h(4, 0), hasta: h(4, 5) }];
    const medio = h(4, 2) + 30 / 60;
    for (const s of [1, 1.2]) {
      expect(tocar(medio + minutosEn(21, s), uno, s)).toBe(0);
      expect(tocar(medio - minutosEn(21, s), uno, s)).toBe(0);
      expect(tocar(medio + minutosEn(24, s), uno, s)).toBe(-1);
      expect(tocar(medio - minutosEn(24, s), uno, s)).toBe(-1);
    }
  });

  it('uno largo se toca en todo su largo, y 10 minutos más de cada lado', () => {
    const largo: Despertar[] = [{ desde: h(3, 0), hasta: h(5, 0) }];
    expect(tocar(h(3, 1), largo)).toBe(0);
    expect(tocar(h(4, 59), largo)).toBe(0);
    expect(tocar(h(5, 9), largo)).toBe(0);
    expect(tocar(h(5, 12), largo)).toBe(-1);
  });

  it('tocar adentro de uno largo lo lee, aunque el medio de uno corto que sigue quede más cerca', () => {
    // Con el margen de 60: una hora con el teléfono y el margen (2 h), y el que sigue media hora después de volver a dormirte.
    const des: Despertar[] = [{ desde: h(3, 0), hasta: h(5, 0) }, { desde: h(5, 30), hasta: h(5, 35) }];
    expect(tocar(h(4, 55), des)).toBe(0);
    expect(tocar(h(4, 59), des)).toBe(0);
    expect(tocar(h(5, 32), des)).toBe(1);
    // Entre los dos, el más cercano de los que se ven.
    expect(tocar(h(5, 4), des)).toBe(0);
    expect(tocar(h(5, 24), des)).toBe(1);
  });
});

describe('dejasteElTelefono', () => {
  // Una noche estimada con un margen: la última actividad, `margen` minutos antes de dormirte a las 00:30.
  const iso = (m: number) => new Date(Date.UTC(2026, 10, 27, 21) + m * 60_000).toISOString();
  const estimadaCon = (margen: number) => ({ dormirse: iso(h(0, 30)), quieto: { desde: iso(h(0, 30) - margen) } });
  // Como lo arma la regla: de agarrar el teléfono a lo usado más el margen, o 5 en un toque de hasta 5 minutos.
  const despertar = (desde: number, usado: number, margen: number): Despertar => ({ desde, hasta: desde + usado + (usado <= 5 ? Math.min(5, margen) : margen) });

  it('con el margen de la noche: lo usado, en un toque corto y en uno largo, y con margen 0', () => {
    for (const margen of [0, 15, 30, 60]) {
      for (const usado of [1, 5, 6, 20, 60]) {
        expect(dejasteElTelefono(despertar(h(3, 0), usado, margen), margen, estimadaCon(margen))).toBe(h(3, 0) + usado);
      }
    }
  });

  it('una noche confirmada con el margen de 15, después de cambiarlo a 30 o a 0: sigue siendo la hora en que lo dejaste', () => {
    const d = despertar(h(3, 0), 20, 15);
    expect(dejasteElTelefono(d, 30, estimadaCon(15))).toBe(h(3, 20));
    expect(dejasteElTelefono(d, 0, estimadaCon(15))).toBe(h(3, 20));
    expect(dejasteElTelefono(despertar(h(3, 0), 2, 15), 60, estimadaCon(15))).toBe(h(3, 2));
  });

  it('sin la ventana guardada, con el margen de ahora; nunca antes de agarrarlo', () => {
    expect(dejasteElTelefono(despertar(h(3, 0), 20, 30), 30)).toBe(h(3, 20));
    // Recortado por el final de la noche (corregiste la hora): no antes de «Te despertaste».
    expect(dejasteElTelefono({ desde: h(3, 0), hasta: h(3, 4) }, 15, estimadaCon(15))).toBe(h(3, 0));
  });

  it('de madrugada se restó un cuarto de hora más: sigue siendo la hora en que lo dejaste', () => {
    for (const margen of [0, 15, 30]) {
      for (const usado of [1, 6, 20]) {
        const d = despertar(h(5, 0), usado, margen);
        const madrugada: Despertar = { ...d, hasta: d.hasta + (usado <= 5 ? 0 : 15), madrugada: true };
        expect(dejasteElTelefono(madrugada, margen, estimadaCon(margen))).toBe(h(5, 0) + usado);
      }
    }
  });
});
