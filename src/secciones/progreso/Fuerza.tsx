// Progreso › Fuerza con Ascent vinculada, rehecha el 2/12/2026 con lo que pediste: arriba tus metas (cada una con su
// anillo, lo que sigue y el plan completo), después tus músculos con las sugerencias de la semana, tus últimas semanas
// (con los kilos que mueves), tu año y, abajo de todo, los músculos fatigados. Lo demás (lo de hoy, tus ejercicios, los
// estancados y tu rutina) va chico, en «Más de tu entrenamiento». La sección de Ascent ya no se abre desde acá. Los
// textos recomiendan, no mandan; lo que se muestra y cuándo, en vistaDeFuerza.ts y en ascent/vista.ts.

import * as Haptics from 'expo-haptics';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Estado } from '@/almacen/almacen';
import { useAscent } from '@/almacen/ascent';
import { DEUDA_QUE_SE_NOMBRA, esALaUna, horasDeSueno } from '@/dominio/avisos';
import { minutosEnElDia } from '@/dominio/fechas';
import { horaDeReloj, suenoDelDia } from '@/recordatorios/programar';
import { plural, t } from '@/textos';
import { colores, letras } from '@/tema';
import { C } from '../ascent/colores';
import { enFrase, nombreDelEjercicio } from '../ascent/palabras';
import { Nota, Parte } from '../ascent/piezas';
import { useAhora } from '../ascent/titularDeHoy';
import { Estancados, Fatigados, Metas, ParaEstaSemana, ParaHoy, PorQue, Rutina, TuAnio, TusMusculos, useTusMusculos } from '../ascent/Vinculada';
import { calcularHoy, calcularTodo, type Hoy, type TusMusculos as DeTusMusculos } from '../ascent/vista';
import { Icono } from '../comida/comunes';
import { duracion, numero, sistemaDe, useEstado, useNumeros } from '../comida/datos';
import { lineasDeHoy, textoDeComerAntes } from '../comida/entreno';
import { usePersona, useSueno } from '../ganchos';
import { Barras, Carril } from '../graficos/Graficos';
import { HojaModal } from '../HojaModal';
import { Aparece } from '../tarjetas';
import { calcularFuerza, type ClaveDeCarril, type EjercicioDeFuerza, type HoyDeFuerza, type SemanasDeFuerza, type VistaDeFuerza } from './vistaDeFuerza';
import { BORDE_DE_TARJETA, CarrilConNombre, Cierre, COLOR_DEL_CARRIL, EjeDeSemanas, Frase, MINIMO_DEL_CARRIL, RELLENO_DE_TARJETA, Tarjeta } from './piezasDeFuerza';
import { unidades, type U } from './unidades';

const ALTO_DEL_CARRIL = 44;
const CHISPA = { ancho: 96, alto: 40 };
/** Con menos que esto de cambio, los kilos se mueven «lo mismo» que el mes anterior. */
const CASI_IGUAL = 0.05;

/** Cuánto cambió el peso: «2,1 kg». */
const kilos = (kg: number, u: U) => `${numero(u.enUnidad(Math.abs(kg)), 1)} ${u.unidad}`;
/** Los kilos movidos, redondos: «8.450 kg». */
const movidos = (kg: number, u: U) => `${numero(Math.round(u.enUnidad(kg)))} ${u.unidad}`;

