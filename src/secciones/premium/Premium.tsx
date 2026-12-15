// La pantalla de pago y «Tu suscripción», las de la galería (galeria/src/suscripcion.js; spec/suscripcion.md).
// Toda Moss es de pago, con 7 días gratis: aparece al terminar la entrada, después de la meta, y cuando se
// queda sin acceso. No se salta y no borra nada: exportar, cerrar sesión, borrar la cuenta, restaurar, los
// términos y la privacidad siempre están. Lo que Apple pide está a la vista y sin letra chica: el nombre y la
// duración de cada plan, lo que se cobra como lo más grande (lo que equivale, abajo y en chico), cuánto dura
// la prueba y lo que se cobra después, junto al botón.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type AlertButton, type ScrollViewInstance, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, FadeOut, ReduceMotion, SlideInDown, SlideOutDown, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { elAlmacen } from '@/almacen';
import { claveDelDia, partesDe, type ClaveDia } from '@/dominio/fechas';
import { DIA_DEL_AVISO, DIAS_DE_PRUEBA, diasDePrueba, MESES_DE_REGALO, planDe, tieneAcceso, type Plan } from '@/dominio/premium';
import type { Tramo } from '@/dominio/sueno';
import { accesoActual, accesoDe, administrarSuscripcion, comprar, contestoApple, finDelRegaloDe, hayCompras, leerPrecios, pedirLosPreciosQueFalten, planQueSePuede, precioDelPlan, preciosDe, restaurar, seSabeElAcceso, suscripcionActual, useEstadoDePremium, type EstadoDePremium } from '@/lib/premium';
import { abrirPagina } from '@/lib/sitio';
import { pedirPermisoDeAvisos, programarAvisos } from '@/recordatorios/programar';
import { idioma, lista, plural, t } from '@/textos';
import { colores, letras } from '@/tema';
import { COLOR_DE_MACRO, Icono, MACROS } from '../comida/comunes';
import { duracion, fechaDiaMes, fechaLarga, numero, useNumeros } from '../comida/datos';
import { Luna } from '../comida/Luna';
import { Hipnograma } from '../graficos/Graficos';
import { anunciar } from '../anuncio';
import { HojaModal } from '../HojaModal';
import { ENTRA_FUNDIDO, SALE_FUNDIDO } from '../movimiento';
import { borrarLaCuenta, exportarTodo, salirDeLaCuenta } from '../perfil/cuenta';
import { ACOMODA, Aparece, Parrafo } from '../tarjetas';

/** La noche del ejemplo: 5 h 40 dormidas, la misma de la galería. */
const NOCHE_CORTA: { desde: number; hasta: number; dormido: number; tramos: Tramo[] } = {
  desde: 0,
  hasta: 352,
  dormido: 340,
  tramos: [
    { etapa: 'nucleo', desde: 0, hasta: 28 }, { etapa: 'profundo', desde: 28, hasta: 62 }, { etapa: 'nucleo', desde: 62, hasta: 96 }, { etapa: 'rem', desde: 96, hasta: 112 },
    { etapa: 'nucleo', desde: 112, hasta: 150 }, { etapa: 'profundo', desde: 150, hasta: 176 }, { etapa: 'nucleo', desde: 176, hasta: 212 }, { etapa: 'despierto', desde: 212, hasta: 224 },
    { etapa: 'nucleo', desde: 224, hasta: 262 }, { etapa: 'rem', desde: 262, hasta: 296 }, { etapa: 'nucleo', desde: 296, hasta: 336 }, { etapa: 'rem', desde: 336, hasta: 352 },
  ],
};

/** La bienvenida del regalo se ve una vez, en este teléfono. La clave es nueva: la del regalo para siempre nadie la vio. */
const REGALO_AVISADO = 'moss:bienvenidaDelRegalo';

type Vista = 'pago' | 'listo' | 'restaurada' | 'regalo' | 'novedades';
type Pedido = { abierta: boolean; vista: Vista; vez: number; despues?: () => void; alOlvidar?: () => void };
let pedido: Pedido = { abierta: false, vista: 'pago', vez: 0 };
const oyentes = new Set<() => void>();
const suscribir = (o: () => void) => {
  oyentes.add(o);
  return () => { oyentes.delete(o); };
};
function cambiar(nuevo: Partial<Pedido>) {
  pedido = { ...pedido, ...nuevo };
  oyentes.forEach((o) => o());
}
// Mientras dura una compra, lo que Apple va contestando no cambia la pantalla: la cambia el final de la compra.
let enCompra = false;
/** Si esta pantalla está a la vista (lo mismo que decide PantallaPremium): mientras, Moss no se recarga sola (lib/actualizaciones.ts). */
export const pagoALaVista = () => hayCompras() && (pedido.abierta || (seSabeElAcceso() && !tieneAcceso(accesoActual())));

/** Queda abierta aunque Apple conteste que ya hay acceso: la cierra «Seguir». Devuelve cómo estaba. */
function quedarAbierta() {
  const antes = pedido.abierta;
  enCompra = true;
  cambiar({ abierta: true });
  return antes;
}

/**
 * Al final de la entrada, después de la meta: quien tiene acceso sigue de largo. `alOlvidar`: si desde
 * acá se borra la cuenta o se cierra la sesión, la entrada empieza de nuevo.
 */
export function ofrecerPremium(despues: () => void, alOlvidar?: () => void) {
  if (!hayCompras()) {
    despues();
    return;
  }
  contestoApple().then(() => {
    // Si Apple no contestó a tiempo, no aparece la pantalla de pago (spec/suscripcion.md): si después dice que
    // no hay acceso, aparece entonces.
    if (!seSabeElAcceso() || tieneAcceso(accesoActual())) despues();
    else cambiar({ abierta: true, vista: 'pago', vez: pedido.vez + 1, despues, alOlvidar });
  }).catch(() => {});
}

function cerrar() {
  const { despues } = pedido;
  pedido = { abierta: false, vista: 'pago', vez: pedido.vez + 1 };
  oyentes.forEach((o) => o());
  despues?.();
}

/** «Mira lo nuevo» otra vez, desde Tu suscripción. */
export function verLoNuevo() {
  cambiar({ abierta: true, vista: 'novedades', vez: pedido.vez + 1 });
}

/** Se borró la cuenta o se cerró la sesión desde acá: vuelve la entrada, desde el principio. */
function olvidado() {
  const { alOlvidar } = pedido;
  pedido = { abierta: false, vista: 'pago', vez: pedido.vez + 1 };
  oyentes.forEach((o) => o());
  alOlvidar?.();
}

/** Un degradado de fondo: en la web es CSS, en el teléfono el de React Native (como en Sueño). */
const degradado = (g: string) => (Platform.OS === 'web' ? { backgroundImage: g } : { experimental_backgroundImage: g }) as ViewStyle;
const FONDO = degradado('linear-gradient(180deg, rgb(24, 34, 70) 0%, rgb(9, 12, 26) 45%)');
/** Lo que se desliza se funde en el pie (su mismo color) antes de llegar a él. */
const FUNDIDO = degradado('linear-gradient(180deg, rgba(9, 12, 26, 0) 0%, rgba(9, 12, 26, 0.9) 100%)');
const ALTO_DEL_FUNDIDO = 28;

// ------------------------------------------------------------------ los precios
/** Lo que cuesta, para la introducción: `dias` es 0 si esta cuenta de Apple ya usó la prueba. */
export function usePreciosDeLaEntrada() {
  const e = useEstadoDePremium();
  // Si al abrir Moss no llegaron, se vuelven a pedir al llegar a lo que cuesta.
  useEffect(pedirLosPreciosQueFalten, []);
  const p = preciosDe(e);
  return { anual: p.anual, mensual: p.mensual, dias: e.productos.anual ? e.productos.anual.prueba : DIAS_DE_PRUEBA };
}

