// La barra de abajo, como en la galería: Inicio, Comida y Progreso, el «+» en el medio, y Sueño,
// Hábitos y Perfil, cada una con su ícono y su nombre. El nombre de destino se va prendiendo
// mientras se arrastra la tira, no de golpe al llegar. Sobre las secciones la barra es pareja; sobre
// el cielo de Hábitos deja ver el musgo. Desde el 2/12/2026 (lo pediste: la barra se veía apagada), una píldora de luz
// sigue a la tira hasta la pestaña de destino, y la elegida va dorada, con el ícono lleno y apenas más grande.

import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { t } from '@/textos';
import { colores } from '@/tema';
import { Icono } from './comida/comunes';

export const PESTANAS = ['inicio', 'comida', 'progreso', 'sueno', 'habitos', 'perfil'] as const;
export type Pestana = (typeof PESTANAS)[number];
export const HABITOS = 4;
/** Lo que ocupa la barra sin el borde de abajo del teléfono. */
export const ALTO_BARRA = 58;
/** Cuánto se oscurece el cielo detrás de cada sección: en Sueño deja ver un poco la noche. */
export const VELO = [0.8, 0.8, 0.8, 0.7, 0, 0.8];

const ICONOS: Record<Pestana, SFSymbol> = {
  inicio: 'house',
  comida: 'fork.knife',
  progreso: 'chart.line.uptrend.xyaxis',
  sueno: 'moon',
  habitos: 'point.3.connected.trianglepath.dotted',
  perfil: 'person',
};
/** Los de la pestaña elegida: llenos, donde SF Symbols los tiene. */
const LLENOS: Record<Pestana, SFSymbol> = {
  inicio: 'house.fill',
  comida: 'fork.knife',
  progreso: 'chart.line.uptrend.xyaxis',
  sueno: 'moon.fill',
  habitos: 'point.3.filled.connected.trianglepath.dotted',
  perfil: 'person.fill',
};
/** Dónde está cada pestaña entre los siete lugares de la barra: el cuarto es el «+». */
const LUGARES = [0, 1, 2, 4, 5, 6];
const RELLENO = 6;

type Props = {
  posicion: SharedValue<number>;
  subida: SharedValue<number>;
  actual: number;
  abajo: number;
  alTocar: (i: number) => void;
  alMas: () => void;
};

export function Barra({ posicion, subida, actual, abajo, alTocar, alMas }: Props) {
  const [ancho, setAncho] = useState(0);
  // El nombre más ancho: a 320, «Progreso» no entraba en la píldora.
  const [nombre, setNombre] = useState(0);
  const lugar = (ancho - 2 * RELLENO) / 7;
  const pildora = Math.max(lugar * 0.86, nombre + 6);
  // La píldora sigue a la tira, también a mitad de camino; entre Progreso y Sueño salta el «+».
  const estiloPildora = useAnimatedStyle(() => ({
    opacity: ancho && nombre ? 1 : 0,
    transform: [{ translateX: RELLENO + interpolate(posicion.value, [0, 1, 2, 3, 4, 5], LUGARES, 'clamp') * lugar + (lugar - pildora) / 2 }],
  }));
  const estiloSolida = useAnimatedStyle(() => {
    const velo = interpolate(posicion.value, [0, 1, 2, 3, 4, 5], VELO, 'clamp');
    return { opacity: Math.max(Math.min(1, subida.value * 3), Math.min(1, velo / 0.7)) };
  });
  const botones = PESTANAS.map((n, i) => (
    <Boton key={n} nombre={n} indice={i} posicion={posicion} elegida={i === actual} alTocar={alTocar} alMedir={(w) => setNombre((x) => Math.max(x, w))} />
  ));
  return (
    // «tabbar» es el único rol que en iOS le dice a VoiceOver que es una barra de pestañas («pestaña, 1 de 7»).
    <View style={[estilos.barra, { height: ALTO_BARRA + abajo, paddingBottom: abajo }]} accessibilityRole="tabbar" onLayout={(e) => setAncho(e.nativeEvent.layout.width)}>
      <View style={[StyleSheet.absoluteFill, estilos.fondo]} pointerEvents="none" />
      <Animated.View style={[StyleSheet.absoluteFill, estilos.solida, estiloSolida]} pointerEvents="none" />
      <Animated.View style={[estilos.pildora, { width: pildora }, estiloPildora]} pointerEvents="none" />
      {botones.slice(0, 3)}
      <Pressable
        onPress={alMas}
        style={estilos.mas}
        accessibilityRole="button"
        accessibilityLabel={t('pestanas.mas')}
        accessibilityShowsLargeContentViewer
        accessibilityLargeContentTitle={t('pestanas.mas')}
        hitSlop={6}
      >
        {({ pressed }) => (
          <View style={[estilos.masCirculo, pressed && estilos.masApretado]}>
            <Icono nombre="plus" tam={17} />
          </View>
        )}
      </Pressable>
      {botones.slice(3)}
    </View>
  );
}

