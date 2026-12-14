// «Hay una versión nueva de Moss» (lo pediste el 14/12/2026, como Clash Royale): con PEDIR_VERSION (banderas.ts), una
// build más vieja que esa, después de la carga, muestra esto en vez de entrar (hayQueActualizar, en actualizaciones.ts). No se cierra: «Actualizar» abre Moss en
// la App Store. Lo anotado queda en el teléfono y en la cuenta: la versión nueva lo encuentra igual.

import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef } from 'react';
import { Linking, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { Boton } from './comida/comunes';
import { LLEGA } from './movimiento';

const MOSS_EN_LA_APP_STORE = 'https://apps.apple.com/app/id6828034537';
/** El logo, del ancho y en el lugar de la pantalla de carga (app.json, imageWidth): al irse ella, queda él. */
const LOGO = 170;
/** Lo que sube el logo para dejar lugar al texto: así entra también en un iPhone SE. */
const SUBE = 140;

export function Actualizar() {
  const { height: alto } = useWindowDimensions();
  const reducido = useReducedMotion();
  // Con Reducir movimiento el logo no viaja: ya está arriba, y la pantalla de carga se va con su fundido.
  const y = useSharedValue(reducido ? -SUBE : 0);
  const estiloLogo = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  // Sin el cielo, que es lo que saca la pantalla de carga (PantallaDelCielo): la saca esto, con el logo ya cargado (si no,
  // parpadeaba), y el logo sube recién cuando ella se fue con su fundido de 250 ms (si no, se veían dos).
  const aparecio = useRef(false);
  const alAparecer = () => {
    if (aparecio.current) return;
    aparecio.current = true;
    SplashScreen.hideAsync().catch(() => {});
    if (!reducido) y.set(withDelay(300, withTiming(-SUBE, { duration: 700, easing: LLEGA })));
  };
  // Por si el logo no avisa que cargó.
  useEffect(() => {
    const tope = setTimeout(alAparecer, 1500);
    return () => clearTimeout(tope);
  });
  return (
    <View style={estilos.fondo}>
      <Animated.Image source={require('../../assets/images/splash-icon.png')} onLoad={alAparecer} onError={alAparecer} style={[estilos.logo, { top: alto / 2 - LOGO / 2 }, estiloLogo]} accessibilityIgnoresInvertColors />
      <Animated.View entering={FadeIn.delay(400).duration(500).reduceMotion(ReduceMotion.Never)} style={[estilos.centro, { top: alto / 2 + LOGO / 2 - SUBE + 28 }]}>
        {/* Con un tope a la letra grande, como en los botones: si no, «Actualizar» quedaba fuera de la pantalla. */}
        <Text style={estilos.titulo} accessibilityRole="header" maxFontSizeMultiplier={1.4}>{t('actualizar.titulo')}</Text>
        <Text style={estilos.texto} maxFontSizeMultiplier={1.4}>{t('actualizar.texto')}</Text>
        <Boton tipo="grande" texto={t('actualizar.boton')} alTocar={() => Linking.openURL(MOSS_EN_LA_APP_STORE).catch(() => {})} estilo={estilos.boton} />
      </Animated.View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colores.noche0 },
  logo: { position: 'absolute', alignSelf: 'center', width: LOGO, height: LOGO },
  centro: { position: 'absolute', left: 32, right: 32, gap: 12 },
  titulo: { fontFamily: letras.textoMedio, fontSize: 24, lineHeight: 30, color: colores.pergamino, textAlign: 'center' },
  texto: { fontFamily: letras.texto, fontSize: 16, lineHeight: 23, color: colores.pergaminoTenue, textAlign: 'center' },
  boton: { marginTop: 18 },
});