// ------------------------------------------------------------------ las piezas
/**
 * Comida y sueño juntos, con un ejemplo: la noche de ayer y lo que eso le dice al día de hoy (lo dice
 * Comida, lineaDeNocheCorta). En la entrada, en grande (`medidas`) y con la estrella bajando (`baja`).
 */
export function EjemploDeJuntos({ ancho, medidas, baja }: { ancho: number; medidas?: { relleno: number; noche: number; hilo: number; margen: number }; baja?: [number, number] }) {
  const reducido = useReducedMotion();
  const numeros = useNumeros();
  const conEstrella = !!baja && !reducido;
  const relleno = medidas?.relleno ?? 14;
  const llega = conEstrella ? baja[0] + baja[1] - 150 : 0;
  const entra = conEstrella ? FadeIn.delay(llega).duration(600) : undefined;
  // Las barras de los macros se llenan al aparecer, como en Inicio.
  const lleno = useSharedValue(reducido ? 1 : 0);
  useEffect(() => {
    if (!reducido) lleno.set(withDelay(llega + 200, withTiming(1, { duration: 1100, easing: Easing.bezier(0.2, 0.7, 0.2, 1) })));
  }, [lleno, llega, reducido]);
  return (
    <View style={[st.juntos, { paddingHorizontal: relleno, paddingVertical: medidas?.relleno ?? 12 }]}>
      <View style={[st.juntosFila, medidas && { height: medidas.noche }]}>
        <View style={st.juntosColumna}>
          <Text style={st.juntosRotulo}>{t('suscripcion.ejemplo.anoche')}</Text>
          <Text style={st.juntosCifra}>{duracion(NOCHE_CORTA.dormido)}</Text>
        </View>
        <Hipnograma desde={NOCHE_CORTA.desde} hasta={NOCHE_CORTA.hasta} tramos={NOCHE_CORTA.tramos} ancho={Math.max(80, ancho - 2 * relleno - 110)} alto={medidas?.noche ?? 40} />
      </View>
      <Animated.View entering={conEstrella ? FadeIn.delay(baja[0]).duration(baja[1]) : undefined} style={[st.juntosUnion, medidas && { height: medidas.hilo, marginVertical: medidas.margen }]} />
      {/* Hoy: lo comido con sus macros y lo que la noche le dice al día, como en la galería. */}
      <Animated.View entering={entra} style={st.juntosFila}>
        <View style={st.juntosLuna}><Luna tam={48} fraccion={DIA_DEL_EJEMPLO.kcal / DIA_DEL_EJEMPLO.meta} ms={0} /></View>
        <View style={st.juntosColumna}>
          <Text style={st.juntosRotulo}>{t('suscripcion.ejemplo.hoy')}</Text>
          {numeros && (
            <Text style={st.juntosCifra}>
              {`${numero(DIA_DEL_EJEMPLO.kcal)} kcal`}
              <Text style={st.juntosDeMeta}>{`  ${t('suscripcion.ejemplo.deMeta', { meta: numero(DIA_DEL_EJEMPLO.meta) })}`}</Text>
            </Text>
          )}
        </View>
      </Animated.View>
      <Animated.View entering={entra} style={st.juntosMacros}>
        {MACROS.map((m) => (
          <View key={m} style={st.juntosMacro}>
            <View style={st.juntosMacroNombre}>
              <View style={[st.juntosMacroPunto, { backgroundColor: COLOR_DE_MACRO[m] }]} />
              {/* «Carbohidratos» no entra en su tercio a 320, ni achicada: va el nombre corto, como en Comida, y VoiceOver lo dice entero. */}
              <Text style={st.juntosMacroTexto} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} accessibilityLabel={t(`comida.${m}`)}>{m === 'carbohidratos' ? t('comida.carbohidratosCorto') : t(`comida.${m}`)}</Text>
            </View>
            <BarraDeMacro color={COLOR_DE_MACRO[m]} k={Math.min(1, DIA_DEL_EJEMPLO.macros[m][0] / DIA_DEL_EJEMPLO.macros[m][1])} lleno={lleno} />
            {numeros && <Text style={st.juntosMacroGramos} numberOfLines={1}>{t('comida.gramosDe', { n: numero(DIA_DEL_EJEMPLO.macros[m][0]), meta: numero(DIA_DEL_EJEMPLO.macros[m][1]) })}</Text>}
          </View>
        ))}
      </Animated.View>
      <Animated.Text entering={entra} style={st.juntosDice}>{t('suscripcion.ejemplo.hambre', { h: duracion(NOCHE_CORTA.dormido) })}</Animated.Text>
    </View>
  );
}

/** El día del ejemplo: lo comido hasta ahora y la meta, en kcal y en gramos de cada macro. */
const DIA_DEL_EJEMPLO = { kcal: 1250, meta: 2300, macros: { proteina: [66, 140], carbohidratos: [155, 260], grasas: [40, 70] } } as const;

function BarraDeMacro({ color, k, lleno }: { color: string; k: number; lleno: { get: () => number } }) {
  const estilo = useAnimatedStyle(() => ({ width: `${k * lleno.get() * 100}%` }));
  return (
    <View style={st.juntosBarra}>
      <Animated.View style={[st.juntosBarraLlena, { backgroundColor: color }, estilo]} />
    </View>
  );
}

/** Lo que pasa en la prueba: hoy, el aviso del día 5 (lo programa recordatorios/programar.ts) y el cobro. */
function LineaDePrueba({ dias, precio }: { dias: number; precio: string }) {
  const puntos = [
    { titulo: t('suscripcion.linea.hoy'), texto: t('suscripcion.linea.hoyTexto'), hoy: true },
    { titulo: t('suscripcion.linea.dia', { n: dias - (DIAS_DE_PRUEBA - DIA_DEL_AVISO) }), texto: t('suscripcion.linea.avisoTexto') },
    { titulo: t('suscripcion.linea.dia', { n: dias }), texto: t('suscripcion.linea.cobroTexto', { precio }) },
  ];
  return (
    <View style={st.linea}>
      <View style={st.lineaHilo} />
      {puntos.map((p, i) => (
        <View key={i} style={st.lineaPunto}>
          <View style={[st.lineaNodo, p.hoy && st.lineaNodoHoy]} />
          {/* Lo que cambia (el plan, el precio de Apple cuando llega, los días) pasa al nuevo con un fundido. */}
          <Animated.Text key={p.titulo} entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO} style={st.lineaTitulo}>{p.titulo}</Animated.Text>
          <Animated.Text key={p.texto} entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO} style={st.lineaTexto}>{p.texto}</Animated.Text>
        </View>
      ))}
    </View>
  );
}

/** Cada plan es media pantalla: más grande que esto, el precio no entra ni achicado y se cortaría («USD…»). */
const LETRA_DEL_PLAN = 1.6;
/** «Recomendado» va encima del borde del plan: más grande, tocaría el nombre. */
const LETRA_DE_LA_ETIQUETA = 1.3;