function Boton({ nombre, indice, posicion, elegida, alTocar, alMedir }: {
  nombre: Pestana;
  indice: number;
  posicion: SharedValue<number>;
  elegida: boolean;
  alTocar: (i: number) => void;
  /** El ancho del nombre encendido, para que la píldora no sea más angosta. */
  alMedir: (ancho: number) => void;
}) {
  // Encendida según dónde está la tira: del todo en su pestaña, a medias entre dos.
  const estiloLuz = useAnimatedStyle(() => {
    const cerca = Math.max(0, 1 - Math.abs(posicion.value - indice));
    return { opacity: cerca, transform: [{ scale: 1 + 0.06 * cerca }] };
  });
  const estiloBase = useAnimatedStyle(() => {
    const cerca = Math.max(0, 1 - Math.abs(posicion.value - indice));
    return { opacity: 1 - cerca, transform: [{ scale: 1 + 0.06 * cerca }] };
  });
  const texto = t(`pestanas.${nombre}`);
  return (
    // Con el texto grande, la barra no crece (no entraría): mantener apretada una pestaña la muestra en grande, como en iOS.
    <Pressable
      onPress={() => alTocar(indice)}
      style={estilos.boton}
      accessibilityRole="tab"
      accessibilityLabel={texto}
      accessibilityState={{ selected: elegida }}
      accessibilityShowsLargeContentViewer
      accessibilityLargeContentTitle={texto}
    >
      <Animated.View style={[estilos.capa, estiloBase]}>
        <SymbolView name={ICONOS[nombre]} size={21} weight="light" tintColor={colores.pergaminoTenue} />
        <Text style={estilos.nombre} numberOfLines={1} maxFontSizeMultiplier={1.15}>{texto}</Text>
      </Animated.View>
      {/* La luz es una sombra sin forma fija: dibujada una vez y guardada, iOS no la vuelve a calcular cuando algo se mueve debajo. */}
      <Animated.View style={[estilos.capa, estilos.luz, estiloLuz]} pointerEvents="none" shouldRasterizeIOS>
        <SymbolView name={LLENOS[nombre]} size={21} weight="regular" tintColor={colores.oroClaro} />
        <Text style={[estilos.nombre, estilos.nombreLuz]} numberOfLines={1} maxFontSizeMultiplier={1.15} onLayout={(ev) => alMedir(ev.nativeEvent.layout.width)}>{texto}</Text>
      </Animated.View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  barra: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6 },
  fondo: { backgroundColor: 'rgba(3, 5, 12, 0.55)' },
  solida: { backgroundColor: '#04060d', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(239, 230, 207, 0.12)' },
  boton: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  capa: { alignItems: 'center', gap: 4 },
  luz: { position: 'absolute', shadowColor: colores.oro, shadowOpacity: 0.35, shadowRadius: 5, shadowOffset: { width: 0, height: 0 } },
  nombre: { fontFamily: 'Jost_400Regular', fontSize: 10.5, color: colores.pergaminoTenue },
  nombreLuz: { fontFamily: 'Jost_500Medium', color: colores.oroClaro },
  pildora: {
    position: 'absolute', left: 0, top: 4, height: 50, borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.24)', backgroundColor: 'rgba(232, 196, 106, 0.1)',
  },
  mas: { flex: 1, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  masCirculo: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.55)', alignItems: 'center', justifyContent: 'center' },
  masApretado: { opacity: 0.7, transform: [{ scale: 0.94 }] },
});