function textoDeHoy({ linea: l }: HoyDeFuerza, numeros: boolean): string {
  const comida = t(`comida.comidas.${l.comida}`).toLowerCase();
  if (l.clase === 'comerAntes') return textoDeComerAntes(l.idea);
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

/**
 * Ya entrenaste: tu hora de acostarte de esta noche, la de los avisos (no se mueve por haber entrenado). Con deuda, que
 * acostarte a tu hora puede ayudarte a recuperarte. Sin noches, o pasada esa hora, nada.
 */
function camaDeEstaNoche(e: Estado, ahora: Date): string | null {
  const s = suenoDelDia(e);
  const acostarse = s ? horasDeSueno(e.hoy, s).acostarse : null;
  if (acostarse === null || minutosEnElDia(ahora, e.hoy) >= acostarse) return null;
  const clave = (s?.deuda ?? 0) >= DEUDA_QUE_SE_NOMBRA ? 'camaConDeuda' : 'cama';
  return t(`fuerza.hoy.${clave}${esALaUna(acostarse) ? 'ALaUna' : ''}`, { hora: horaDeReloj(acostarse) });
}

/** La frase de las últimas semanas: los kilos que mueves contra el mes anterior y, si se sabe, cómo va el peso. */
function fraseDe(s: SemanasDeFuerza, u: U): [string | null, string | null] {
  const peso = s.peso.estado === 'noSeSabe' ? null : t(`fuerza.semanas.soloPeso.${s.peso.estado}`, { kg: s.peso.kg === null ? '' : kilos(s.peso.kg, u) });
  const { ahora, cambio } = s.kilos;
  if (ahora === null) return [peso, null];
  const kg = movidos(ahora, u);
  const frase = cambio === null ? t('fuerza.semanas.kilos.solo', { kg })
    : Math.abs(cambio) < CASI_IGUAL ? t('fuerza.semanas.kilos.igual', { kg })
    : t(cambio > 0 ? 'fuerza.semanas.kilos.mas' : 'fuerza.semanas.kilos.menos', { kg, p: Math.round(Math.abs(cambio) * 100) });
  return [frase, peso];
}

export function Fuerza({ ancho, visible }: { ancho: number; visible: boolean }) {
  const ahora = useAhora();
  const e = useEstado();
  const d = useAscent();
  const sueno = useSueno();
  const persona = usePersona();
  // Las cuentas se rehacen solo a la vista: si no, anotar comida en otra sección las esperaba. Y al desvincular queda lo
  // último mientras el panel se va.
  const datos = useMemo(() => ({ e, d, sueno, persona, ahora }), [e, d, sueno, persona, ahora]);
  const [usados, setUsados] = useState(datos);
  if (visible && d.vinculo.vinculada && usados !== datos) setUsados(datos);
  const h = useMemo(() => calcularHoy(usados), [usados]);
  const v = useMemo(() => calcularFuerza(h, { ...usados, lineas: lineasDeHoy(usados.e, usados.ahora).values() }), [h, usados]);
  const todo = useMemo(() => calcularTodo(h, usados), [h, usados]);
  // Con la sesión de hoy hecha, aunque lo de comer después ya no esté (anotaste la cena, o pasaron las 4 horas).
  const cama = useMemo(() => (h.sesion?.como === 'hecha' ? camaDeEstaNoche(usados.e, usados.ahora) : null), [h, usados]);
  const tm = useTusMusculos(h);
  const sistema = sistemaDe(usados.e);
  const u = useMemo(() => unidades(sistema), [sistema]);
  const dentro = ancho - 2 * (RELLENO_DE_TARJETA + BORDE_DE_TARJETA);
  const [mas, setMas] = useState(false);
  if (!tm) return null;
  return (
    <>
      <Bloque><Metas todo={todo} tm={tm} hoy={h.hoy} estilo={st.dentro} /></Bloque>
      <Bloque>
        <Parte titulo={t('ascent.tus.titulo')} estilo={st.dentro}>
          <TusMusculos tm={tm} debajo={<ParaEstaSemana tm={tm} />} />
        </Parte>
      </Bloque>
      <Semanas v={v} u={u} ancho={dentro} visible={visible} />
      <Bloque><TuAnio h={h} todo={todo} estilo={st.dentro} /></Bloque>
      <Bloque><Fatigados tm={tm} estilo={st.dentro} /></Bloque>
      {/* Lo que no va a la vista: lo de hoy, tus ejercicios, los estancados y tu rutina, en una hoja aparte. */}
      <Pressable
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setMas(true);
        }}
        style={({ pressed }) => [st.mas, pressed && st.apretado]}
        accessibilityRole="button"
      >
        <View style={st.crece}>
          <Text style={st.masTexto}>{t('fuerza.mas.titulo')}</Text>
          <Text style={st.masBajada}>{t('fuerza.mas.texto')}</Text>
        </View>
        <Icono nombre="chevron.right" tam={14} color="rgba(239, 230, 207, 0.64)" peso="semibold" />
      </Pressable>
      <HojaModal abierta={mas} titulo={t('fuerza.mas.titulo')} alCerrar={() => setMas(false)}>
        <MasDeTuEntrenamiento v={v} h={h} tm={tm} todo={todo} cama={cama} visible={visible && mas} />
      </HojaModal>
    </>
  );
}

/** Una parte de Fuerza en su tarjeta opaca: el cuerpo de tu rango no se ve debajo del texto. */
const Bloque = ({ children }: { children: ReactNode }) => <Aparece style={st.bloque}>{children}</Aparece>;

