// Progreso › Fuerza con Ascent vinculada (galería 69): lo de hoy, tus últimas semanas, tus ejercicios y abrir Ascent. Lo
// que hay que cambiar del entrenamiento va en Ascent. Los textos recomiendan, no mandan; lo que se muestra y cuándo, en
// vistaDeFuerza.ts. Donde falta un dato va un consejo.

import * as Haptics from 'expo-haptics';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAscent } from '@/almacen/ascent';
import { SNACK_PREVIO } from '@/dominio/alrededorDelEntreno';
import { SEMANAS_DE_LA_COMPARACION } from '@/dominio/ultimasSemanas';
import { abrirLaAppDeAscent } from '@/lib/ascent';
import { horaDeReloj } from '@/recordatorios/programar';
import { plural, t } from '@/textos';
import { colores, letras } from '@/tema';
import { abrirAscent } from '../ascent/abrir';
import { MarcaChica } from '../ascent/MarcaChica';
import { enFrase, nombreDelEjercicio } from '../ascent/palabras';
import { useAhora } from '../ascent/titularDeHoy';
import { calcularHoy } from '../ascent/vista';
import { Icono } from '../comida/comunes';
import { duracion, numero, sistemaDe, useEstado, useNumeros } from '../comida/datos';
import { lineasDeHoy } from '../comida/entreno';
import { usePersona, useSueno } from '../ganchos';
import { Carril } from '../graficos/Graficos';
import { Aparece } from '../tarjetas';
import { calcularFuerza, type ClaveDeCarril, type EjercicioDeFuerza, type HoyDeFuerza, type SemanasDeFuerza, type VistaDeFuerza } from './vistaDeFuerza';
import { BORDE_DE_TARJETA, CarrilConNombre, Cierre, COLOR_DEL_CARRIL, EjeDeSemanas, Frase, MINIMO_DEL_CARRIL, RELLENO_DE_TARJETA, Tarjeta } from './piezasDeFuerza';
import { unidades, type U } from './unidades';

const ALTO_DEL_CARRIL = 44;
const CHISPA = { ancho: 96, alto: 40 };

/** Cuánto cambió el peso: «2,1 kg». */
const kilos = (kg: number, u: U) => `${numero(u.enUnidad(Math.abs(kg)), 1)} ${u.unidad}`;

function textoDeHoy({ linea: l }: HoyDeFuerza, numeros: boolean): string {
  const comida = t(`comida.comidas.${l.comida}`).toLowerCase();
  if (l.clase === 'previa') return t('fuerza.hoy.previa', { comida });
  if (l.clase === 'previaLiviana') return t('fuerza.hoy.previaLiviana', { comida });
  if (l.clase === 'snackPrevio') return t('fuerza.hoy.snackPrevio', { desde: horaDeReloj(l.hora - SNACK_PREVIO[1]), hasta: horaDeReloj(l.hora - SNACK_PREVIO[0]) });
  if (l.clase === 'ayunasLarga') return t('fuerza.hoy.consejo');
  if (l.clase === 'reponer') return t('fuerza.hoy.reponer', { hora: horaDeReloj(l.hora), comida });
  if (l.clase === 'antesDeDormir') return t('fuerza.hoy.antesDeDormir');
  return numeros && l.proteina ? t('fuerza.hoy.despuesConGramos', { p: l.proteina, comida }) : t('fuerza.hoy.despuesSinGramos', { comida });
}

function tituloDeHoy(x: HoyDeFuerza): string {
  const sesion = x.sesion ? enFrase(x.sesion) : null;
  if (x.momento === 'despues') return sesion ? t('fuerza.hoy.despues', { sesion }) : t('fuerza.hoy.despuesSinNombre');
  const hora = horaDeReloj(x.hora);
  return sesion ? t('fuerza.hoy.antes', { sesion, hora }) : t('fuerza.hoy.antesSinNombre', { hora });
}

