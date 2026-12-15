// Progreso › Fuerza sin Ascent vinculada (galería 69): tres diapositivas con ejemplos de lo que se ve con las dos apps y,
// siempre debajo, cómo vincular. Se pasan con el mismo gesto que cambia de parte y de sección (partes.ts) o tocando los
// puntos. Cada dibujo se arma cuando asoma. Hablan del peso, con un ejemplo en el que baja: a quien no se le habla así del
// suyo (sinJuzgarElPeso) le queda solo cómo vincular.

import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing, FadeIn, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { irALaAppStore } from '@/lib/ascent';
import { horaDeReloj } from '@/recordatorios/programar';
import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { anunciar } from '../anuncio';
import { MarcaChica } from '../ascent/MarcaChica';
import { pedirLaHojaDeVincular } from '../Ascent';
import { useHayAscent } from '../ascent/useHayAscent';
import { vincularDesdeMoss } from '../ascent/vincularDesdeMoss';
import { Icono } from '../comida/comunes';
import { duracion, sistemaDe, useEstado } from '../comida/datos';
import { LADOS } from '../franja';
import { ENTRA_FUNDIDO, entre, SALE_FUNDIDO } from '../movimiento';
import { ACOMODA } from '../tarjetas';
import { sinJuzgarElPeso, type SerieSemanal } from './vistaDeFuerza';
import type { PartesDeProgreso } from './partes';
import { CarrilConNombre, COLOR_DEL_CARRIL, MINIMO_DEL_CARRIL } from './piezasDeFuerza';
import { unidades } from './unidades';

const DIAPOSITIVAS = ['peso', 'comer', 'influye'] as const;
type Diapositiva = (typeof DIAPOSITIVAS)[number];
const ULTIMA = DIAPOSITIVAS.length - 1;
const TODAS = (1 << DIAPOSITIVAS.length) - 1;

// Los ejemplos: ocho semanas en las que el peso baja; la fuerza se mantiene o, en la tercera, baja junto con el sueño.
const PESO: SerieSemanal = [77.1, 77, 76.8, 76.6, 76.2, 75.8, 75.4, 75];
const SE_MANTIENE: SerieSemanal = [100, 101.2, 99.4, 100.6, 99.8, 100.9, 99.9, 100.3];
const BAJA: SerieSemanal = [100, 100.6, 99.8, 100.2, 98.9, 97.2, 95.9, 94.6];
const DUERME_MENOS: SerieSemanal = [450, 453, 447, 450, 438, 427, 420, 415];
/** Desde qué parte del ancho empiezan a bajar: la cuarta semana de ocho. */
const DESDE = 0.43;

/** En un teléfono bajo, todo más chico: así se ve el botón sin bajar. */
const BAJO = 720;
const MUY_BAJO = 600;
const MARGEN_DEL_DIBUJO = 18;
/** Si responde antes, la ruedita no llega a verse. */
const LLEGA_LA_RUEDITA = FadeIn.duration(180).delay(400).reduceMotion(ReduceMotion.Never);
const SUAVE = Easing.bezier(0.2, 0.7, 0.2, 1);

/** Cuántas hay: ninguna si no se le habla así del peso. */
export const useCuantasDiapositivas = () => (sinJuzgarElPeso(useEstado()) ? 0 : DIAPOSITIVAS.length);

