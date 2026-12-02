// Lo de adentro de Progreso › Fuerza: con Ascent vinculada, Fuerza.tsx; sin vincular, Diapositivas.tsx. Al vincular o
// desvincular, lo de antes se va y lo nuevo entra.

import { useEffect, useState } from 'react';
import { StyleSheet, type ScrollView } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type AnimatedRef } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useAscent } from '@/almacen/ascent';
import { LADOS } from '../franja';
import { viaje } from '../movimiento';
import { Diapositivas, useCuantasDiapositivas } from './Diapositivas';
import { Fuerza } from './Fuerza';
import type { PartesDeProgreso } from './partes';

/** Lo que tarda en bajar la hoja de vincular: el cambio se ve después. */
const BAJA_LA_HOJA = 450;
/** Lo que tarda el scroll en subir: si estaba bajado, la cabecera vuelve con él y no salta. */
const SALE = { duration: 320, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.Never };
const ENTRA = { duration: 480, easing: Easing.bezier(0.2, 0.7, 0.2, 1), reduceMotion: ReduceMotion.Never };

export function PanelDeFuerza({ ancho, partes, visible, scroll }: { ancho: number; partes: PartesDeProgreso; visible: boolean; scroll: AnimatedRef<ScrollView> }) {
  const { vinculada } = useAscent().vinculo;
  // La que se muestra: cambia cuando la de antes ya se fue.
  const [mostrada, setMostrada] = useState(vinculada);
  const reducido = useReducedMotion();
  const u = useSharedValue(1);
  const { diapositiva, diapositivas } = partes;
  const cuantas = useCuantasDiapositivas();
  useEffect(() => {
    const hay = mostrada ? 0 : cuantas;
    diapositivas.set(hay);
    // El fondo se corre con las diapositivas: al irse, vuelve a su lugar sin saltar.
    if (!hay) diapositiva.set(viaje(0));
  }, [mostrada, cuantas, diapositiva, diapositivas]);
  useEffect(() => {
    if (mostrada === vinculada) {
      u.set(withTiming(1, ENTRA));
      return;
    }
    const cambiar = () => {
      setMostrada(vinculada);
      scroll.current?.scrollTo({ y: 0, animated: false });
    };
    const espera = setTimeout(() => {
      // Sin verse, cambia sin animarse.
      if (!visible) return cambiar();
      scroll.current?.scrollTo({ y: 0, animated: !reducido });
      u.set(withTiming(0, SALE, (fin) => {
        if (fin) scheduleOnRN(cambiar);
      }));
    }, visible && vinculada ? BAJA_LA_HOJA : 0);
    return () => clearTimeout(espera);
  }, [mostrada, vinculada, visible, reducido, u, scroll]);
  const estilo = useAnimatedStyle(() => ({ opacity: u.get(), transform: [{ translateY: reducido ? 0 : 8 * (1 - u.get()) }] }));
  return (
    <Animated.View style={[st.panel, estilo]}>
      {mostrada ? <Fuerza ancho={ancho - 2 * LADOS} visible={visible} /> : <Diapositivas ancho={ancho} partes={partes} />}
    </Animated.View>
  );
}

const st = StyleSheet.create({
  panel: { flexGrow: 1 },
});