function MasDeTuEntrenamiento({ v, h, tm, todo, cama, visible }: { v: VistaDeFuerza; h: Hoy; tm: DeTusMusculos; todo: ReturnType<typeof calcularTodo>; cama: string | null; visible: boolean }) {
  const numeros = useNumeros();
  return (
    <View style={st.hoja}>
      {v.hoy ? (
        <Parte titulo={t('fuerza.hoy.titulo')} estilo={st.enHojaPrimera}>
          <Text style={st.hoyTitulo}>{tituloDeHoy(v.hoy)}</Text>
          <Text style={st.hoyTexto}>{textoDeHoy(v.hoy, numeros)}</Text>
          {cama && <Aparece><Text style={st.hoyTexto}>{cama}</Text></Aparece>}
        </Parte>
      ) : cama ? (
        <Parte titulo={t('fuerza.hoy.titulo')} estilo={st.enHojaPrimera}>
          <Text style={st.hoyTitulo}>{t('fuerza.hoy.despuesSinNombre')}</Text>
          <Aparece><Text style={st.hoyTexto}>{cama}</Text></Aparece>
        </Parte>
      ) : v.consejoDeHoy && (
        <Parte titulo={t('fuerza.hoy.titulo')} estilo={st.enHojaPrimera}><Text style={st.hoyTexto}>{t('fuerza.hoy.consejo')}</Text></Parte>
      )}
      <View style={st.enHoja}><ParaHoy h={h} tm={tm} /></View>
      {v.ejercicios && <Ejercicios lista={v.ejercicios} visible={visible} />}
      {todo.estancados.length > 0 && <PorQue todo={todo} />}
      <Estancados todo={todo} />
      <Rutina nota={tm.nota} />
    </View>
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
    const ultimo = [...serie].reverse().find((x) => x !== null);
    if (ultimo == null) return '';
    return clave === 'peso' ? `${u.peso(ultimo)} ${u.unidad}` : clave === 'kilos' ? movidos(ultimo, u) : duracion(Math.round(ultimo / 5) * 5);
  };
  const [frase, cierre] = fraseDe(s, u);
  const conKilos = s.carriles.some((c) => c.clave === 'kilos');
  return (
    <>
      <Bloque>
        <Parte titulo={t('fuerza.semanas.titulo')} estilo={st.dentro}>
          {frase && <Frase>{frase}</Frase>}
          {cierre && <Cierre>{cierre}</Cierre>}
          <View style={st.carriles}>
            {s.carriles.map((c) => c.clave === 'kilos' ? (
              // Los kilos van en barras: cada semana es una suma, no un punto de una línea.
              <View key={c.clave} style={st.carril} accessible accessibilityLabel={`${t('fuerza.semanas.carriles.kilos')}: ${valor(c.clave, c.serie)}`}>
                <View style={st.carrilCab}>
                  <View style={st.carrilNombre}>
                    <View style={[st.muestra, { backgroundColor: COLOR_DEL_CARRIL.kilos }]} />
                    <Text style={st.carrilTexto}>{t('fuerza.semanas.carriles.kilos')}</Text>
                  </View>
                  <Text style={st.carrilValor}>{valor(c.clave, c.serie)}</Text>
                </View>
                <Barras valores={c.serie} ancho={ancho} alto={ALTO_DEL_CARRIL} color={COLOR_DEL_CARRIL.kilos} />
              </View>
            ) : (
              <CarrilConNombre
                key={c.clave} nombre={t(`fuerza.semanas.carriles.${c.clave}`)} valor={valor(c.clave, c.serie)} serie={c.serie}
                color={COLOR_DEL_CARRIL[c.clave]} minimo={MINIMO_DEL_CARRIL[c.clave]} ancho={ancho} alto={ALTO_DEL_CARRIL} visible={visible}
              />
            ))}
            <EjeDeSemanas desde={plural('fuerza.semanas.hace', s.carriles[0].serie.length - 1)} hasta={t('fuerza.semanas.ahora')} />
          </View>
          {conKilos && <Nota>{t('fuerza.semanas.kilos.que')}</Nota>}
        </Parte>
      </Bloque>
      {consejo && <Consejo rotulo={t(`fuerza.semanas.carriles.${v.falta === 'fuerza' ? 'kilos' : 'peso'}`)} texto={consejo} />}
    </>
  );
}

/** El % por mes con un decimal si hace falta («0,5», «2»); con signo para un rango que cruza el cero. */
const porMes = (v: number) => numero(Math.round(Math.abs(v) * 10) / 10, Math.round(Math.abs(v) * 10) % 10 ? 1 : 0);
const conSigno = (v: number) => (porMes(v) === '0' ? '0' : `${v > 0 ? '+' : '−'}${porMes(v)}`);