export function Diapositivas({ ancho, partes }: { ancho: number; partes: PartesDeProgreso }) {
  const hay = useCuantasDiapositivas() > 0;
  const { height } = useWindowDimensions();
  const bajo = height < BAJO;
  const { diapositiva, parte } = partes;
  // Cuáles asoman, en bits: cada dibujo se arma cuando ya se ve bastante (primero los bits) y se desarma recién cuando
  // salió del todo (los que siguen). Entre medio queda como estaba.
  const [asoman, setAsoman] = useState(0);
  const actualizar = (bits: number) => setAsoman((x) => (x & ~(bits >> DIAPOSITIVAS.length)) | (bits & TODAS));
  useAnimatedReaction(
    () => DIAPOSITIVAS.reduce((bits, _, i) => {
      const lejos = Math.abs(diapositiva.get() - i) + 1 - entre(parte.get(), 0, 1);
      return bits | (lejos < 0.7 ? 1 << i : lejos >= 1 ? 1 << (i + DIAPOSITIVAS.length) : 0);
    }, 0),
    (ahora, antes) => {
      if (ahora !== antes) scheduleOnRN(actualizar, ahora);
    },
  );
  // Pedir el código puede tardar, con mala red: la ruedita dice que el toque llegó.
  const [vinculando, setVinculando] = useState(false);
  // Con Ascent en este iPhone, conseguirla sobra.
  const instalada = useHayAscent();
  const [cual, setCual] = useState(0);
  useAnimatedReaction(
    () => entre(Math.round(diapositiva.get()), 0, ULTIMA),
    (ahora, antes) => {
      if (ahora !== antes) scheduleOnRN(setCual, ahora);
    },
  );
  const riel = useAnimatedStyle(() => ({ transform: [{ translateX: -diapositiva.get() * ancho }] }));
  // Lo que se acomoda cuando «¿No tienes Ascent?» entra o sale, con su movimiento.
  const que = (
    <Animated.View layout={ACOMODA} style={[st.que, bajo && st.queAbajo]}>
      <MarcaChica tam={28} />
      <Text style={st.queTexto}>{t('fuerza.diapositivas.que')}</Text>
    </Animated.View>
  );
  return (
    <>
      {hay ? (
        <>
          <Animated.View layout={ACOMODA} style={[st.ventana, { width: ancho }]}>
            <Animated.View style={[st.riel, { width: ancho * DIAPOSITIVAS.length }, riel]}>
              {DIAPOSITIVAS.map((x, i) => (
                <View
                  key={x}
                  style={[st.diapositiva, { width: ancho }]}
                  accessibilityElementsHidden={i !== cual}
                  importantForAccessibility={i === cual ? 'auto' : 'no-hide-descendants'}
                >
                  <View style={[st.dibujo, bajo && st.dibujoBajo]}>
                    <Text style={st.ejemplo}>{t('fuerza.diapositivas.ejemplo')}</Text>
                    <Dibujo cual={x} ancho={ancho - 2 * (LADOS + MARGEN_DEL_DIBUJO + 1)} alto={height} visible={!!(asoman & (1 << i))} />
                  </View>
                  <Text style={[st.titulo, bajo && st.tituloBajo]} accessibilityRole="header">{t(`fuerza.diapositivas.${x}.titulo`)}</Text>
                  <Text style={st.texto}>{t(`fuerza.diapositivas.${x}.texto`)}</Text>
                </View>
              ))}
            </Animated.View>
          </Animated.View>
          <Animated.View layout={ACOMODA}>
            <Puntos cual={cual} partes={partes} />
          </Animated.View>
        </>
      ) : <View style={st.aire} />}
      {(!bajo || !hay) && que}
      <Animated.View layout={ACOMODA}>
        <Pressable
          onPress={() => {
            if (vinculando) return;
            Haptics.selectionAsync().catch(() => {});
            setVinculando(true);
            vincularDesdeMoss(pedirLaHojaDeVincular).catch(() => {}).finally(() => setVinculando(false));
          }}
          style={({ pressed }) => [st.boton, pressed && st.botonApretado]}
          accessibilityRole="button"
          accessibilityState={{ busy: vinculando }}
        >
          <Text style={st.botonTexto}>{t('ascent.vincular')}</Text>
          {vinculando && (
            <Animated.View entering={LLEGA_LA_RUEDITA} exiting={SALE_FUNDIDO} style={st.ruedita} pointerEvents="none">
              <ActivityIndicator size="small" color={colores.tinta} />
            </Animated.View>
          )}
        </Pressable>
      </Animated.View>
      {instalada === false && (
        <Animated.View entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO}>
          <Pressable onPress={irALaAppStore} style={({ pressed }) => [st.conseguir, pressed && st.apretado]} accessibilityRole="link">
            <Text style={st.conseguirTexto}>{t('ascent.conseguir')}</Text>
          </Pressable>
        </Animated.View>
      )}
      {hay ? bajo && que : <View style={st.aire} />}
    </>
  );
}

function Dibujo({ cual, ancho, alto, visible }: { cual: Diapositiva; ancho: number; alto: number; visible: boolean }) {
  const sistema = sistemaDe(useEstado());
  const altoDelCarril = alto < MUY_BAJO ? 24 : alto < BAJO ? 34 : 72;
  const comun = { ancho, alto: altoDelCarril, visible };
  const separados = { gap: alto < BAJO ? 8 : 14 };
  if (cual === 'comer') return <TuDia bajo={alto < BAJO} visible={visible} />;
  if (cual === 'peso') {
    const u = unidades(sistema);
    return (
      <View style={separados}>
        <CarrilConNombre nombre={t('fuerza.semanas.carriles.peso')} valor={`${u.peso(75)} ${u.unidad}`} serie={PESO} color={COLOR_DEL_CARRIL.peso} minimo={MINIMO_DEL_CARRIL.peso} {...comun} />
        <CarrilConNombre nombre={t('fuerza.semanas.carriles.fuerza')} valor={t('fuerza.estados.seMantiene')} serie={SE_MANTIENE} color={COLOR_DEL_CARRIL.fuerza} minimo={MINIMO_DEL_CARRIL.fuerza} {...comun} />
      </View>
    );
  }
  return (
    <View style={separados}>
      <Banda visible={visible} />
      <CarrilConNombre nombre={t('fuerza.semanas.carriles.fuerza')} valor={t('fuerza.estados.baja')} serie={BAJA} color={COLOR_DEL_CARRIL.fuerza} minimo={MINIMO_DEL_CARRIL.fuerza} {...comun} />
      <CarrilConNombre nombre={t('fuerza.semanas.carriles.sueno')} valor={t('fuerza.diapositivas.influye.menos', { min: duracion(35) })} serie={DUERME_MENOS} color={COLOR_DEL_CARRIL.sueno} minimo={MINIMO_DEL_CARRIL.sueno} {...comun} />
    </View>
  );
}