function OpcionDePlan({ plan, precio, debajo, elegido, alElegir, atenuado }: { plan: Plan; precio: string; debajo: string[]; elegido: boolean; alElegir: () => void; atenuado: boolean }) {
  // El borde pasa al otro plan de a poco, y el plan se enciende de a poco cuando llega su precio.
  const caja = useAnimatedStyle(() => ({
    borderColor: withTiming(elegido ? colores.oro : 'rgba(239, 230, 207, 0.16)', { duration: 200 }),
    backgroundColor: withTiming(elegido ? 'rgba(232, 196, 106, 0.08)' : 'rgba(232, 196, 106, 0)', { duration: 200 }),
    opacity: withTiming(atenuado ? 0.5 : 1, { duration: 200, reduceMotion: ReduceMotion.Never }),
  }), [elegido, atenuado]);
  return (
    <Pressable onPress={alElegir} style={st.planCaja} accessibilityRole="radio" accessibilityState={{ checked: elegido }}>
      <Animated.View layout={ACOMODA} style={[st.plan, caja]}>
        <Text style={st.planNombre} maxFontSizeMultiplier={LETRA_DEL_PLAN}>{t(`suscripcion.${plan}.nombre`)}</Text>
        {/* Lo que se cobra es lo más grande; lo que equivale, abajo y en chico (lo pide Apple). Cuando llega el
            precio de Apple, el de respaldo se va y el nuevo entra con un fundido, y el ahorro que deja de valer se va igual. */}
        <Animated.Text key={precio} entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO} style={st.planPrecio} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} maxFontSizeMultiplier={LETRA_DEL_PLAN}>{precio}</Animated.Text>
        <Text style={st.planPor} maxFontSizeMultiplier={LETRA_DEL_PLAN}>{t(`suscripcion.${plan}.por`)}</Text>
        {debajo.map((d, i) => <Animated.Text key={d} entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO} style={[st.planDetalle, plan === 'anual' && i === 1 && st.planAhorro]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} maxFontSizeMultiplier={LETRA_DEL_PLAN}>{d}</Animated.Text>)}
      </Animated.View>
      {plan === 'anual' && <View style={st.reco}><Text style={st.recoTexto} maxFontSizeMultiplier={LETRA_DE_LA_ETIQUETA}>{t('suscripcion.anual.recomendado')}</Text></View>}
    </Pressable>
  );
}

function Enlace({ texto, alTocar, peligro, rol = 'button' }: { texto: string; alTocar: () => void; peligro?: boolean; rol?: 'button' | 'link' }) {
  return (
    <Pressable onPress={alTocar} accessibilityRole={rol} hitSlop={6}>
      <Text style={[st.enlace, peligro && st.enlacePeligro]}>{texto}</Text>
    </Pressable>
  );
}

// Lo que no se paga: llevarse los datos, salir y borrar la cuenta (guía 5.1.1 de Apple).
const exportar = () => { exportarTodo(elAlmacen().estado().hoy).catch(() => Alert.alert(t('perfil.errorExportar'))); };
const salir = () => Alert.alert(t('perfil.cerrarSesionTitulo'), t('perfil.cerrarSesionTexto'), [
  { text: t('comun.cancelar'), style: 'cancel' },
  { text: t('perfil.cerrarSesion'), style: 'destructive', onPress: () => salirDeLaCuenta(olvidado) },
]);
const borrar = () => {
  Alert.alert(t('perfil.borrarCuentaTitulo'), t('perfil.borrarCuentaTexto'), [
    { text: t('comun.cancelar'), style: 'cancel' },
    {
      text: t('perfil.borrar'),
      style: 'destructive',
      onPress: () => {
        // null: canceló la hoja de Apple, no se dice nada.
        borrarLaCuenta().then((ok) => {
          if (ok) olvidado();
          else if (ok === false) Alert.alert(t('perfil.errorBorrar'));
        }).catch(() => Alert.alert(t('perfil.errorBorrar')));
      },
    },
  ]);
};

/** Cuando venció, a la vista: sus datos siguen ahí, y se los puede llevar sin pagar. */
function TuCuenta() {
  return (
    <View style={st.cuenta}>
      <Text style={st.cuentaTitulo}>{t('suscripcion.cuenta.titulo')}</Text>
      <View style={st.enlaces}>
        <Enlace texto={t('suscripcion.cuenta.exportar')} alTocar={exportar} />
        <Enlace texto={t('suscripcion.cuenta.cerrarSesion')} alTocar={salir} />
        <Enlace texto={t('suscripcion.cuenta.borrar')} alTocar={borrar} peligro />
      </View>
    </View>
  );
}

/** Para quien recién llega, un enlace más: abre la hoja de acciones de iOS. */
function abrirCuenta() {
  if (Platform.OS !== 'ios') return;
  ActionSheetIOS.showActionSheetWithOptions(
    { options: [t('suscripcion.cuenta.exportar'), t('suscripcion.cuenta.cerrarSesion'), t('suscripcion.cuenta.borrar'), t('comun.cancelar')], destructiveButtonIndex: 2, cancelButtonIndex: 3, userInterfaceStyle: 'dark' },
    (i) => {
      if (i === 0) exportar();
      else if (i === 1) salir();
      else if (i === 2) borrar();
    },
  );
}

// ------------------------------------------------------------------ la pantalla de pago
/** Lo que pasó con lo último que se tocó (suscripcion.notas). */
type NotaDelPago = 'cancelada' | 'pendiente' | 'error' | 'nada' | 'errorRestaurar';
/** Hasta qué parte del alto llega el pie: con la letra normal entra entero, y lo de arriba sigue a la vista. */
const PIE_MAXIMO = 0.75;