/**
 * Cómo viene un ejercicio: cuánto sube por mes con su rango y, si se frena, eso; sin rango, su estado. Manda el estado
 * (estadoDelEjercicio): «Baja» pide más seguridad que el rango solo, así que con otro estado va el rango con signo.
 * «Se está frenando», solo si todavía sube: quieto o bajando, ya se ve.
 */
function ritmoDe(x: EjercicioDeFuerza): string {
  const estado = t(`fuerza.estados.${x.estado}`);
  const [a, b] = x.ritmo ?? [0, 0];
  const ritmo = !x.ritmo || (conSigno(a) === '0' && conSigno(b) === '0') ? estado
    : x.estado === 'sube' && porMes(a) !== '0' && a > 0 ? t('fuerza.ejercicios.sube', { a: porMes(a), b: porMes(b) })
    : x.estado === 'baja' && porMes(b) !== '0' && b < 0 ? t('fuerza.ejercicios.baja', { a: porMes(b), b: porMes(a) })
    : t('fuerza.ejercicios.entre', { estado, a: conSigno(a), b: conSigno(b) });
  return x.frena && x.estado === 'sube' ? t('fuerza.ejercicios.frena', { ritmo }) : ritmo;
}

function Ejercicios({ lista, visible }: { lista: EjercicioDeFuerza[]; visible: boolean }) {
  return (
    <Parte titulo={t('fuerza.ejercicios.titulo')} derecha={t('fuerza.ejercicios.ventana')} estilo={st.enHoja}>
      {!lista.length && <Text style={st.hoyTexto}>{t('fuerza.ejercicios.todavia')}</Text>}
      {lista.map((x, i) => {
        const nombre = nombreDelEjercicio(x.e);
        const estado = ritmoDe(x);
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
    </Parte>
  );
}

const st = StyleSheet.create({
  bloque: { marginTop: 12, padding: RELLENO_DE_TARJETA, borderRadius: 20, borderWidth: BORDE_DE_TARJETA, borderColor: 'rgba(62, 70, 89, 0.62)', backgroundColor: '#0a0c12' },
  // Las partes de la sección de Ascent cuelgan de una línea de borde a borde: en la tarjeta, sin ella.
  dentro: { marginTop: 0, marginHorizontal: 0, paddingTop: 0, paddingHorizontal: 0, borderTopWidth: 0 },
  enHoja: { marginHorizontal: 0, paddingHorizontal: 0 },
  enHojaPrimera: { marginTop: 0, marginHorizontal: 0, paddingTop: 0, paddingHorizontal: 0, borderTopWidth: 0 },
  hoja: { paddingBottom: 24 },
  hoyTitulo: { marginTop: 8, fontFamily: letras.textoMedio, fontSize: 17, lineHeight: 22, color: C.tinta },
  hoyTexto: { marginTop: 6, fontFamily: letras.texto, fontSize: 14.5, lineHeight: 20.5, color: C.sub },
  carriles: { gap: 10, marginTop: 10 },
  carril: { gap: 4 },
  carrilCab: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  carrilNombre: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  muestra: { width: 14, height: 3, borderRadius: 2 },
  carrilTexto: { fontFamily: letras.texto, fontSize: 14, lineHeight: 18, color: 'rgba(239, 230, 207, 0.78)' },
  carrilValor: { fontFamily: letras.numero, fontSize: 15, lineHeight: 19, color: colores.cifra, fontVariant: ['tabular-nums'] },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  filaSigue: { borderTopWidth: 1, borderTopColor: 'rgba(239, 230, 207, 0.08)' },
  filaTextos: { flex: 1, gap: 3 },
  filaNombre: { fontFamily: letras.texto, fontSize: 16, lineHeight: 21, color: colores.pergamino },
  filaEstado: { fontFamily: letras.texto, fontSize: 14, lineHeight: 17, color: 'rgba(239, 230, 207, 0.78)' },
  mas: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, marginTop: 12, paddingVertical: 12, paddingHorizontal: 16,
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(62, 70, 89, 0.62)', backgroundColor: '#0a0c12',
  },
  crece: { flex: 1, minWidth: 0 },
  masTexto: { fontFamily: letras.texto, fontSize: 16, lineHeight: 20, color: colores.pergamino },
  masBajada: { marginTop: 2, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17, color: C.sub },
  apretado: { opacity: 0.7 },
});

