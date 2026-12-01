// El cuerpo de tu rango en Ascent, de fondo en su sección y en Progreso › Fuerza, el mismo que dibuja la app Ascent
// (CuerpoDelRangoSkia en DibujosSkia.tsx): con tu racha de Ascent (moss.ascent_ajustes) y, sin vincular o mientras no
// llegue la racha, el polvo del rango 1, su nebulosa con sus partículas. Se mueve solo a la vista; con Reducir
// movimiento, quieto.

import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { useRango } from './colores';
import { CuerpoDelRango } from './Dibujos';
import { geometriaEnLaSeccion } from './rangosDeAscent';

/**
 * El cuerpo de tu rango, de fondo en la sección: arriba a la derecha y cortado por el borde. `baja` lo corre (en
 * puntos): baja con la sección más despacio que ella y se corre apenas con el scroll. `activo`: la sección a la vista.
 * `sobra`: cuánto sigue dibujado pasando el borde derecho, para poder correrlo a la izquierda. `despertar`: lo
 * que, al moverse, lo despierta si se había parado. Cambia con un fundido.
 */
export function CuerpoDeFondo({ baja, activo, sobra = 0, despertar = baja }: { baja: SharedValue<number>; activo: boolean; sobra?: number; despertar?: SharedValue<number> }) {
  const rango = useRango();
  const { width } = useWindowDimensions();
  const caja = useAnimatedStyle(() => ({ transform: [{ translateY: baja.get() }] }));
  return (
    <Animated.View key={`${rango.cuerpo}${rango.planeta ?? ''}`} entering={FadeIn.duration(800)} exiting={FadeOut.duration(800)} style={[st.fondo, caja]} pointerEvents="none">
      <CuerpoDelRango rango={rango} geometria={{ ...geometriaEnLaSeccion(rango.rango, rango.planeta, width), ancho: width + sobra }} activo={activo} despertar={despertar} />
    </Animated.View>
  );
}

const st = StyleSheet.create({
  fondo: { position: 'absolute', left: 0, top: 0 },
});