function Pago({ e }: { e: EstadoDePremium }) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [elegido, setElegido] = useState<Plan>('anual');
  // Si el plan elegido no tiene precio y el otro sí, queda el otro, y ya no vuelve solo (planQueSePuede).
  const [loEligio, setLoEligio] = useState(false);
  const plan = planQueSePuede(elegido, loEligio, e.productos);
  if (plan !== elegido) setElegido(plan);
  const [ocupado, setOcupado] = useState(false);
  // Restaurando, «Empezar» no se toca (sin cambiar lo que dice): las dos a la vez pedían dos veces la cuenta de Apple.
  const [restaurando, setRestaurando] = useState(false);
  // El segundo toque llega antes de que el estado se dibuje: esto lo frena ya.
  const enCamino = useRef(false);
  const [nota, setNota] = useState<NotaDelPago | null>(null);
  // La nota se ve y, con VoiceOver, se dice.
  const decir = (n: NotaDelPago) => {
    setNota(n);
    anunciar(t(`suscripcion.notas.${n}`));
  };
  const acceso = accesoDe(e);
  const vencida = acceso === 'vencida';
  const p = preciosDe(e);
  const producto = e.productos[plan];
  // Sin saber todavía, se promete solo a quien nunca tuvo una: Apple dice al final si le corresponde.
  const dias = producto ? producto.prueba : vencida ? 0 : DIAS_DE_PRUEBA;
  const conPrueba = dias > 0;
  // Sin el precio de Apple no se compra. Hasta que contesta la primera vez, se espera; después se dice por qué
  // falta (no «sin conexión» si contestó) y se deja reintentar. Mientras la pantalla está abierta se piden solos.
  const delPlan = precioDelPlan(e, plan);
  const esperando = delPlan === 'esperando';
  const sinPrecio = !producto && !esperando;
  const [reintentando, setReintentando] = useState(false);
  useEffect(pedirLosPreciosQueFalten, []);
  const reintentar = () => {
    // La nota de antes no tapa por qué falta el precio. Si el pedido en camino ya lleva un rato, sale otro.
    setNota(null);
    setReintentando(true);
    leerPrecios(true).catch(() => {}).finally(() => setReintentando(false));
  };
  const elegir = (otro: Plan) => {
    // La nota de antes era del otro plan.
    if (otro !== plan) setNota(null);
    setElegido(otro);
    setLoEligio(true);
  };
  const precio = plan === 'anual' ? p.anual : p.mensual;
  const precioCon = t(`suscripcion.${plan}.precioDe`, { precio });

  const empezar = async () => {
    if (enCamino.current || !producto) return;
    enCamino.current = true;
    setOcupado(true);
    setNota(null);
    const antes = quedarAbierta();
    const r = await comprar(plan);
    enCompra = false;
    enCamino.current = false;
    setOcupado(false);
    if (r === 'comprado') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      cambiar({ vista: 'listo' });
      return;
    }
    cambiar({ abierta: antes });
    decir(r === 'cancelado' ? 'cancelada' : r === 'pendiente' ? 'pendiente' : 'error');
  };
  const alRestaurar = async () => {
    if (enCamino.current) return;
    enCamino.current = true;
    setRestaurando(true);
    setNota(null);
    const antes = quedarAbierta();
    const r = await restaurar();
    enCompra = false;
    enCamino.current = false;
    setRestaurando(false);
    if (r === 'restaurada') {
      cambiar({ vista: 'restaurada' });
      return;
    }
    cambiar({ abierta: antes });
    decir(r === 'nada' ? 'nada' : 'errorRestaurar');
  };
  // Por qué falta el precio va aparte de lo que pasó con lo último que se tocó: «No hay nada para restaurar» no lo
  // tapa. Si las dos dicen que la App Store no contesta, queda la de lo último.
  const motivo = sinPrecio && !(nota === 'errorRestaurar' && delPlan === 'sinRespuesta');
  const enEspera = ocupado || esperando || reintentando;
  const apagado = enEspera || restaurando;
  const accion = sinPrecio ? t('suscripcion.reintentar') : conPrueba ? t('suscripcion.empezar', { n: dias }) : t('suscripcion.suscribirme');
  const legal = conPrueba ? t('suscripcion.legal', { n: dias, precio: precioCon }) : t('suscripcion.legalSinPrueba', { precio: precioCon });
  // Apagarse y encenderse es un fundido: también con Reducir movimiento.
  const boton = useAnimatedStyle(() => ({ opacity: withTiming(apagado ? 0.5 : 1, { duration: 200, reduceMotion: ReduceMotion.Never }) }), [apagado]);

  return (
    <Animated.View exiting={FadeOut.duration(160).reduceMotion(ReduceMotion.Never)} style={st.pantalla}>
      <ScrollView style={st.scroll} contentContainerStyle={[st.adentro, { paddingTop: insets.top + 18 }]} showsVerticalScrollIndicator={false}>
        <Text style={st.titulo} accessibilityRole="header">{vencida ? t(e.ultima?.prueba ? 'suscripcion.vencida.tituloPrueba' : 'suscripcion.vencida.titulo') : t('suscripcion.pago.titulo')}</Text>
        <Text style={st.bajada}>{vencida ? t('suscripcion.vencida.texto') : t('suscripcion.pago.texto')}</Text>
        {vencida ? <TuCuenta /> : <EjemploDeJuntos ancho={width - 40} />}
        <View style={st.todo}>
          <Text style={st.todoTitulo}>{t('suscripcion.pago.todoTitulo')}</Text>
          {lista('suscripcion.pago.todo').map((texto) => (
            <View key={texto} style={st.todoFila}>
              <View style={st.rombo} />
              <Text style={st.todoTexto}>{texto}</Text>
            </View>
          ))}
        </View>
        {conPrueba && !vencida && <Aparece><LineaDePrueba dias={dias} precio={precio} /></Aparece>}
      </ScrollView>
      {/* En una pantalla chica lo de arriba queda debajo de los planes, cortado: el fundido dice que sigue. */}
      <View style={[st.fundido, FUNDIDO]} pointerEvents="none" />
      {/* Cuando entra o sale la nota (o el ahorro), el pie crece o se achica de a poco: sube su borde de arriba y lo
          de abajo de la nota se queda donde estaba. Con la letra muy grande no entra: llega a un tope y se desliza,
          para llegar a Restaurar y a los enlaces. */}
      <Animated.View layout={ACOMODA} style={[st.pie, { maxHeight: height * PIE_MAXIMO }]}>
        <ScrollView contentContainerStyle={[st.pieAdentro, { paddingBottom: insets.bottom + 8 }]} alwaysBounceVertical={false}>
          <View style={st.planes} accessibilityRole="radiogroup">
            {/* Cada plan queda atenuado hasta que llega su precio de Apple: el de respaldo no se muestra como si fuera el suyo. */}
            <OpcionDePlan plan="anual" precio={p.anual} debajo={[t('suscripcion.anual.porMes', { mes: p.porMes }), ...(p.ahorro === null ? [] : [t('suscripcion.anual.ahorro', { ahorro: p.ahorro })])]} elegido={plan === 'anual'} alElegir={() => elegir('anual')} atenuado={!e.productos.anual} />
            <OpcionDePlan plan="mensual" precio={p.mensual} debajo={[t('suscripcion.mensual.detalle')]} elegido={plan === 'mensual'} alElegir={() => elegir('mensual')} atenuado={!e.productos.mensual} />
          </View>
          {nota && (
            <Aparece key={nota}>
              <Text style={st.nota} accessibilityLiveRegion="polite">{t(`suscripcion.notas.${nota}`)}</Text>
            </Aparece>
          )}
          {motivo && (
            <Aparece key={delPlan}>
              <Text style={st.nota} accessibilityLiveRegion="polite">{t(delPlan === 'faltaEnLaTienda' ? 'suscripcion.notas.sinPrecios' : 'suscripcion.notas.sinConexion')}</Text>
            </Aparece>
          )}
          <Animated.View layout={ACOMODA} style={boton}>
            <Pressable
              onPress={() => { if (sinPrecio) reintentar(); else empezar().catch(() => {}); }}
              disabled={apagado}
              style={({ pressed }) => [st.principal, pressed && st.principalApretado]}
              accessibilityRole="button"
              accessibilityLabel={enEspera ? t('suscripcion.enCurso') : accion}
              accessibilityState={{ busy: enEspera || restaurando, disabled: apagado }}
            >
              <Animated.Text key={accion} entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO} style={st.principalTexto}>{accion}</Animated.Text>
              {/* Mientras espera, la ruedita y «Un momento…» pasan por encima con un fundido, y se van igual. */}
              {enEspera && (
                <Animated.View entering={ENTRA_FUNDIDO} exiting={SALE_FUNDIDO} style={[StyleSheet.absoluteFill, st.principal]}>
                  <ActivityIndicator color="#0b0f1d" />
                  <Text style={st.principalTexto}>{t('suscripcion.enCurso')}</Text>
                </Animated.View>
              )}
            </Pressable>
          </Animated.View>
          {/* Cambia con el plan y cuando llega el precio de Apple: lo viejo se va y lo nuevo entra con un fundido. */}
          <Aparece key={legal}>
            <Text style={st.legal}>{legal}</Text>
          </Aparece>
          <Animated.Text layout={ACOMODA} style={st.renovacion}>{t('suscripcion.renovacion')}</Animated.Text>
          <Animated.View layout={ACOMODA} style={st.enlaces}>
            <Enlace texto={t('suscripcion.restaurar')} alTocar={() => { alRestaurar().catch(() => {}); }} />
            <Enlace texto={t('suscripcion.terminos')} alTocar={() => abrirPagina('terminos')} rol="link" />
            <Enlace texto={t('suscripcion.privacidad')} alTocar={() => abrirPagina('privacidad')} rol="link" />
            {!vencida && <Enlace texto={t('suscripcion.cuenta.titulo')} alTocar={abrirCuenta} />}
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </Animated.View>
  );
}