/** La frase de las últimas semanas y lo que sigue, si hay algo para decir. */
function fraseDe(s: SemanasDeFuerza, u: U): [string, string | null] {
  if (s.fuerza === 'baja') {
    const { kg = null, minutos = null } = s.coincide ?? {};
    const datos = { n: SEMANAS_DE_LA_COMPARACION, kg: kg === null ? '' : kilos(kg, u), min: minutos === null ? '' : duracion(Math.round(minutos / 5) * 5) };
    const cual = kg !== null && minutos !== null ? 'ambas' : kg !== null ? 'peso' : minutos !== null ? 'sueno' : 'nada';
    return [t('fuerza.semanas.fuerzaBaja'), t(`fuerza.semanas.coincide.${cual}`, datos)];
  }
  const cierre = s.cierre && t(`fuerza.semanas.cierres.${s.cierre}`);
  const kg = s.peso.kg === null ? '' : kilos(s.peso.kg, u);
  const p = s.peso.estado;
  if (s.fuerza === 'noSeSabe') {
    return p === 'noSeSabe' ? [t('fuerza.semanas.todavia'), t('fuerza.semanas.todaviaTexto')] : [t(`fuerza.semanas.soloPeso.${p}`, { kg }), cierre];
  }
  return [p === 'noSeSabe' ? t(`fuerza.semanas.soloFuerza.${s.fuerza}`) : t(`fuerza.semanas.juntos.${p}.${s.fuerza}`, { kg }), cierre];
}

export function Fuerza({ ancho, visible }: { ancho: number; visible: boolean }) {
  const ahora = useAhora();
  const e = useEstado();
  const d = useAscent();
  const sueno = useSueno();
  const persona = usePersona();
  const numeros = useNumeros();
  // Las cuentas se rehacen solo a la vista: si no, anotar comida en otra sección las esperaba. Y al desvincular queda lo
  // último mientras el panel se va.
  const datos = useMemo(() => ({ e, d, sueno, persona, ahora }), [e, d, sueno, persona, ahora]);
  const [usados, setUsados] = useState(datos);
  if (visible && d.vinculo.vinculada && usados !== datos) setUsados(datos);
  const v = useMemo(() => calcularFuerza(calcularHoy(usados), { ...usados, lineas: lineasDeHoy(usados.e, usados.ahora).values() }), [usados]);
  const sistema = sistemaDe(usados.e);
  const u = useMemo(() => unidades(sistema), [sistema]);
  const dentro = ancho - 2 * (RELLENO_DE_TARJETA + BORDE_DE_TARJETA);
  return (
    <>
      {v.hoy ? (
        <Aparece key={v.hoy.momento}>
          <Tarjeta opaca rotulo={t('fuerza.hoy.titulo')}>
            <Frase>{tituloDeHoy(v.hoy)}</Frase>
            <Cierre>{textoDeHoy(v.hoy, numeros)}</Cierre>
          </Tarjeta>
        </Aparece>
      ) : v.consejoDeHoy && <Consejo rotulo={t('fuerza.hoy.titulo')} texto={t('fuerza.hoy.consejo')} />}
      <Semanas v={v} u={u} ancho={dentro} visible={visible} />
      {v.ejercicios && <Ejercicios lista={v.ejercicios} visible={visible} />}
      {/* La sección de Ascent, que baja desde arriba; y la app Ascent. */}
      <Acceso texto={t('fuerza.masDeAscent')} alTocar={abrirAscent}><Icono nombre="figure.strengthtraining.traditional" tam={19} color="#c4c2ba" /></Acceso>
      <Acceso texto={t('fuerza.enAscent')} alTocar={abrirLaAppDeAscent}><MarcaChica unida tam={28} /></Acceso>
    </>
  );
}

const Consejo = ({ rotulo, texto }: { rotulo: string; texto: string }) => (
  <Aparece>
    <Tarjeta opaca consejo rotulo={rotulo} derecha={t('fuerza.general')}>
      <Cierre fuerte>{texto}</Cierre>
    </Tarjeta>
  </Aparece>
);

