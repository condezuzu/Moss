import { describe, expect, it } from '@jest/globals';

import { consejoDelDia, consejosUtiles, type EntradaDelConsejo } from './consejoDelDia';
import { sumarDias, type ClaveDia } from './fechas';
import type { Noche } from './sueno';

const HOY = '2026-12-14';
const atras = (n: number) => sumarDias(HOY, -n);
const dias = (n: number): Set<ClaveDia> => new Set(Array.from({ length: n }, (_, i) => atras(i)));

/** Una noche de un reloj: a dormir 23:30 (330) y despierta a las 7:30 (810). */
function noche(clave: ClaveDia, cambios: Partial<Noche> = {}): Noche {
  return {
    clave, fuente: { id: 'reloj', nombre: 'Apple Watch', tipo: 'reloj' }, conEtapas: true, dormirse: 330, despertar: 810,
    enCama: null, dormido: 465, despierto: 15, despertares: 1, etapas: { nucleo: 300, profundo: 60, rem: 105, sinEtapa: 0 },
    siestas: 0, tramos: [], intervalos: [],
    confianza: { duracion: 'alta', horario: 'alta', despertares: 'alta', etapas: 'alta', enCama: null },
    ...cambios,
  };
}
const semanas = (n: number, cambios: (i: number) => Partial<Noche> = () => ({})) => Array.from({ length: n }, (_, i) => noche(atras(i), cambios(i)));

const base: EntradaDelConsejo = {
  hoy: HOY, diasAnotados: dias(30), demoras: [], noches: semanas(14), necesidad: 480, pesadas: [HOY],
  objetivo: 'bajar', sexo: 'm', edad: 35, tca: false, callarElPeso: false,
};

