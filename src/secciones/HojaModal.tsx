// Una hoja de abajo, como la de personalizar Inicio: el título, la cruz para cerrar, lo de adentro
// con su scroll y, si hay, un pie fijo con los botones. Se cierra tocando afuera o bajándola con el
// dedo (arrastre.tsx): desde la pestañita y el título, o desde lo de adentro con su scroll arriba.
// La cruz y tocar afuera la bajan igual que el dedo (lo pediste el 27/11/2026: antes se fundía).

import { useEffect, useEffectEvent, type ReactNode } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { CabezaQueBaja, ScrollQueBaja, useBajarParaCerrar } from './arrastre';
import { confirmarDescartar } from './descartar';
import { AvisoFlotante, degradado, Icono } from './comida/comunes';
import { quitarAviso, useAviso } from './comida/registro';
import { ENTRA_FUNDIDO, ENTRA_HOJA } from './movimiento';
import { useCampoALaVista } from './teclado';

// Las hojas abiertas, para cerrarlas cuando un aviso o un widget llevan a otro lado: un Modal es otra
// ventana, arriba de la app, y taparía lo que se abre.
const abiertas = new Set<() => void>();

/** Cierra todas las hojas de Modal abiertas (Secciones, al tocar un aviso o un widget). */
export function cerrarLasHojas() {
  [...abiertas].forEach((cerrar) => cerrar());
}

/** Con una hoja abierta puede haber algo a medio escribir: una actualización no entra hasta que se cierre. */
export const hayHojasAbiertas = () => abiertas.size > 0;

/** Para un Modal propio (que no es una HojaModal): mientras está abierto, se cierra con las demás. */
export function useCerrarConLasCapas(abierta: boolean, alCerrar: () => void) {
  const cerrar = useEffectEvent(() => alCerrar());
  useEffect(() => {
    if (!abierta) return;
    const c = () => cerrar();
    abiertas.add(c);
    return () => {
      abiertas.delete(c);
    };
  }, [abierta]);
}

/**
 * `activo` en false: no se baja con el dedo (mientras guarda).
 * `cerrarAfuera` en false: tocar afuera no la cierra (lo que no vuelve a ofrecerse); la cruz sí.
 * `sinGuardar`: hay algo escrito sin guardar; cerrarla (con el dedo, tocando afuera o con la cruz) pregunta
 * antes si descartarlo.
 */
type Props = { abierta: boolean; titulo: string; alCerrar: () => void; children: ReactNode; pie?: ReactNode; cabeza?: ReactNode; activo?: boolean; cerrarAfuera?: boolean; sinGuardar?: boolean };