function Semanas({ v, u, ancho, visible }: { v: VistaDeFuerza; u: U; ancho: number; visible: boolean }) {
  const consejo = v.falta && t(v.falta === 'fuerza' ? 'fuerza.semanas.consejoFuerza' : 'fuerza.semanas.consejoPeso');
  const s = v.semanas;
  if (!s) return consejo ? <Consejo rotulo={t('fuerza.semanas.titulo')} texto={consejo} /> : null;
  const valor = (clave: ClaveDeCarril, serie: readonly (number | null)[]) => {
    if (clave === 'fuerza') return t(`fuerza.estados.${s.fuerza}`);
    const ultimo = [...serie].reverse().find((x) => x !== null);
    if (ultimo == null) return '';
    return clave === 'peso' ? `${u.peso(ultimo)} ${u.unidad}` : duracion(Math.round(ultimo / 5) * 5);
  };
  const [frase, cierre] = fraseDe(s, u);
  return (
    <>
      <Aparece>
        <Tarjeta opaca rotulo={t('fuerza.semanas.titulo')}>
          <Frase>{frase}</Frase>
          {cierre && <Cierre>{cierre}</Cierre>}
          <View style={st.carriles}>
            {s.carriles.map((c) => (
              <CarrilConNombre
                key={c.clave} nombre={t(`fuerza.semanas.carriles.${c.clave}`)} valor={valor(c.clave, c.serie)} serie={c.serie}
                color={COLOR_DEL_CARRIL[c.clave]} minimo={MINIMO_DEL_CARRIL[c.clave]} ancho={ancho} alto={ALTO_DEL_CARRIL} visible={visible}
              />
            ))}
            <EjeDeSemanas desde={plural('fuerza.semanas.hace', s.carriles[0].serie.length - 1)} hasta={t('fuerza.semanas.ahora')} />
          </View>
        </Tarjeta>
      </Aparece>
      {consejo && <Consejo rotulo={t(`fuerza.semanas.carriles.${v.falta!}`)} texto={consejo} />}
    </>
  );
}

function Ejercicios({ lista, visible }: { lista: EjercicioDeFuerza[]; visible: boolean }) {
  return (
    <Aparece>
      <Tarjeta opaca rotulo={t('fuerza.ejercicios.titulo')} derecha={t('fuerza.ejercicios.ventana')} estilo={st.ejercicios}>
        {!lista.length && <Cierre fuerte>{t('fuerza.ejercicios.todavia')}</Cierre>}
        {lista.map((x, i) => {
          const nombre = nombreDelEjercicio(x.e);
          const estado = t(`fuerza.estados.${x.estado}`);
          return (
            <View key={x.e.id ?? x.e.ejercicio} style={[st.fila, i > 0 && st.filaSigue]} accessible accessibilityLabel={`${nombre}: ${estado}`}>
              <View style={st.filaTextos}>
                <Text style={st.filaNombre}>{nombre}</Text>
                <Text style={st.filaEstado}>{estado}</Text>
              </View>
              {x.serie && <Carril serie={x.serie} {...CHISPA} color={COLOR_DEL_CARRIL.fuerza} minimo={MINIMO_DEL_CARRIL.fuerza} visible={visible} />}
            </View>
          );
        })}
      </Tarjeta>
    </Aparece>
  );
}

function Acceso({ texto, alTocar, children }: { texto: string; alTocar: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        alTocar();
      }}
      style={({ pressed }) => [st.ascent, pressed && st.apretado]}
      accessibilityRole="button"
    >
      <View style={st.ascentIcono}>{children}</View>
      <Text style={st.ascentTexto}>{texto}</Text>
      <Icono nombre="chevron.right" tam={14} color="rgba(239, 230, 207, 0.64)" peso="semibold" />
    </Pressable>
  );
}

const st = StyleSheet.create({
  carriles: { gap: 10, marginTop: 6 },
  ejercicios: { paddingBottom: 10 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  filaSigue: { borderTopWidth: 1, borderTopColor: 'rgba(239, 230, 207, 0.08)' },
  filaTextos: { flex: 1, gap: 3 },
  filaNombre: { fontFamily: letras.texto, fontSize: 16, lineHeight: 21, color: colores.pergamino },
  filaEstado: { fontFamily: letras.texto, fontSize: 14, lineHeight: 17, color: 'rgba(239, 230, 207, 0.78)' },
  ascent: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, marginTop: 12, paddingVertical: 10, paddingHorizontal: 16,
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(62, 70, 89, 0.62)', backgroundColor: '#0a0c12',
  },
  ascentIcono: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  apretado: { opacity: 0.7 },
  ascentTexto: { flex: 1, fontFamily: letras.texto, fontSize: 16, lineHeight: 20, color: colores.pergamino },
});