describe('consejosUtiles', () => {
  it('con todo en orden, ninguno: no hay relleno', () => {
    expect(consejosUtiles(base)).toEqual([]);
    expect(consejoDelDia(base)).toBeNull();
  });

  describe('la comida', () => {
    it('recién empiezas: guardar la más repetida, solo las dos primeras semanas', () => {
      expect(consejosUtiles({ ...base, diasAnotados: dias(2) })).toContain('guardarLaMasRepetida');
      expect(consejosUtiles({ ...base, diasAnotados: new Set([atras(20), atras(21)]) })).not.toContain('guardarLaMasRepetida');
    });
    it('anotabas y llevas dos días sin nada: volver sin completar', () => {
      const anotados = new Set([...dias(30)].filter((d) => d < atras(2)));
      expect(consejosUtiles({ ...base, diasAnotados: anotados })).toContain('volverSinCompletar');
    });
    it('después de dos semanas sin nada, ya no es volver', () => {
      const anotados = new Set([...dias(40)].filter((d) => d < atras(15)));
      expect(consejosUtiles({ ...base, diasAnotados: anotados })).not.toContain('volverSinCompletar');
    });
    it('con algo hoy, ya volviste', () => {
      const anotados = new Set([...dias(30)].filter((d) => d < atras(2) || d === HOY));
      expect(consejosUtiles({ ...base, diasAnotados: anotados })).not.toContain('volverSinCompletar');
    });
    it('casi todo guardado horas después: anotar al terminar', () => {
      // Quien anota todo de noche: el desayuno, el almuerzo y la merienda tarde; la cena, a tiempo.
      expect(consejosUtiles({ ...base, demoras: [200, 240, 300, 10, 400, 190, 300, 5] })).toContain('anotarAlTerminar');
      expect(consejosUtiles({ ...base, demoras: [200, 240, 30, 20, 190, 30] })).not.toContain('anotarAlTerminar');
      expect(consejosUtiles({ ...base, demoras: [200, 240, 300] })).not.toContain('anotarAlTerminar');
    });
    it('con un trastorno de la alimentación, nada de anotar', () => {
      expect(consejosUtiles({ ...base, tca: true, diasAnotados: dias(1), demoras: [300, 300, 300, 300, 300, 300] })).toEqual([]);
    });
  });

  describe('el sueño', () => {
    it('tarda en dormirse tres noches de la semana: acostarte con sueño', () => {
      const noches = semanas(14, (i) => (i < 3 ? { enCama: { desde: 270, hasta: 820, minutos: 550, fuente: { id: 'reloj', nombre: 'Apple Watch', tipo: 'reloj' } } } : {}));
      expect(consejosUtiles({ ...base, noches })).toContain('acostarteConSueno');
      expect(consejosUtiles({ ...base, noches, edad: 70 })).not.toContain('acostarteConSueno');
      // El «En cama» del iPhone (cuando lo dejaste) no dice cuándo te acostaste.
      const delIphone = noches.map((n) => ({ ...n, confianza: { ...n.confianza, enCama: 'baja' as const } }));
      expect(consejosUtiles({ ...base, noches: delIphone })).not.toContain('acostarteConSueno');
    });
    it('mucho rato despierto o varios despertares: no mirar la hora', () => {
      expect(consejosUtiles({ ...base, noches: semanas(14, (i) => (i < 3 ? { despierto: 45 } : {})) })).toContain('noMirarLaHora');
      expect(consejosUtiles({ ...base, noches: semanas(14, (i) => (i < 2 ? { despierto: 45 } : {})) })).not.toContain('noMirarLaHora');
      const pocoFiable = semanas(14, (i) => (i < 3 ? { despertares: 4, confianza: { duracion: 'alta', horario: 'alta', despertares: 'baja', etapas: null, enCama: null } } : {}));
      expect(consejosUtiles({ ...base, noches: pocoFiable })).not.toContain('noMirarLaHora');
    });
    it('las noches de Moss no dicen lo despierto', () => {
      const moss = { origen: 'estimada', confianza: 'media', rango: null } as unknown as Noche['moss'];
      expect(consejosUtiles({ ...base, noches: semanas(14, () => ({ despierto: 45, moss })) })).not.toContain('noMirarLaHora');
    });
    it('la hora de despertarte varía más de una hora: la misma hora', () => {
      const noches = semanas(14, (i) => ({ despertar: i % 2 ? 720 : 900, dormirse: i % 2 ? 270 : 390 }));
      expect(consejosUtiles({ ...base, noches })).toContain('mismaHora');
    });
    it('calidad baja tres noches por semana, tres semanas: consultarlo', () => {
      const corta = { dormido: 250, despierto: 70, despertares: 4 };
      const noches = semanas(21, (i) => (i % 7 < 3 ? corta : {}));
      expect(consejosUtiles({ ...base, noches })).toContain('consultar');
      expect(consejosUtiles({ ...base, noches: semanas(21, (i) => (i < 7 && i % 7 < 3 ? corta : {})) })).not.toContain('consultar');
    });
  });

  describe('el peso', () => {
    const sinPesarte = { ...base, pesadas: [atras(9)] };
    it('con un objetivo y sin pesarte hace una semana: pesarte al despertar', () => expect(consejosUtiles(sinPesarte)).toContain('pesarteAlDespertar'));
    it('manteniendo, no', () => expect(consejosUtiles({ ...sinPesarte, objetivo: 'mantener' })).not.toContain('pesarteAlDespertar'));
    it('nunca con un trastorno, en el embarazo, con menos de 18 ni a mujeres de 18 a 22', () => {
      expect(consejosUtiles({ ...sinPesarte, tca: true })).not.toContain('pesarteAlDespertar');
      expect(consejosUtiles({ ...sinPesarte, callarElPeso: true })).not.toContain('pesarteAlDespertar');
      expect(consejosUtiles({ ...sinPesarte, edad: 17 })).not.toContain('pesarteAlDespertar');
      expect(consejosUtiles({ ...sinPesarte, sexo: 'f', edad: 21 })).not.toContain('pesarteAlDespertar');
      expect(consejosUtiles({ ...sinPesarte, sexo: 'f', edad: 23 })).toContain('pesarteAlDespertar');
    });
  });
});

describe('consejoDelDia', () => {
  const varios = { ...base, diasAnotados: dias(2), pesadas: [atras(9)] };
  it('con varios, rota de un día al otro y no repite al siguiente', () => {
    const elegidos = [0, 1, 2, 3].map((n) => consejoDelDia({ ...varios, hoy: sumarDias(HOY, n), diasAnotados: new Set([sumarDias(HOY, n)]) }));
    for (let i = 1; i < elegidos.length; i++) expect(elegidos[i]).not.toBe(elegidos[i - 1]);
  });
  it('con uno solo, dos días sí y el tercero descansa', () => {
    const uno = { ...base, pesadas: [atras(30)] };
    const dias3 = [0, 1, 2].map((n) => consejoDelDia({ ...uno, hoy: sumarDias(HOY, n) }));
    expect(dias3.filter((x) => x === 'pesarteAlDespertar')).toHaveLength(2);
    expect(dias3.filter((x) => x === null)).toHaveLength(1);
  });
  it('el mismo todo el día, aunque lleguen otros; si deja de aplicar, se va sin que entre otro', () => {
    expect(consejoDelDia({ ...varios, demoras: [300, 300, 300, 300, 300, 300] }, 'pesarteAlDespertar')).toBe('pesarteAlDespertar');
    expect(consejoDelDia({ ...varios, pesadas: [HOY] }, 'pesarteAlDespertar')).toBeNull();
  });
});