/** Algo que se arma cuando la diapositiva asoma, de 0 a 1; con Reducir movimiento, ya está. */
function useArmado(visible: boolean, demora: number, ms: number): SharedValue<number> {
  const reducido = useReducedMotion();
  const u = useSharedValue(reducido ? 1 : 0);
  useEffect(() => {
    if (reducido) u.set(1);
    else u.set(visible ? withDelay(demora, withTiming(1, { duration: ms, easing: SUAVE })) : 0);
  }, [visible, reducido, demora, ms, u]);
  return u;
}

/** Las semanas en las que bajó, marcadas en los dos carriles a la vez. */
function Banda({ visible }: { visible: boolean }) {
  const u = useArmado(visible, 700, 500);
  const estilo = useAnimatedStyle(() => ({ opacity: u.get(), transform: [{ scaleX: u.get() }] }));
  return <Animated.View style={[st.banda, estilo]} pointerEvents="none" />;
}

/** Un día de entrenamiento: qué comer antes y después. */
function TuDia({ bajo, visible }: { bajo: boolean; visible: boolean }) {
  return (
    <View style={{ gap: bajo ? 4 : 18 }}>
      <Momento i={0} hora={17 * 60} texto={t('fuerza.diapositivas.comer.antes')} bajo={bajo} visible={visible}><Icono nombre="fork.knife" tam={bajo ? 13 : 20} color={colores.pergamino} /></Momento>
      <Momento i={1} hora={18 * 60 + 40} texto={t('fuerza.diapositivas.comer.entreno')} bajo={bajo} visible={visible}><Icono nombre="dumbbell" tam={bajo ? 13 : 20} color="#c4c2ba" /></Momento>
      <Momento i={2} hora={20 * 60 + 30} texto={t('fuerza.diapositivas.comer.despues')} bajo={bajo} visible={visible}><Icono nombre="fork.knife" tam={bajo ? 13 : 20} color={colores.pergamino} /></Momento>
    </View>
  );
}

function Momento({ i, hora, texto, bajo, visible, children }: { i: number; hora: number; texto: string; bajo: boolean; visible: boolean; children: ReactNode }) {
  const u = useArmado(visible, i * 130, 450);
  const estilo = useAnimatedStyle(() => ({ opacity: u.get(), transform: [{ translateY: 10 * (1 - u.get()) }] }));
  const lado = bajo ? 28 : 50;
  return (
    <Animated.View style={[st.momento, estilo]}>
      <Text style={st.momentoHora}>{horaDeReloj(hora)}</Text>
      <View style={[st.momentoIcono, { width: lado, height: lado, borderRadius: lado / 2 }, i === 1 && st.momentoFuerte]}>{children}</View>
      <Text style={[st.momentoTexto, bajo && st.momentoTextoBajo]}>{texto}</Text>
    </Animated.View>
  );
}

/**
 * Como el control de páginas de iOS: tocando a la derecha pasa a la que sigue y, a la izquierda, a la de antes. VoiceOver
 * lo dice como un control que se ajusta deslizando.
 */
function Puntos({ cual, partes }: { cual: number; partes: PartesDeProgreso }) {
  const [ancho, setAncho] = useState(0);
  const mover = (d: 1 | -1) => {
    const i = cual + d;
    if (i < 0 || i > ULTIMA) return;
    Haptics.selectionAsync().catch(() => {});
    partes.alIrADiapositiva(i);
    // El valor cambia recién con la animación: VoiceOver leería el de antes.
    anunciar(t(`fuerza.diapositivas.${DIAPOSITIVAS[i]}.titulo`));
  };
  return (
    <Pressable
      onPress={(ev) => mover(ev.nativeEvent.locationX < ancho / 2 ? -1 : 1)}
      onLayout={(ev) => setAncho(ev.nativeEvent.layout.width)}
      style={st.puntos}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('fuerza.diapositivas.nombre')}
      accessibilityValue={{ text: t('fuerza.diapositivas.cual', { n: cual + 1, de: DIAPOSITIVAS.length, titulo: t(`fuerza.diapositivas.${DIAPOSITIVAS[cual]}.titulo`) }) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(ev) => mover(ev.nativeEvent.actionName === 'increment' ? 1 : -1)}
    >
      {DIAPOSITIVAS.map((x, i) => <Punto key={x} i={i} diapositiva={partes.diapositiva} />)}
    </Pressable>
  );
}

