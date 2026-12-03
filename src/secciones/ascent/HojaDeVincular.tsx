// Vincular con Ascent en dos toques (spec/ascent.md, D27), la hoja de la galería (galeria/src/ascent.js):
// al abrirse y cada vez que la app vuelve a primer plano, mira el llavero que comparten las apps del
// equipo. Con la sesión de Ascent, «@usuario · Ascent en este iPhone» y «Vincular»; con Ascent sin
// sesión, el correo y la contraseña de Ascent ya abiertos (18/11: las builds de Ascent de la tienda no dejan
// su sesión, y mandar a abrir Ascent la devolvía acá, sin fin); sin Ascent, «Conseguir Ascent»; sin la
// cuenta de Moss, que hace falta entrar. Siempre, abajo y chico, entrar con la cuenta de Ascent (correo y contraseña, que no
// se guardan). Tiene los colores de Ascent, como la sección, y sube cortada arriba, con la acción en un octágono.

import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { AppState, Modal, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputInstance, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { deAscent, useAscent } from '@/almacen/ascent';
import { hayAscent, irALaAppStore } from '@/lib/ascent';
import { sesionDeAscent, vigente, type SesionCompartida } from '@/lib/llavero';
import { lista, t } from '@/textos';
import { letras } from '@/tema';
import { anunciar } from '../anuncio';
import { CabezaQueBaja, ScrollQueBaja, useBajarParaCerrar } from '../arrastre';
import { Icono } from '../comida/comunes';
import { useCerrarConLasCapas } from '../HojaModal';
import { Aparece } from '../tarjetas';
import { useCampoALaVista } from '../teclado';
import { C } from './colores';
import { Marca } from './Dibujos';
import { Accion, Octogono } from './piezas';
import { vincularConCorreo, type ErrorDeEntrar } from './cuentaDeAscent';
import { olvidarElCodigo } from './vincularDesdeMoss';

type DelIphone = 'mirando' | 'sesion' | 'sinSesion' | 'sinAscent';
type Error = { de: 'llavero' | 'correo'; cual: ErrorDeEntrar };

const DEGRADE = 'linear-gradient(180deg, #0d1018 0%, #07080d 100%)';
/** Las esquinas de arriba, cortadas. */
const CORTE = 16;

/** Lo que se espera a vincular: sin respuesta, es la conexión (antes esperaba para siempre). */
const ESPERA_A_VINCULAR = 15_000;

type AlVincular = { ok: true } | { ok: false; error: ErrorDeEntrar };

/** Lo que contesta, o el error de red si no contesta a tiempo. */
function aTiempo(promesa: Promise<AlVincular>): Promise<AlVincular> {
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<AlVincular>((listo) => {
    reloj = setTimeout(() => listo({ ok: false, error: 'red' }), ESPERA_A_VINCULAR);
  });
  return Promise.race([promesa, tope]).finally(() => clearTimeout(reloj));
}

/** `alCerrar(true)` cuando quedó vinculada: la sección hace entrar la luna en la órbita. */
export function HojaDeVincular({ abierta, alCerrar }: { abierta: boolean; alCerrar: (vinculada: boolean) => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reducido = useReducedMotion();
  const { conCuenta } = useAscent();
  const [iphone, setIphone] = useState<DelIphone>('mirando');
  const [sesion, setSesion] = useState<SesionCompartida | null>(null);
  const [conCorreo, setConCorreo] = useState(false);
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [vinculando, setVinculando] = useState<Error['de'] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const campoDeClave = useRef<TextInputInstance>(null);
  // Se baja con el dedo, salvo mientras vincula: así queda a la vista si salió o no.
  const hoja = useBajarParaCerrar({ alCerrar: () => alCerrar(false), activo: !vinculando, conScroll: abierta });
  const { reiniciar } = hoja;
  useEffect(() => {
    if (!abierta) return;
    reiniciar();
    // Lo que se vincule desde la hoja no se confirma como si fuera del código.
    olvidarElCodigo();
  }, [abierta, reiniciar]);
  // El correo y la clave van al final: con el teclado, el scroll los trae.
  useCampoALaVista(hoja.scroll, hoja.scrollY);
  // Un Modal propio: un aviso o un widget que llevan a otro lado también lo cierran.
  useCerrarConLasCapas(abierta, () => alCerrar(false));
  // Lo que contesta con la hoja ya cerrada (o con otra abierta) no se muestra ni la cierra.
  const sigueAbierta = useRef(abierta);
  useEffect(() => {
    sigueAbierta.current = abierta;
    return () => {
      sigueAbierta.current = false;
    };
  }, [abierta]);

  // El llavero se mira al abrir y al volver de Ascent: al entrar, Ascent deja ahí su sesión.
  useEffect(() => {
    if (!abierta) return;
    let viva = true;
    const mirar = async () => {
      const s = await sesionDeAscent();
      const hay = s && vigente(s) ? true : await hayAscent();
      if (!viva) return;
      setSesion(s && vigente(s) ? s : null);
      setIphone(s && vigente(s) ? 'sesion' : hay ? 'sinSesion' : 'sinAscent');
    };
    mirar().catch(() => {});
    const sub = AppState.addEventListener('change', (e) => {
      if (e === 'active') mirar().catch(() => {});
    });
    return () => {
      viva = false;
      sub.remove();
    };
  }, [abierta]);

  const vista = conCuenta ? iphone : 'sinCuenta';
  const correoPrimero = vista === 'sinSesion';
  const conElCorreo = conCorreo || correoPrimero;
  const listo = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    alCerrar(true);
  };
  const enCamino = useRef(false);
  const vincular = async (de: Error['de'], hacer: () => Promise<AlVincular>) => {
    if (enCamino.current) return;
    enCamino.current = true;
    setVinculando(de);
    setError(null);
    const r = await aTiempo(hacer().catch((): AlVincular => ({ ok: false, error: 'red' })));
    enCamino.current = false;
    setVinculando(null);
    if (!sigueAbierta.current) return;
    if (r.ok) listo();
    else {
      setError({ de, cual: r.error });
      anunciar(t(`ascent.vincularHoja.errores.${r.error}`));
    }
  };
  const conLlavero = () => {
    if (!sesion) return;
    const token = sesion.token;
    vincular('llavero', async () => {
      const r = await deAscent().vincular(token);
      return r.ok ? { ok: true } : r;
    }).catch(() => {});
  };
  const sinDatos = !correo.trim() || !clave;
  const entrar = () => {
    if (sinDatos) return;
    vincular('correo', () => vincularConCorreo(correo, clave)).catch(() => {});
  };
  const flecha = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(conCorreo ? '90deg' : '0deg', { duration: reducido ? 0 : 220 }) }] }));

  const aviso = (de: Error['de']) =>
    error?.de === de ? (
      <Aparece>
        <Text style={st.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{t(`ascent.vincularHoja.errores.${error.cual}`)}</Text>
      </Aparece>
    ) : null;

  return (
    <Modal visible={abierta} transparent animationType={reducido ? 'fade' : 'slide'} onRequestClose={() => alCerrar(false)}>
      <GestureHandlerRootView style={st.fondo}>
        <Animated.View style={[StyleSheet.absoluteFill, st.velo, hoja.velo]} pointerEvents="none" />
        <Pressable style={StyleSheet.absoluteFill} onPress={() => alCerrar(false)} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ maxHeight: height - insets.top - 24 }}>
          <Animated.View style={[st.hoja, { maxHeight: height - insets.top - 24 }, hoja.estilo]} onLayout={hoja.medir} accessibilityViewIsModal onAccessibilityEscape={() => alCerrar(false)}>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <Octogono corte={CORTE} color="#0d1018" soloArriba style={st.borde} />
              <View style={st.fondoDeLaHoja} />
            </View>
            <CabezaQueBaja arrastre={hoja} style={st.arriba}>
            <View style={st.asa} />
            <View style={st.cabeza}>
              <Text style={st.titulo} accessibilityRole="header">{t('ascent.vincularHoja.titulo')}</Text>
              <Pressable onPress={() => alCerrar(false)} style={st.cerrar} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} hitSlop={8}>
                <Icono nombre="xmark" tam={13} color="rgba(239, 230, 207, 0.75)" peso="semibold" />
              </Pressable>
            </View>
            </CabezaQueBaja>
            <ScrollQueBaja arrastre={hoja} contentContainerStyle={[st.cuerpo, { paddingBottom: insets.bottom + 18 }]} showsVerticalScrollIndicator={false} scrollsToTop={false}>
              <Aparece key={vista} style={st.cuenta}>
                <Marca tam={52} />
                <View style={st.quien}>
                  {vista === 'sesion' && sesion ? (
                    <>
                      <Text style={st.quienNombre} numberOfLines={1}>{sesion.nombre ? `@${sesion.nombre.replace(/^@/, '')}` : t('ascent.titulo')}</Text>
                      <Text style={st.quienTexto}>{t('ascent.vincularHoja.enEsteIphone')}</Text>
                    </>
                  ) : vista !== 'mirando' && vista !== 'sesion' ? (
                    <>
                      <Text style={st.quienNombre}>{t(`ascent.vincularHoja.${vista}.titulo`)}</Text>
                      <Text style={st.quienTexto}>{t(`ascent.vincularHoja.${vista}.texto`)}</Text>
                    </>
                  ) : null}
                </View>
              </Aparece>
              {(['deMoss', 'deAscent'] as const).map((k) => (
                <View key={k}>
                  <Text style={st.grupo}>{t(`ascent.vincularHoja.${k}`)}</Text>
                  {lista(k === 'deMoss' ? 'ascent.vincularHoja.mossComparte' : 'ascent.vincularHoja.ascentComparte').map((x) => (
                    <View key={x} style={st.item}>
                      <View style={st.punto} />
                      <Text style={st.itemTexto}>{x}</Text>
                    </View>
                  ))}
                </View>
              ))}
              <Text style={st.nota}>{t('ascent.vincularHoja.nota')}</Text>
              {aviso('llavero')}
              {vista === 'sesion' && (
                <Accion texto={t(vinculando === 'llavero' ? 'ascent.vincularHoja.vinculando' : 'ascent.vincularHoja.vincular')} alTocar={conLlavero} apagado={!!vinculando} estilo={st.boton} />
              )}
              {vista === 'sinAscent' && <Accion texto={t('ascent.vincularHoja.sinAscent.boton')} alTocar={irALaAppStore} estilo={st.boton} />}
              <Pressable onPress={() => alCerrar(false)} style={st.ahoraNo} accessibilityRole="button" hitSlop={8}>
                <Text style={st.ahoraNoTexto}>{t('ascent.vincularHoja.ahoraNo')}</Text>
              </Pressable>
              {vista !== 'sinCuenta' && !correoPrimero && (
                <Pressable
                  onPress={() => {
                    setConCorreo((x) => !x);
                    if (error?.de === 'correo') setError(null);
                  }}
                  style={st.conCorreo}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: conCorreo }}
                  hitSlop={8}
                >
                  <Text style={st.conCorreoTexto}>{t('ascent.vincularHoja.conCorreo')}</Text>
                  <Animated.View style={flecha}>
                    <Icono nombre="chevron.right" tam={11} color={C.sub} peso="semibold" />
                  </Animated.View>
                </Pressable>
              )}
              {conElCorreo && vista !== 'sinCuenta' && (
                <Aparece style={st.form}>
                  <TextInput
                    value={correo}
                    onChangeText={setCorreo}
                    placeholder={t('ascent.vincularHoja.correo')}
                    placeholderTextColor={C.sub}
                    style={st.campo}
                    keyboardType="email-address"
                    keyboardAppearance="dark"
                    clearButtonMode="while-editing"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="username"
                    maxLength={254}
                    returnKeyType="next"
                    // «Siguiente» pasa a la clave sin bajar el teclado; antes lo cerraba.
                    submitBehavior="submit"
                    onSubmitEditing={() => campoDeClave.current?.focus()}
                    accessibilityLabel={t('ascent.vincularHoja.correo')}
                  />
                  <TextInput
                    ref={campoDeClave}
                    value={clave}
                    onChangeText={setClave}
                    placeholder={t('ascent.vincularHoja.clave')}
                    placeholderTextColor={C.sub}
                    style={st.campo}
                    secureTextEntry
                    keyboardAppearance="dark"
                    autoCapitalize="none"
                    autoComplete="current-password"
                    textContentType="password"
                    maxLength={128}
                    returnKeyType="go"
                    onSubmitEditing={entrar}
                    accessibilityLabel={t('ascent.vincularHoja.clave')}
                  />
                  {aviso('correo')}
                  <Pressable
                    onPress={entrar}
                    disabled={sinDatos || !!vinculando}
                    style={[st.entrar, (sinDatos || !!vinculando) && st.apagado]}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: sinDatos || !!vinculando, busy: vinculando === 'correo' }}
                  >
                    {({ pressed }) => (
                      // Un octágono de contorno: el de afuera, del color del borde, y uno adentro, un punto más chico.
                      <Octogono corte={9} color={C.apagado} style={st.entrarCaja}>
                        <Octogono corte={9} color={pressed ? '#171a23' : C.hoja} style={st.entrarAdentro}>
                          <Text style={st.entrarTexto}>{t(vinculando === 'correo' ? 'ascent.vincularHoja.vinculando' : 'ascent.vincularHoja.entrar')}</Text>
                        </Octogono>
                      </Octogono>
                    )}
                  </Pressable>
                  <Text style={st.nota}>{t('ascent.vincularHoja.notaCorreo')}</Text>
                </Aparece>
              )}
            </ScrollQueBaja>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const st = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'flex-end' },
  velo: { backgroundColor: 'rgba(1, 2, 6, 0.6)' },
  hoja: { flexShrink: 1 },
  borde: { height: CORTE },
  fondoDeLaHoja: { flex: 1, ...((Platform.OS === 'web' ? { backgroundImage: DEGRADE } : { experimental_backgroundImage: DEGRADE }) as ViewStyle) },
  // El relleno de arriba es parte de la cabecera: desde ahí también se baja.
  arriba: { paddingTop: 8 },
  asa: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 6, backgroundColor: 'rgba(239, 230, 207, 0.22)' },
  cabeza: { alignItems: 'center', justifyContent: 'center', minHeight: 36, paddingHorizontal: 56 },
  titulo: { fontFamily: letras.numeroMedio, fontSize: 17, color: C.tinta, textAlign: 'center' },
  cerrar: { position: 'absolute', right: 12, top: 0, width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.08)' },
  cuerpo: { paddingHorizontal: 22, paddingTop: 4 },
  cuenta: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 12, paddingBottom: 16, borderBottomWidth: 1, borderColor: C.linea, minHeight: 80 },
  quien: { flex: 1 },
  quienNombre: { fontFamily: letras.texto, fontSize: 18, lineHeight: 22, color: C.tinta },
  quienTexto: { marginTop: 3, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 16.5, color: C.sub },
  grupo: { marginTop: 16, marginBottom: 6, fontFamily: letras.textoMedio, fontSize: 10.5, letterSpacing: 2, textTransform: 'uppercase', color: C.sub },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 3 },
  punto: { width: 4, height: 4, borderRadius: 2, marginTop: 8, marginLeft: 2, backgroundColor: C.claro },
  itemTexto: { flex: 1, fontFamily: letras.texto, fontSize: 14, lineHeight: 19, color: C.tinta },
  nota: { marginTop: 16, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: C.sub },
  error: { marginTop: 16, fontFamily: letras.texto, fontSize: 13, lineHeight: 18, color: C.ambar },
  boton: { marginTop: 18 },
  apagado: { opacity: 0.6 },
  ahoraNo: { alignSelf: 'center', marginTop: 12, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: 'rgba(232, 236, 246, 0.42)' },
  ahoraNoTexto: { fontFamily: letras.texto, fontSize: 13.5, color: C.tinta },
  conCorreo: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 20, paddingVertical: 6 },
  conCorreoTexto: { fontFamily: letras.texto, fontSize: 12.5, color: C.sub },
  form: { marginTop: 12, gap: 8 },
  campo: { minHeight: 46, paddingHorizontal: 14, borderWidth: 1, borderColor: C.lineaFuerte, backgroundColor: 'rgba(232, 236, 246, 0.04)', fontFamily: letras.texto, fontSize: 15, color: C.tinta },
  entrar: { marginTop: 10 },
  entrarCaja: { minHeight: 46, padding: 1 },
  entrarAdentro: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  entrarTexto: { fontFamily: letras.textoMedio, fontSize: 14.5, letterSpacing: 0.15, color: C.tinta },
});
