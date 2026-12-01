// El fondo de Ascent detrás de Progreso › Fuerza (galería 69): el cuerpo de tu rango, el mismo de su sección. Va atrás de
// todas las secciones, como la noche de Sueño: aparece con el dedo y no se desliza con la página. El cuerpo está lejos:
// apenas se corre al llegar, con el scroll y con cada diapositiva; con Reducir movimiento, queda quieto.

import { useState } from 'react';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useReducedMotion, type SharedValue } from 'react-native-reanimated';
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
  const cuerpo = useRango().cuerpo;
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
      {partes.cerca && (
        <Animated.View style={[StyleSheet.absoluteFill, corrido]}>
          <CuerpoDeFondo baja={baja} activo={seVe} sobra={SOBRA} despertar={despertar} />
        </Animated.View>
      )}
      <View style={[StyleSheet.absoluteFill, st.sombra]} />
    </Animated.View>
  );
}

const st = StyleSheet.create({
  fondo: { overflow: 'hidden', backgroundColor: '#05060a' },
  sombra: (Platform.OS === 'web' ? { backgroundImage: SOMBRA } : { experimental_backgroundImage: SOMBRA }) as ViewStyle,
});