function Punto({ i, diapositiva }: { i: number; diapositiva: SharedValue<number> }) {
  // El corto y el largo se funden: cambiar el ancho rehace el árbol en cada cuadro.
  const corto = useAnimatedStyle(() => ({ opacity: 0.34 * entre(Math.abs(diapositiva.get() - i), 0, 1) }));
  const largo = useAnimatedStyle(() => ({ opacity: 0.9 * entre(1 - Math.abs(diapositiva.get() - i), 0, 1) }));
  // El toque es del control entero: un punto no lo recibe, así el lugar se mide desde su borde.
  return (
    <View style={st.lugarDelPunto} pointerEvents="none">
      <Animated.View style={[st.punto, st.puntoCorto, corto]} />
      <Animated.View style={[st.punto, st.puntoLargo, largo]} />
    </View>
  );
}

const st = StyleSheet.create({
  ventana: { flexGrow: 1, marginHorizontal: -LADOS, overflow: 'hidden' },
  riel: { flexGrow: 1, flexDirection: 'row' },
  aire: { flexGrow: 1 },
  diapositiva: { paddingHorizontal: LADOS },
  dibujo: {
    flexGrow: 1, justifyContent: 'center', minHeight: 176, maxHeight: 330, marginTop: 6, paddingTop: 38, paddingBottom: 18, paddingHorizontal: MARGEN_DEL_DIBUJO,
    borderRadius: 22, borderWidth: 1, borderColor: 'rgba(62, 70, 89, 0.62)', backgroundColor: '#0a0c12', overflow: 'hidden',
  },
  dibujoBajo: { minHeight: 0, paddingTop: 32, paddingBottom: 12 },
  ejemplo: { position: 'absolute', left: MARGEN_DEL_DIBUJO, top: 12, fontFamily: letras.texto, fontSize: 13, lineHeight: 16, color: 'rgba(239, 230, 207, 0.64)' },
  titulo: { marginTop: 18, marginBottom: 6, fontFamily: letras.numeroMedio, fontSize: 23, lineHeight: 28, letterSpacing: -0.2, color: colores.pergamino },
  tituloBajo: { marginTop: 12, fontSize: 20, lineHeight: 25 },
  texto: { minHeight: 43, fontFamily: letras.texto, fontSize: 15, lineHeight: 21.5, color: 'rgba(239, 230, 207, 0.78)' },
  banda: { position: 'absolute', left: `${DESDE * 100}%`, right: -8, top: -5, bottom: -5, borderRadius: 8, backgroundColor: 'rgba(239, 230, 207, 0.07)', transformOrigin: 'right' },
  momento: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  momentoHora: { minWidth: 46, fontFamily: letras.numero, fontSize: 15, color: 'rgba(239, 230, 207, 0.64)', fontVariant: ['tabular-nums'] },
  momentoIcono: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)', backgroundColor: 'rgba(239, 230, 207, 0.06)' },
  momentoFuerte: { borderColor: '#c4c2ba' },
  momentoTexto: { flex: 1, fontFamily: letras.texto, fontSize: 17, lineHeight: 22, color: colores.pergamino },
  momentoTextoBajo: { fontSize: 15, lineHeight: 19 },
  puntos: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 132, height: 44 },
  lugarDelPunto: { width: 20, height: 7 },
  punto: { position: 'absolute', top: 0, height: 7, borderRadius: 4, backgroundColor: colores.pergamino },
  puntoCorto: { left: 6.5, width: 7 },
  puntoLargo: { left: 0, width: 20 },
  que: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginBottom: 12 },
  queAbajo: { marginTop: 4, marginBottom: 0 },
  queTexto: { flexShrink: 1, fontFamily: letras.texto, fontSize: 14, lineHeight: 19, color: 'rgba(239, 230, 207, 0.78)' },
  boton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, backgroundColor: colores.oro },
  botonApretado: { backgroundColor: colores.oroClaro },
  botonTexto: { fontFamily: letras.textoMedio, fontSize: 16, lineHeight: 20, textAlign: 'center', color: colores.tinta },
  ruedita: { position: 'absolute', right: 16, top: 0, bottom: 0, justifyContent: 'center' },
  conseguir: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  apretado: { opacity: 0.6 },
  conseguirTexto: { fontFamily: letras.texto, fontSize: 14, lineHeight: 18, textAlign: 'center', color: colores.oroClaro },
});