// ------------------------------------------------------------------ después de pagar, restaurar o el regalo
function Listo({ titulo, texto, nota }: { titulo: string; texto: string; nota?: string | null }) {
  const insets = useSafeAreaInsets();
  return (
    <Animated.View entering={FadeIn.duration(320).reduceMotion(ReduceMotion.Never)} style={st.pantalla}>
      {/* Con la letra muy grande no entra: se desliza hasta «Seguir». Va centrado: cuando llega la nota de los avisos, lo
          demás se corre de a poco para hacerle lugar. */}
      <ScrollView contentContainerStyle={[st.listo, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]} alwaysBounceVertical={false}>
        {/* Girada adentro: en la web, lo que se corre usa transform y le sacaba el giro. */}
        <Animated.View layout={ACOMODA}><View style={st.estrella} /></Animated.View>
        <Animated.Text layout={ACOMODA} style={st.listoTitulo} accessibilityRole="header">{titulo}</Animated.Text>
        <Animated.Text layout={ACOMODA} style={st.listoTexto}>{texto}</Animated.Text>
        {!!nota && <Aparece><Text style={st.listoNota}>{nota}</Text></Aparece>}
        <Animated.View layout={ACOMODA} style={st.listoBoton}>
          <Pressable onPress={cerrar} style={({ pressed }) => [st.principal, pressed && st.principalApretado]} accessibilityRole="button">
            <Text style={st.principalTexto}>{t('suscripcion.listo.seguir')}</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
}

function ListoDeLaCompra({ e }: { e: EstadoDePremium }) {
  const s = e.suscripcion;
  const plan = s ? planDe(s) : 'anual';
  const precioCon = t(`suscripcion.${plan}.precioDe`, { precio: preciosDe(e)[plan] });
  const [sinAvisos, setSinAvisos] = useState(false);
  const enPrueba = !!s?.prueba;
  useEffect(() => {
    // Para poder avisar antes de que termine la prueba, como dice la pantalla.
    if (!enPrueba) return;
    pedirPermisoDeAvisos().then((si) => {
      setSinAvisos(!si);
      if (si) programarAvisos(elAlmacen().estado()).catch(() => {});
    }).catch(() => setSinAvisos(true));
  }, [enPrueba]);
  if (!s?.prueba) return <Listo titulo={t('suscripcion.listo.tituloSinPrueba')} texto={t('suscripcion.listo.textoSinPrueba', { precio: precioCon })} />;
  return (
    <Listo
      titulo={t('suscripcion.listo.titulo', { n: diasDePrueba(s, e.leido) })}
      texto={t('suscripcion.listo.texto', { fecha: fechaLarga(claveDelDia(new Date(s.vence))), precio: precioCon })}
      nota={sinAvisos ? t('suscripcion.listo.sinAvisos') : null}
    />
  );
}

// ------------------------------------------------------------------ el regalo de 3 meses (galería 58, aprobada el 22/11/2026)
/** «14 de febrero». */
function diaYMes(dia: ClaveDia): string {
  const p = partesDe(dia);
  return t('suscripcion.bienvenida.fecha', { num: p.dia, mes: lista('fecha.meses')[p.mes] });
}

/** El cielo de la bienvenida: [x %, y %, demora en segundos], como en la galería. */
const ESTRELLAS_DEL_REGALO: [number, number, number][] = [[12, 18, 0], [84, 12, 0.9], [22, 34, 1.7], [70, 30, 0.4], [8, 62, 2.3], [90, 58, 1.2], [30, 84, 2.8], [76, 80, 0.7], [50, 8, 2]];

function Titila({ x, y, demora, reducido }: { x: number; y: number; demora: number; reducido: boolean }) {
  const brillo = useSharedValue(reducido ? 0.45 : 0);
  useEffect(() => {
    if (reducido) return;
    const vaivien = { duration: 1600, easing: Easing.inOut(Easing.ease) };
    brillo.set(withDelay(demora * 1000, withRepeat(withSequence(withTiming(0.8, vaivien), withTiming(0, vaivien)), -1)));
  }, [brillo, demora, reducido]);
  const estilo = useAnimatedStyle(() => ({ opacity: brillo.get(), transform: [{ scale: 0.6 + 0.5 * brillo.get() }] }));
  return <Animated.View style={[st.bvPunto, { left: `${x}%`, top: `${y}%` }, estilo]} />;
}

/** La estrella nace girando y pasando un poco de su tamaño. */
function EstrellaQueNace({ reducido }: { reducido: boolean }) {
  const k = useSharedValue(reducido ? 1 : 0);
  useEffect(() => {
    if (!reducido) k.set(withDelay(150, withTiming(1, { duration: 900, easing: Easing.bezier(0.2, 0.9, 0.3, 1.25) })));
  }, [k, reducido]);
  const estilo = useAnimatedStyle(() => ({ opacity: Math.min(1, k.get()), transform: [{ rotate: `${-135 + 180 * k.get()}deg` }, { scale: k.get() }] }));
  return <Animated.View style={[st.bvEstrella, estilo]} />;
}

/** Uno de los tres meses de la línea: se llena después del anterior. */
function MesQueSeLlena({ demora, reducido }: { demora: number; reducido: boolean }) {
  const k = useSharedValue(reducido ? 1 : 0);
  useEffect(() => {
    if (!reducido) k.set(withDelay(demora, withTiming(1, { duration: 400 })));
  }, [k, demora, reducido]);
  const estilo = useAnimatedStyle(() => ({ width: `${k.get() * 100}%` }));
  return (
    <View style={st.bvMes}>
      <Animated.View style={[st.bvMesLleno, LLENO, estilo]} />
    </View>
  );
}
const LLENO = degradado('linear-gradient(90deg, #e8c46a, #f6e3a6)');

/** «¡Felicidades!»: quien ya tenía cuenta, una vez. Cada cosa entra después de la anterior. */
function Bienvenida({ fin }: { fin: ClaveDia }) {
  const insets = useSafeAreaInsets();
  const reducido = useReducedMotion();
  const entra = (ms: number) => (reducido ? FadeIn.delay(Math.min(ms, 300)).duration(250) : FadeInUp.delay(ms).duration(600)).reduceMotion(ReduceMotion.Never);
  // Con la letra más grande, «Ahora no» puede quedar abajo: cuando ya entró todo, la barrita avisa que se desliza.
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    const id = setTimeout(() => scroll.current?.flashScrollIndicators(), reducido ? 400 : 2000);
    return () => clearTimeout(id);
  }, [reducido]);
  return (
    // Al tocar «Mira lo nuevo» se va con un fundido mientras el pase entra con el suyo.
    <Animated.View exiting={SALE_FUNDIDO} style={st.bv}>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {ESTRELLAS_DEL_REGALO.map(([x, y, d]) => <Titila key={`${x}-${y}`} x={x} y={y} demora={d} reducido={reducido} />)}
      </View>
      <ScrollView ref={scroll} contentContainerStyle={[st.bvAdentro, { paddingTop: insets.top + 6, paddingBottom: insets.bottom + 18 }]} alwaysBounceVertical={false}>
        <EstrellaQueNace reducido={reducido} />
        {/* Es una sola palabra: no se parte, se achica («Congratulations!» no entra a lo ancho con la letra más grande). */}
        <Animated.Text entering={entra(500)} style={st.bvTitulo} accessibilityRole="header" maxFontSizeMultiplier={1.5} numberOfLines={1} adjustsFontSizeToFit>{t('suscripcion.bienvenida.titulo')}</Animated.Text>
        <Animated.Text entering={entra(750)} style={st.bvTexto}>
          {t('suscripcion.bienvenida.antes')}
          <Text style={st.bvResaltado}>{t('suscripcion.bienvenida.meses', { n: MESES_DE_REGALO })}</Text>
          {t('suscripcion.bienvenida.despuesDeMeses')}
        </Animated.Text>
        <Animated.View entering={entra(950)} style={st.bvMeses}>
          <View style={st.bvLinea}>{[1100, 1450, 1800].map((d) => <MesQueSeLlena key={d} demora={d} reducido={reducido} />)}</View>
          <View style={st.bvExtremos}>
            <Text style={st.bvExtremo}>{t('suscripcion.bienvenida.hoy')}</Text>
            <Text style={[st.bvExtremo, st.bvResaltado]}>{diaYMes(fin)}</Text>
          </View>
        </Animated.View>
        <Animated.Text entering={entra(1500)} style={st.bvChico}>{t('suscripcion.bienvenida.despues')}</Animated.Text>
        <Animated.View entering={entra(1700)} style={st.bvBoton}>
          <Pressable onPress={() => cambiar({ vista: 'novedades' })} style={({ pressed }) => [st.principal, pressed && st.principalApretado]} accessibilityRole="button">
            <Text style={st.principalTexto}>{t('suscripcion.bienvenida.verLoNuevo')}</Text>
          </Pressable>
        </Animated.View>
        <Animated.View entering={entra(1800)}>
          <Pressable onPress={cerrar} style={st.bvNo} accessibilityRole="button" hitSlop={6}>
            <Text style={st.bvNoTexto}>{t('suscripcion.bienvenida.ahoraNo')}</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
}

