// El fondo de Ascent detrás de Progreso › Fuerza (galería 69): el cuerpo de tu rango, el mismo de su sección. Va atrás de
// todas las secciones, como la noche de Sueño: aparece con el dedo y no se desliza con la página. El cuerpo está lejos:
// apenas se corre al llegar, con el scroll y con cada diapositiva; con Reducir movimiento, queda quieto. Desde el
// 2/12/2026 (lo pediste: «más estrellas» y «más color»), detrás van muchas más estrellas, algunas titilando, y una
// nebulosa con el color de tu rango.

import { useEffect, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import Animated, {
  cancelAnimation, Easing, useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { CuerpoDeAscent } from '@/dominio/rangoDeAscent';
import { useRango } from '../ascent/colores';
import { CuerpoDeFondo } from '../ascent/Polvo';
import { entre } from '../movimiento';
import type { PartesDeProgreso } from './partes';

/**
 * Los que tienen borde van más arriba que en la sección de Ascent, en puntos: si no, su lado con luz queda detrás de la
 * primera tarjeta. La nube y la galaxia no tienen un lado con luz; el agujero negro es más chico.
 */
const ARRIBA: Record<CuerpoDeAscent, number> = { polvo: 0, asteroide: 84, luna: 84, planeta: 84, sol: 84, galaxia: 0, agujeroNegro: 0 };
const CON_EL_SCROLL = 0.12;
const TOPE_DEL_SCROLL = 40;
const AL_ENTRAR = 56;
const POR_DIAPOSITIVA = 10;
/** Lo que se corre a la izquierda con las diapositivas, y lo que el dedo las pase: sin esto se veía dónde termina. */
const SOBRA = 3 * POR_DIAPOSITIVA;

/** Detrás de la fecha y el título, un poco más oscuro: se leen sobre cualquier cuerpo. */
const SOMBRA = 'radial-gradient(250px 130px at 0px 76px, rgba(5, 6, 10, 0.82) 0%, rgba(5, 6, 10, 0.5) 45%, rgba(5, 6, 10, 0) 100%)';

type Props = {
  posicion: SharedValue<number>;
  /** La pestaña de Progreso. */
  pestana: number;
  partes: PartesDeProgreso;
  /** Cuánto lo tapa una hoja: debajo de ella se frena, como el cielo. */
  tapado: SharedValue<number>;
};

export function FondoDeFuerza({ posicion, pestana, partes, tapado }: Props) {
  const reducido = useReducedMotion();
  const { cuerpo, paleta } = useRango();
  const { parte, diapositiva, scroll, subida } = partes;
  // Mientras baja la sección de Ascent, se va: trae el suyo.
  const cuanto = useDerivedValue(() => entre(1 - Math.abs(posicion.get() - pestana), 0, 1) * entre(parte.get(), 0, 1) * (1 - subida.get()));
  const [seVe, setSeVe] = useState(false);
  useAnimatedReaction(
    () => cuanto.get() > 0.001 && tapado.get() < 0.999,
    (ahora, antes) => {
      if (ahora !== antes) scheduleOnRN(setSeVe, ahora);
    },
  );
  const arriba = ARRIBA[cuerpo];
  const baja = useDerivedValue(() => -arriba - (reducido ? 0 : entre(scroll.get() * CON_EL_SCROLL, 0, TOPE_DEL_SCROLL)));
  // Lo que se mueva lo despierta: al minuto quieto se para.
  const despertar = useDerivedValue(() => scroll.get() + parte.get() + diapositiva.get());
  const estilo = useAnimatedStyle(() => ({ opacity: cuanto.get() }));
  const corrido = useAnimatedStyle(() => ({
    transform: [{ translateX: reducido ? 0 : (1 - entre(parte.get(), 0, 1)) * AL_ENTRAR - Math.max(0, diapositiva.get()) * POR_DIAPOSITIVA }],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st.fondo, estilo]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[StyleSheet.absoluteFill, fondoDe(nebulosa(paleta.principal, paleta.claro))]} />
      {partes.cerca && <Estrellas color={paleta.claro} activo={seVe} />}
      {partes.cerca && (
        <Animated.View style={[StyleSheet.absoluteFill, corrido]}>
          <CuerpoDeFondo baja={baja} activo={seVe} sobra={SOBRA} despertar={despertar} />
        </Animated.View>
      )}
      <View style={[StyleSheet.absoluteFill, st.sombra]} />
    </Animated.View>
  );
}

/** Un color de la paleta («#7E8CA8») con transparencia. */
function conAlfa(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** La nebulosa: el color del rango arriba a la derecha, donde está el cuerpo, y su claro, apenas, a la izquierda. */
const nebulosa = (principal: string, claro: string) =>
  `radial-gradient(460px 380px at 100% 6%, ${conAlfa(principal, 0.34)} 0%, ${conAlfa(principal, 0)} 72%), radial-gradient(420px 460px at 0% 64%, ${conAlfa(claro, 0.13)} 0%, ${conAlfa(claro, 0)} 70%)`;
const fondoDe = (imagen: string) => (Platform.OS === 'web' ? { backgroundImage: imagen } : { experimental_backgroundImage: imagen }) as ViewStyle;

type Estrella = { x: number; y: number; r: number; a: number; tinte: boolean; titila: boolean };
/** Siempre las mismas: dónde, de qué tamaño y cuáles titilan sale de una semilla. La mayoría chicas; un quinto, del color del rango. */
const ESTRELLAS: Estrella[] = (() => {
  let s = 11;
  const azar = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  return Array.from({ length: 150 }, () => ({ x: azar(), y: azar(), r: 0.5 + azar() * azar() * 1.5, a: 0.25 + azar() * 0.6, tinte: azar() < 0.22, titila: azar() < 0.35 }));
})();

/** Las estrellas de fondo: un tercio titila junto, despacio; a la vista y sin Reducir movimiento. */
function Estrellas({ color, activo }: { color: string; activo: boolean }) {
  const { width, height } = useWindowDimensions();
  const reducido = useReducedMotion();
  const brillo = useSharedValue(1);
  useEffect(() => {
    if (reducido || !activo) {
      cancelAnimation(brillo);
      brillo.set(1);
      return;
    }
    brillo.set(withRepeat(withTiming(0.3, { duration: 2800, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => cancelAnimation(brillo);
  }, [reducido, activo, brillo]);
  const titilan = useAnimatedStyle(() => ({ opacity: brillo.get() }));
  const punto = (e: Estrella, i: number) => (
    <View key={i} style={[st.estrella, { left: e.x * width, top: e.y * height, width: 2 * e.r, height: 2 * e.r, borderRadius: e.r, opacity: e.a, backgroundColor: e.tinte ? color : '#f4f1e8' }]} />
  );
  return (
    <>
      <View style={StyleSheet.absoluteFill}>{ESTRELLAS.map((e, i) => (e.titila ? null : punto(e, i)))}</View>
      <Animated.View style={[StyleSheet.absoluteFill, titilan]}>{ESTRELLAS.map((e, i) => (e.titila ? punto(e, i) : null))}</Animated.View>
    </>
  );
}

const st = StyleSheet.create({
  estrella: { position: 'absolute' },
  fondo: { overflow: 'hidden', backgroundColor: '#05060a' },
  sombra: fondoDe(SOMBRA),
});
