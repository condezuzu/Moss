// Arriba de Progreso (galería 69): la fecha, el título y el selector «Cuerpo · Fuerza», que se cambia tocando o
// deslizando. Al bajar, el título se va y el selector queda. Es una sola para las dos partes: entre una y otra, su alto
// pasa del de una al de la otra.

import * as Haptics from 'expo-haptics';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { DEBAJO_DE_LA_HORA, DEL_FONDO, LADOS } from '../franja';
import { entre } from '../movimiento';
import { Cabecera } from '../tarjetas';
import { CUERPO, FUERZA, type Parte, type PartesDeProgreso } from './partes';

export const ALTO_DEL_SELECTOR = 44;
/** Lo que ocupan la fecha y el título con la letra de siempre, hasta que se miden. */
export const ALTO_DE_LOS_TITULOS = 66;
const BORDE = 1;
const MARGEN = 3;
/** Cuánto sigue el fondo de la cabecera debajo del selector, ya desvaneciéndose. */
const DESVANECE = 18;

const FONDO = `linear-gradient(180deg, rgba(${DEL_FONDO}, 0.99) 0%, rgba(${DEL_FONDO}, 0.985) 88%, rgba(${DEL_FONDO}, 0) 100%)`;

type Props = {
  fecha: string;
  ancho: number;
  arriba: number;
  partes: PartesDeProgreso;
  /** Cuánto se corrió hacia arriba con el scroll y cuánto puede correrse. */
  corrida: SharedValue<number>;
  tope: SharedValue<number>;
  alMedirLosTitulos: (alto: number) => void;
};

export function CabeceraConPartes({ fecha, ancho, arriba, partes, corrida, tope, alMedirLosTitulos }: Props) {
  const mueve = useAnimatedStyle(() => ({ transform: [{ translateY: -corrida.get() }] }));
  const titulos = useAnimatedStyle(() => ({ opacity: entre(1 - corrida.get() / (tope.get() * 0.7), 0, 1) }));
  const fondo = useAnimatedStyle(() => ({ opacity: entre(corrida.get() / tope.get(), 0, 1) }));
  return (
    <Animated.View style={[st.cabecera, { paddingTop: arriba + DEBAJO_DE_LA_HORA }, mueve]} pointerEvents="box-none">
      <Animated.View style={[st.fondo, fondo]} pointerEvents="none" />
      <Animated.View style={titulos} pointerEvents="none" onLayout={(ev) => alMedirLosTitulos(ev.nativeEvent.layout.height)}>
        <View style={st.titulos}>
          <Cabecera fecha={fecha} titulo={t('progreso.titulo')} />
        </View>
      </Animated.View>
      <Selector ancho={ancho - 2 * LADOS} partes={partes} />
    </Animated.View>
  );
}

function Selector({ ancho, partes }: { ancho: number; partes: PartesDeProgreso }) {
  const mitad = (ancho - 2 * (BORDE + MARGEN)) / 2;
  const { parte } = partes;
  const pulgar = useAnimatedStyle(() => ({ transform: [{ translateX: entre(parte.get(), 0, 1) * mitad }] }));
  return (
    <View style={st.selector} accessibilityRole="radiogroup">
      <Animated.View style={[st.pulgar, { width: mitad }, pulgar]} pointerEvents="none" />
      <Opcion cual={CUERPO} texto={t('fuerza.partes.cuerpo')} partes={partes} />
      <Opcion cual={FUERZA} texto={t('fuerza.partes.fuerza')} partes={partes} />
    </View>
  );
}

function Opcion({ cual, texto, partes }: { cual: Parte; texto: string; partes: PartesDeProgreso }) {
  const { parte, actual, alIr } = partes;
  // Con la transparencia y no con el color, que Reanimated no puede cambiar sin rehacer el árbol en cada cuadro.
  const apagado = useAnimatedStyle(() => ({ opacity: 1 - 0.38 * entre(Math.abs(parte.get() - cual), 0, 1) }));
  return (
    <Pressable
      onPress={() => {
        if (cual === actual) return;
        Haptics.selectionAsync().catch(() => {});
        alIr(cual);
      }}
      style={st.opcion}
      // Por dentro del borde mide 36: lo que se toca llega a los 44 del selector.
      hitSlop={{ top: BORDE + MARGEN, bottom: BORDE + MARGEN }}
      accessibilityRole="radio"
      accessibilityState={{ selected: cual === actual }}
      accessibilityLabel={texto}
    >
      <Animated.Text style={[st.texto, apagado]} numberOfLines={1} maxFontSizeMultiplier={1.4}>{texto}</Animated.Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  cabecera: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 2, paddingHorizontal: LADOS },
  fondo: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: -DESVANECE,
    ...(Platform.OS === 'web' ? { backgroundImage: FONDO } : { experimental_backgroundImage: FONDO }) as ViewStyle,
  },
  titulos: { paddingBottom: 12 },
  selector: {
    flexDirection: 'row', height: ALTO_DEL_SELECTOR, padding: MARGEN, borderRadius: 13, borderWidth: BORDE,
    borderColor: 'rgba(239, 230, 207, 0.11)', backgroundColor: 'rgba(13, 15, 22, 0.78)',
  },
  pulgar: { position: 'absolute', left: MARGEN, top: MARGEN, bottom: MARGEN, borderRadius: 10, backgroundColor: 'rgba(239, 230, 207, 0.15)' },
  opcion: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  texto: { fontFamily: letras.textoMedio, fontSize: 15, letterSpacing: 0.15, color: colores.pergamino },
});