/** Lo nuevo, en el orden en que se cuenta: capturas de la app de verdad (assets/novedades). */
const NOVEDADES = ['widgets', 'comida', 'buscar', 'sueno', 'energia', 'musculos'] as const;
const FOTOS_DE_LO_NUEVO = {
  es: {
    widgets: require('../../../assets/novedades/es-widgets.jpg'), comida: require('../../../assets/novedades/es-comida.jpg'), buscar: require('../../../assets/novedades/es-buscar.jpg'),
    sueno: require('../../../assets/novedades/es-sueno.jpg'), energia: require('../../../assets/novedades/es-energia.jpg'), musculos: require('../../../assets/novedades/es-musculos.jpg'),
  },
  en: {
    widgets: require('../../../assets/novedades/en-widgets.jpg'), comida: require('../../../assets/novedades/en-comida.jpg'), buscar: require('../../../assets/novedades/en-buscar.jpg'),
    sueno: require('../../../assets/novedades/en-sueno.jpg'), energia: require('../../../assets/novedades/en-energia.jpg'), musculos: require('../../../assets/novedades/en-musculos.jpg'),
  },
} as const;

function PuntoDelPase({ actual, alTocar, nombre }: { actual: boolean; alTocar: () => void; nombre: string }) {
  const estilo = useAnimatedStyle(() => ({
    backgroundColor: withTiming(actual ? colores.oroClaro : 'rgba(239, 230, 207, 0.25)', { duration: 300 }),
    transform: [{ scale: withTiming(actual ? 1.25 : 1, { duration: 300 }) }],
  }), [actual]);
  return (
    <Pressable onPress={alTocar} hitSlop={6} accessibilityRole="button" accessibilityLabel={nombre} accessibilityState={{ selected: actual }}>
      <Animated.View style={[st.pasePunto, estilo]} />
    </Pressable>
  );
}

/** «Mira lo nuevo»: deslizar pasa a la de al lado, y un toque en la mitad derecha de la foto avanza y en la izquierda vuelve. */
function Pase() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducido = useReducedMotion();
  const tira = useRef<ScrollViewInstance>(null);
  const [hoja, setHoja] = useState(0);
  const total = NOVEDADES.length;
  const fotos = FOTOS_DE_LO_NUEVO[idioma() === 'en' ? 'en' : 'es'];
  const ir = (n: number) => {
    const k = Math.max(0, Math.min(total - 1, n));
    setHoja(k);
    tira.current?.scrollTo({ x: k * width, animated: !reducido });
  };
  return (
    <Animated.View entering={FadeIn.duration(360).reduceMotion(ReduceMotion.Never)} style={[st.pase, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 12 }]}>
      <View style={st.paseCab}>
        <Text style={st.paseRotulo}>{t('suscripcion.novedades.titulo')}</Text>
        <View style={st.paseDerecha}>
          <Text style={st.paseCuenta}>{t('suscripcion.novedades.cuenta', { n: hoja + 1, total })}</Text>
          <Pressable onPress={cerrar} style={st.paseCerrar} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} hitSlop={6}>
            <Icono nombre="xmark" tam={14} color="rgba(239, 230, 207, 0.7)" peso="semibold" />
          </Pressable>
        </View>
      </View>
      <ScrollView
        ref={tira}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(ev) => setHoja(Math.round(ev.nativeEvent.contentOffset.x / width))}
        style={st.paseVentana}
      >
        {NOVEDADES.map((clave) => (
          <View key={clave} style={[st.paseHoja, { width }]}>
            <Pressable onPress={(ev) => ir(hoja + (ev.nativeEvent.locationX > (width - 52) / 2 ? 1 : -1))} style={st.paseFoto} accessible={false}>
              <Image source={fotos[clave]} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessibilityIgnoresInvertColors />
            </Pressable>
            <ScrollView style={st.paseTextosVentana} contentContainerStyle={st.paseTextos} alwaysBounceVertical={false} showsVerticalScrollIndicator={false}>
              <Text style={st.paseTitulo} accessibilityRole="header">{t(`suscripcion.novedades.${clave}.titulo`)}</Text>
              <Text style={st.paseTexto}>{t(`suscripcion.novedades.${clave}.texto`)}</Text>
            </ScrollView>
          </View>
        ))}
      </ScrollView>
      <View style={st.pasePie}>
        <View style={st.pasePuntos}>
          {NOVEDADES.map((clave, i) => <PuntoDelPase key={clave} actual={i === hoja} alTocar={() => ir(i)} nombre={t(`suscripcion.novedades.${clave}.titulo`)} />)}
        </View>
        <Pressable onPress={() => (hoja < total - 1 ? ir(hoja + 1) : cerrar())} style={({ pressed }) => [st.principal, pressed && st.principalApretado]} accessibilityRole="button">
          <Text style={st.principalTexto}>{t(hoja === total - 1 ? 'suscripcion.novedades.empezar' : 'suscripcion.novedades.siguiente')}</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

/** Va una sola vez, en Secciones, arriba de todo. Sin compras en esta build, no hay nada. */
export function PantallaPremium({ conSecciones }: { conSecciones: boolean }) {
  const e = useEstadoDePremium();
  const p = useSyncExternalStore(suscribir, () => pedido);
  const reducido = useReducedMotion();
  const acceso = accesoDe(e);
  const conAcceso = tieneAcceso(acceso);
  const sinAcceso = conSecciones && e.listo && !conAcceso;
  const fin = finDelRegaloDe(e);

  useEffect(() => {
    // Mientras se la mira llegó el acceso: Ask to Buy aprobado, otro aparato, o la cuenta dijo que es de regalo.
    if (p.abierta && p.vista === 'pago' && e.listo && conAcceso && !enCompra) cambiar({ vista: acceso === 'regalo' ? 'regalo' : 'restaurada' });
  }, [p.abierta, p.vista, e.listo, conAcceso, acceso]);

  useEffect(() => {
    // Quien ya estaba, una vez: Moss ahora es de pago y para esa persona es gratis 3 meses. No hace nada más.
    if (!hayCompras() || !conSecciones || !e.listo || acceso !== 'regalo') return;
    let vigente = true;
    AsyncStorage.getItem(REGALO_AVISADO).then((visto) => {
      if (visto || !vigente) return;
      AsyncStorage.setItem(REGALO_AVISADO, '1').catch(() => {});
      cambiar({ abierta: true, vista: 'regalo', vez: pedido.vez + 1 });
    }).catch(() => {});
    return () => { vigente = false; };
  }, [conSecciones, e.listo, acceso]);

  if (!hayCompras() || !(p.abierta || sinAcceso)) return null;
  return (
    <Animated.View
      // Con Reducir movimiento, el fundido (sin él, FadeIn también se saltea y la pantalla aparecía de golpe).
      entering={reducido ? ENTRA_FUNDIDO : SlideInDown.duration(340)}
      exiting={reducido ? SALE_FUNDIDO : SlideOutDown.duration(280)}
      style={[StyleSheet.absoluteFill, st.raiz, FONDO]}
      accessibilityViewIsModal
    >
      {p.vista === 'pago' && <Pago key={p.vez} e={e} />}
      {p.vista === 'listo' && <ListoDeLaCompra e={e} />}
      {p.vista === 'restaurada' && <Listo titulo={t('suscripcion.restaurada.titulo')} texto={t('suscripcion.restaurada.texto')} />}
      {p.vista === 'regalo' && fin && <Bienvenida fin={fin} />}
      {p.vista === 'novedades' && <Pase />}
    </Animated.View>
  );
}