export function HojaModal({ abierta, titulo, alCerrar, children, pie, cabeza, activo = true, cerrarAfuera = true, sinGuardar = false }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reducido = useReducedMotion();
  const tope = height - insets.top - 24;
  const hoja = useBajarParaCerrar({ alCerrar, activo, conScroll: abierta, sinGuardar });
  // Un aviso o un widget la cierran sin preguntar (useCerrarConLasCapas); la persona, preguntando, y la hoja baja.
  const intentarCerrar = () => (sinGuardar ? confirmarDescartar(hoja.irse) : hoja.irse());
  const { reiniciar } = hoja;
  // La que queda armada entre una vez y otra: si se cerró bajándola, vuelve a abrir en su lugar.
  useEffect(() => {
    if (abierta) reiniciar();
  }, [abierta, reiniciar]);
  useCampoALaVista(hoja.scroll, hoja.scrollY);
  useCerrarConLasCapas(abierta, alCerrar);
  return (
    // El fondo oscuro se funde y solo la hoja sube, como en la galería: con «slide», iOS subía también el fondo.
    <Modal visible={abierta} transparent animationType="fade" onRequestClose={intentarCerrar}>
      <GestureHandlerRootView style={st.fondo}>
        <Animated.View style={[StyleSheet.absoluteFill, st.velo, hoja.velo]} pointerEvents="none" />
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={cerrarAfuera ? intentarCerrar : undefined}
          accessible={cerrarAfuera}
          accessibilityRole="button"
          accessibilityLabel={t('comida.cerrar')}
        />
        {/* El tope va también afuera: con el teclado, el relleno de abajo achica la hoja en vez de empujarla fuera
            de la pantalla. El alto del teclado ya incluye el borde de abajo, que la hoja también deja: se descuenta.
            El de keyboard-controller sigue al teclado también mientras se lo baja con el dedo. */}
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={-insets.bottom} style={{ maxHeight: tope }}>
          <Animated.View entering={reducido ? ENTRA_FUNDIDO : ENTRA_HOJA} style={st.envoltura}>
            <Animated.View style={[st.hoja, { maxHeight: tope, paddingBottom: pie ? 0 : insets.bottom + 16 }, hoja.estilo]} onLayout={hoja.medir} accessibilityViewIsModal onAccessibilityEscape={intentarCerrar}>
              <View style={[StyleSheet.absoluteFill, st.hojaFondo]} pointerEvents="none" />
              <CabezaQueBaja arrastre={hoja} style={st.arriba}>
                <View style={st.asa} />
                <View style={st.cabeza}>
                  <Text style={st.titulo} accessibilityRole="header">{titulo}</Text>
                  {cabeza}
                  <Pressable onPress={intentarCerrar} style={({ pressed }) => [st.cerrar, pressed && st.apretado]} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} hitSlop={8}>
                    <Icono nombre="xmark" tam={13} color="rgba(239, 230, 207, 0.75)" peso="semibold" />
                  </Pressable>
                </View>
              </CabezaQueBaja>
              <ScrollQueBaja arrastre={hoja} contentContainerStyle={st.cuerpo} showsVerticalScrollIndicator={false} scrollsToTop={false}>
                {children}
              </ScrollQueBaja>
              {pie && <View style={[st.pie, { paddingBottom: insets.bottom + 12 }]}>{pie}</View>}
            </Animated.View>
          </Animated.View>
        </KeyboardAvoidingView>
        <AvisoDeLaApp arriba={insets.top + 8} />
      </GestureHandlerRootView>
    </Modal>
  );
}

// El Modal es otra ventana, arriba de la app: el aviso de la app (Secciones.tsx) quedaba tapado.
function AvisoDeLaApp({ arriba }: { arriba: number }) {
  const aviso = useAviso();
  return <AvisoFlotante aviso={aviso} alIrse={quitarAviso} arriba={arriba} />;
}

const st = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end' },
  velo: { backgroundColor: 'rgba(1, 2, 6, 0.6)' },
  envoltura: { flexShrink: 1 },
  hoja: { flexShrink: 1, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#0f1733', borderTopWidth: 1, borderColor: 'rgba(232, 196, 106, 0.2)' },
  // El fondo de la galería (de #0f1733 a #0a1026 y #080c1d), como en la hoja de registro: un velo sin esquinas
  // sobre el color de arriba, así iOS no recorta el degradado.
  hojaFondo: degradado('linear-gradient(180deg, rgba(8, 12, 29, 0) 0%, rgba(8, 12, 29, 0.65) 45%, #080c1d 100%)'),
  // El relleno de arriba es parte de la cabecera: desde ahí también se baja.
  arriba: { paddingTop: 8 },
  asa: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, marginBottom: 12, backgroundColor: 'rgba(239, 230, 207, 0.22)' },
  // Como `.hb-cab` de la galería: el título centrado y la cruz a la derecha, sin correrlo.
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 56, minHeight: 32 },
  titulo: { flexShrink: 1, textAlign: 'center', fontFamily: letras.numeroMedio, fontSize: 17, color: colores.pergamino },
  cerrar: { position: 'absolute', right: 12, top: 0, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.08)' },
  apretado: { opacity: 0.6 },
  cuerpo: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 18 },
  pie: { gap: 10, paddingTop: 12, paddingHorizontal: 20, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)' },
});