// ------------------------------------------------------------------ Perfil
/** Lo que dice la fila de Perfil. */
export function valorDeSuscripcion(e: EstadoDePremium): string {
  const acceso = accesoDe(e);
  const fin = finDelRegaloDe(e);
  if (acceso === 'regalo' && fin) return t('suscripcion.perfil.regaloHasta', { fecha: fechaDiaMes(fin) });
  if (acceso === 'prueba' && e.suscripcion) return plural('suscripcion.perfil.prueba', diasDePrueba(e.suscripcion, e.leido));
  const s = e.suscripcion ?? e.ultima;
  return acceso === 'activa' && s ? t(`suscripcion.perfil.${planDe(s)}`) : t('suscripcion.perfil.vencida');
}

function FilaDeLaHoja({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <View style={st.hojaFila}>
      <Text style={st.hojaTitulo}>{titulo}</Text>
      <Text style={st.hojaValor}>{valor}</Text>
    </View>
  );
}

/** «Tu suscripción», desde Perfil: qué tienes, cuándo cambia y cómo administrarla en Apple. */
export function HojaDeSuscripcion({ alCerrar }: { alCerrar: () => void }) {
  const e = useEstadoDePremium();
  // El precio de la hoja es el de Apple: si al abrir Moss no llegó, se pide ahora.
  useEffect(pedirLosPreciosQueFalten, []);
  const acceso = accesoDe(e);
  const s = e.suscripcion ?? e.ultima;
  const [nota, setNota] = useState<string | null>(null);
  // Dos toques en «Restaurar» pedían dos veces la cuenta de Apple: el segundo no hace nada.
  const restaurando = useRef(false);
  const alRestaurar = () => {
    if (restaurando.current) return;
    restaurando.current = true;
    restaurar().then((r) => {
      const texto = r === 'restaurada' ? t('suscripcion.restaurada.titulo') : t(r === 'nada' ? 'suscripcion.notas.nada' : 'suscripcion.notas.errorRestaurar');
      setNota(texto);
      anunciar(texto);
    }).catch(() => {}).finally(() => {
      restaurando.current = false;
    });
  };
  const plan = s ? planDe(s) : null;
  const p = preciosDe(e);
  const cancelada = s?.renueva === false;
  const fin = finDelRegaloDe(e);
  return (
    <HojaModal abierta titulo={t('suscripcion.titulo')} alCerrar={alCerrar}>
      {acceso === 'regalo' && fin ? (
        <>
          <Parrafo>{t('suscripcion.hoja.regaloHasta', { fecha: diaYMes(fin) })}</Parrafo>
          {/* Lo nuevo se puede volver a mirar desde acá: la hoja se va y el pase sube. */}
          <Pressable onPress={() => { alCerrar(); verLoNuevo(); }} style={({ pressed }) => [st.principal, st.hojaBoton, pressed && st.principalApretado]} accessibilityRole="button">
            <Text style={st.principalTexto}>{t('suscripcion.bienvenida.verLoNuevo')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <FilaDeLaHoja titulo={t('suscripcion.hoja.estado')} valor={valorDeEstado(e)} />
          {plan && <FilaDeLaHoja titulo={t('suscripcion.hoja.plan')} valor={t(`suscripcion.${plan}.nombre`)} />}
          {plan && <FilaDeLaHoja titulo={t('suscripcion.hoja.precio')} valor={t(`suscripcion.${plan}.precioDe`, { precio: plan === 'anual' ? p.anual : p.mensual })} />}
          {s && <FilaDeLaHoja titulo={t(cancelada ? 'suscripcion.hoja.termina' : s.prueba ? 'suscripcion.hoja.primerCobro' : 'suscripcion.hoja.renueva')} valor={fechaLarga(claveDelDia(new Date(s.vence)))} />}
          {cancelada && <Parrafo chico>{t('suscripcion.hoja.cancelada')}</Parrafo>}
          <Pressable onPress={administrarSuscripcion} style={({ pressed }) => [st.principal, st.hojaBoton, pressed && st.principalApretado]} accessibilityRole="link">
            <Text style={st.principalTexto}>{t('suscripcion.hoja.administrar')}</Text>
          </Pressable>
          <Parrafo chico>{t('suscripcion.hoja.administrarTexto')}</Parrafo>
        </>
      )}
      {!!nota && <Aparece key={nota}><Text style={st.nota}>{nota}</Text></Aparece>}
      <View style={st.enlaces}>
        <Enlace texto={t('suscripcion.restaurar')} alTocar={alRestaurar} />
        <Enlace texto={t('suscripcion.terminos')} alTocar={() => abrirPagina('terminos')} rol="link" />
        <Enlace texto={t('suscripcion.privacidad')} alTocar={() => abrirPagina('privacidad')} rol="link" />
      </View>
    </HojaModal>
  );
}

function valorDeEstado(e: EstadoDePremium): string {
  const acceso = accesoDe(e);
  if (acceso === 'prueba' && e.suscripcion) return plural('suscripcion.perfil.prueba', diasDePrueba(e.suscripcion, e.leido));
  return t(acceso === 'activa' ? 'suscripcion.hoja.activa' : 'suscripcion.perfil.vencida');
}

/** Apple pide avisar que borrar la cuenta no cancela la suscripción, y dar cómo cancelarla. */
export function avisoAlBorrarLaCuenta(texto: string): { texto: string; botones: AlertButton[] } {
  const s = suscripcionActual();
  if (!hayCompras() || !s || s.renueva === false) return { texto, botones: [] };
  return { texto: `${texto} ${t('suscripcion.borrarConSuscripcion')}`, botones: [{ text: t('suscripcion.administrarSuscripcion'), onPress: administrarSuscripcion }] };
}

const st = StyleSheet.create({
  raiz: { backgroundColor: '#090c1a', zIndex: 50 },
  pantalla: { flex: 1 },
  scroll: { flex: 1 },
  // Abajo, lo del fundido: al final, lo último queda arriba de él.
  adentro: { paddingHorizontal: 20, paddingBottom: ALTO_DEL_FUNDIDO, gap: 14 },
  fundido: { height: ALTO_DEL_FUNDIDO, marginTop: -ALTO_DEL_FUNDIDO },
  titulo: { textAlign: 'center', fontFamily: 'CormorantGaramond_500Medium', fontSize: 30, lineHeight: 33, color: colores.pergamino },
  bajada: { marginTop: -6, textAlign: 'center', fontFamily: letras.textoLiviano, fontSize: 14.5, lineHeight: 20.5, color: 'rgba(239, 230, 207, 0.74)' },
  juntos: { borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.1)', backgroundColor: 'rgba(239, 230, 207, 0.03)' },
  juntosFila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  juntosColumna: { flexShrink: 1 },
  juntosRotulo: { fontFamily: letras.texto, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.55)' },
  juntosCifra: { marginTop: 2, fontFamily: letras.numeroMedio, fontSize: 18, color: colores.cifra, fontVariant: ['tabular-nums'] },
  juntosUnion: { width: 1, height: 14, marginVertical: 4, marginLeft: 23, backgroundColor: 'rgba(232, 196, 106, 0.55)' },
  juntosLuna: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  juntosDeMeta: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.55)' },
  juntosMacros: { flexDirection: 'row', gap: 12, marginTop: 10 },
  juntosMacro: { flex: 1, minWidth: 0, gap: 4 },
  juntosMacroNombre: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  juntosMacroPunto: { width: 5, height: 5, borderRadius: 2.5 },
  juntosMacroTexto: { flexShrink: 1, fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 1.2, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.62)' },
  juntosBarra: { height: 3, marginTop: 1, borderRadius: 3, backgroundColor: 'rgba(239, 230, 207, 0.08)', overflow: 'hidden' },
  juntosBarraLlena: { height: '100%', borderRadius: 3, opacity: 0.75 },
  juntosMacroGramos: { fontFamily: letras.texto, fontSize: 11, color: 'rgba(239, 230, 207, 0.5)', fontVariant: ['tabular-nums'] },
  juntosDice: { marginTop: 10, paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(239, 230, 207, 0.12)', fontFamily: letras.texto, fontSize: 13.5, lineHeight: 18, color: colores.pergamino },
  todo: { gap: 6 },
  todoTitulo: { marginBottom: 2, fontFamily: letras.texto, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: colores.oroClaro },
  todoFila: { flexDirection: 'row', gap: 10 },
  rombo: { width: 5, height: 5, marginTop: 7, marginLeft: 2, transform: [{ rotate: '45deg' }], backgroundColor: colores.oroClaro },
  todoTexto: { flex: 1, fontFamily: letras.textoLiviano, fontSize: 14, lineHeight: 19, color: 'rgba(239, 230, 207, 0.88)' },
  linea: { flexDirection: 'row', gap: 8 },
  lineaHilo: { position: 'absolute', left: 4, right: '8%', top: 4, height: 1, backgroundColor: 'rgba(239, 230, 207, 0.18)' },
  lineaPunto: { flex: 1, gap: 2 },
  lineaNodo: { width: 9, height: 9, marginBottom: 5, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.45)', backgroundColor: '#0c1124' },
  lineaNodoHoy: { borderColor: colores.oro, backgroundColor: colores.oro },
  lineaTitulo: { fontFamily: letras.textoMedio, fontSize: 12.5, color: colores.pergamino },
  lineaTexto: { fontFamily: letras.texto, fontSize: 11.5, lineHeight: 15, color: 'rgba(239, 230, 207, 0.62)' },
  cuenta: { gap: 2 },
  cuentaTitulo: { fontFamily: letras.texto, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.55)' },
  pie: { borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)', backgroundColor: 'rgba(9, 12, 26, 0.9)' },
  // El relleno de arriba va adentro: el cartel de «Recomendado» sobresale del plan y el deslizable lo cortaría.
  pieAdentro: { gap: 8, paddingHorizontal: 20, paddingTop: 12 },
  planes: { flexDirection: 'row', gap: 10, paddingTop: 6 },
  planCaja: { flex: 1 },
  plan: { flex: 1, paddingTop: 13, paddingBottom: 10, paddingHorizontal: 12, borderRadius: 15, borderWidth: 1 },
  planNombre: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.66)' },
  planPrecio: { marginTop: 3, fontFamily: letras.numeroMedio, fontSize: 22, color: colores.cifra, fontVariant: ['tabular-nums'] },
  planPor: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.72)' },
  planDetalle: { marginTop: 4, fontFamily: letras.texto, fontSize: 11.5, color: 'rgba(239, 230, 207, 0.6)' },
  planAhorro: { marginTop: 1, color: colores.oroClaro },
  reco: { position: 'absolute', top: -8, left: 10, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 9, backgroundColor: colores.oro },
  recoTexto: { fontFamily: letras.textoMedio, fontSize: 10.5, color: colores.tinta },
  nota: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17, color: colores.oroClaro },
  principal: { minHeight: 50, borderRadius: 15, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.pergamino },
  principalApretado: { backgroundColor: '#d9d0b8' },
  principalTexto: { fontFamily: letras.textoMedio, fontSize: 15.5, color: '#0b0f1d' },
  legal: { fontFamily: letras.textoMedio, fontSize: 12.5, lineHeight: 17, color: 'rgba(239, 230, 207, 0.9)' },
  renovacion: { marginTop: -4, fontFamily: letras.texto, fontSize: 11, lineHeight: 15, color: 'rgba(239, 230, 207, 0.58)' },
  enlaces: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2, paddingVertical: 4 },
  enlace: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.8)', textDecorationLine: 'underline' },
  enlacePeligro: { color: '#f0a58a' },
  listo: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 28 },
  estrella: { width: 16, height: 16, transform: [{ rotate: '45deg' }], backgroundColor: colores.oroClaro, shadowColor: colores.oroClaro, shadowOpacity: 0.8, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  listoTitulo: { marginTop: 14, textAlign: 'center', fontFamily: 'CormorantGaramond_500Medium', fontSize: 28, lineHeight: 32, color: colores.pergamino },
  listoTexto: { textAlign: 'center', fontFamily: letras.textoLiviano, fontSize: 15, lineHeight: 21, color: 'rgba(239, 230, 207, 0.78)' },
  listoNota: { textAlign: 'center', fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17, color: colores.oroClaro },
  listoBoton: { alignSelf: 'stretch', marginTop: 18 },
  hojaFila: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  hojaTitulo: { fontFamily: letras.texto, fontSize: 14, color: 'rgba(239, 230, 207, 0.6)' },
  hojaValor: { flexShrink: 1, textAlign: 'right', fontFamily: letras.texto, fontSize: 14, color: colores.pergamino },
  hojaBoton: { marginTop: 16 },
  bv: { flex: 1, overflow: 'hidden' },
  bvAdentro: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 28 },
  bvPunto: { position: 'absolute', width: 3, height: 3, borderRadius: 1.5, backgroundColor: '#f6e3a6' },
  bvEstrella: { width: 22, height: 22, backgroundColor: colores.oroClaro, shadowColor: colores.oroClaro, shadowOpacity: 0.85, shadowRadius: 18, shadowOffset: { width: 0, height: 0 } },
  bvTitulo: { marginTop: 16, textAlign: 'center', fontFamily: 'CormorantGaramond_500Medium', fontSize: 34, lineHeight: 37, color: '#fbf2d9' },
  bvTexto: { textAlign: 'center', fontFamily: letras.textoLiviano, fontSize: 15.5, lineHeight: 22, color: 'rgba(239, 230, 207, 0.86)' },
  bvResaltado: { fontFamily: letras.textoMedio, color: colores.oroClaro },
  bvMeses: { width: '100%', maxWidth: 300, marginTop: 14, marginBottom: 2, gap: 7 },
  bvLinea: { flexDirection: 'row', gap: 5 },
  bvMes: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(239, 230, 207, 0.14)', overflow: 'hidden' },
  bvMesLleno: { height: '100%', borderRadius: 3 },
  bvExtremos: { flexDirection: 'row', justifyContent: 'space-between' },
  bvExtremo: { fontFamily: letras.texto, fontSize: 11.5, color: 'rgba(239, 230, 207, 0.62)' },
  bvChico: { textAlign: 'center', fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.62)' },
  bvBoton: { alignSelf: 'stretch', marginTop: 16 },
  bvNo: { paddingVertical: 10, paddingHorizontal: 14 },
  bvNoTexto: { fontFamily: letras.texto, fontSize: 14, color: 'rgba(239, 230, 207, 0.7)' },
  pase: { flex: 1 },
  paseCab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingLeft: 20, paddingRight: 14, paddingBottom: 8 },
  paseRotulo: { fontFamily: letras.texto, fontSize: 10.5, letterSpacing: 1.6, textTransform: 'uppercase', color: colores.oroClaro },
  paseDerecha: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  paseCuenta: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.55)', fontVariant: ['tabular-nums'] },
  paseCerrar: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  paseVentana: { flex: 1 },
  paseHoja: { flex: 1, alignItems: 'center', gap: 12, paddingHorizontal: 26 },
  paseFoto: { flex: 1, aspectRatio: 603 / 1311, maxWidth: '100%', borderRadius: 22, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.16)', overflow: 'hidden', backgroundColor: '#03050c' },
  paseTextosVentana: { flexGrow: 0, maxHeight: '45%' },
  paseTextos: { minHeight: 92, gap: 5 },
  paseTitulo: { textAlign: 'center', fontFamily: 'CormorantGaramond_500Medium', fontSize: 23, lineHeight: 26, color: '#fbf2d9' },
  paseTexto: { textAlign: 'center', fontFamily: letras.textoLiviano, fontSize: 14, lineHeight: 19.5, color: 'rgba(239, 230, 207, 0.8)' },
  pasePie: { gap: 12, paddingHorizontal: 20, paddingTop: 10 },
  pasePuntos: { flexDirection: 'row', justifyContent: 'center', gap: 9 },
  pasePunto: { width: 7, height: 7, borderRadius: 3.5 },
});
