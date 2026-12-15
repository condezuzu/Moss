// La hoja del «+» (cambio 9 de la especificación), la de la galería (galeria/src/mas.js): arriba, lo
// principal (agregar comida, que abre la hoja de registro, y registrar el peso); abajo, la carga
// rápida (tu comida de siempre de esta hora y el agua, lo que sueles comer a esta hora y las comidas
// guardadas, que un toque registra en la comida de esta hora con deshacer; las calorías y macros a mano
// quedan en la hoja de registro: spec/nutricion.md, 2/11); al final, las medidas del cuerpo con la cinta, que
// estiman la grasa corporal como un rango chico (src/dominio/cuerpo.ts). Debajo de agregar comida, «Anotar en
// otra comida» (14/12/2026): para anotar tarde lo de antes, sin que vaya a la comida de esta hora. Se cierra
// tocando afuera o bajándola con el dedo (arrastre.tsx): desde arriba, o desde lo de adentro con su scroll arriba.
// Con el peso o una medida escritos y sin guardar, antes pregunta si descartarlo (descartar.ts).

import * as Haptics from 'expo-haptics';
import { SymbolView, type SFSymbol } from 'expo-symbols';
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type TextInputInstance } from 'react-native';
import Animated, {
  Easing, FadeIn, FadeInDown, FadeInUp, FadeOut, LayoutAnimationConfig, LinearTransition, ReduceMotion, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming,
  type LayoutAnimationFunction, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { elAlmacen } from '@/almacen';
import { reglasDeCuidados } from '@/almacen/almacen';
import { decimal } from '@/comida/porciones';
import { aCm, largoEn, pesoCorporalEn, pesoParaGuardar } from '@/dominio/cantidades';
import { COMIDAS } from '@/dominio/comidas';
import { tendencia } from '@/dominio/control';
import { medidaValida, rangoDeGrasa, SITIOS, ultimasMedidas, type Centimetros, type Sitio } from '@/dominio/cuerpo';
import type { ClaveDia } from '@/dominio/fechas';
import { alDia, claveDeAlimento, deEstaHora, deSiempre, itemsParaRegistrar, sumarValores, vigentes, type Item } from '@/dominio/registros';
import { idioma, lista, t } from '@/textos';
import { colores, letras } from '@/tema';
import { CabezaQueBaja, ScrollQueBaja, seCierra, useArrastre, vuelta, type Arrastre } from './arrastre';
import { AvisoFlotante, Icono, Pastilla, type Aviso } from './comida/comunes';
import { cantidadDeTexto, comidaDeAhora, fechaDiaMes, horasDeLasComidas, momentoDe, numero, sistemaDe, textoDePeso, useEstado, useNumeros } from './comida/datos';
import { sinLoAnotado } from './comida/hoja';
import { abrirRegistro, avisar as avisarEnLaApp } from './comida/registro';
import { confirmarDescartar } from './descartar';
import { Figura } from './Figura';
import { MANTENER_MS, quitarUltimoVaso } from './inicio/agua';
import { justo } from './inicio/comunes';
import { Mantener } from './inicio/Mantener';
import { ENTRA_FUNDIDO, ENTRA_PANEL, entre, LLEGA, SALE_FUNDIDO, SALE_PANEL } from './movimiento';
import { BotonDePaso, margenDeToque } from './paso';
import { degradado } from './sueno/comunes';
import { Aparece } from './tarjetas';
import { tecladoDeNumeros, useCampoALaVista } from './teclado';

export type VistaDelMas = 'menu' | 'peso' | 'medidas';
type Vista = VistaDelMas;
/** La vista la lleva quien abre la hoja: Progreso la abre directo en el peso o en las medidas. */
type Props = { hoja: SharedValue<number>; abierta: boolean; alCerrar: () => void; vista: Vista; alCambiarVista: (v: Vista) => void };
type Avisar = (texto: string, deshacer?: () => void) => void;

/** Lo que tarda la hoja en tomar su alto nuevo al pasar de una vista a otra (o al desplegar «Cómo medir»). */
const CAMBIO_MS = 260;
/** Desde el toque, cuánto puede tardar en llegar el alto nuevo: lo que cambia después ya no se anima. */
const VENTANA_DEL_CAMBIO = 400;
// Lo que crece adentro, con la curva de la hoja: como la hoja crece para arriba, lo de abajo queda quieto
// (con otra curva, rebotaba).
const ACOMODA_EN_LA_HOJA = LinearTransition.duration(CAMBIO_MS).easing(LLEGA);
// Las otras comidas se van antes de que la caja se achique: si no, pisaban lo de abajo.
const ENTRAN_OTRAS = FadeIn.duration(280).reduceMotion(ReduceMotion.Never);
const SALEN_OTRAS = FadeOut.duration(90).reduceMotion(ReduceMotion.Never);
// El menú entra y sale con un fundido, que no es movimiento: también con Reducir movimiento.
const ENTRA_MENU = FadeIn.duration(260).reduceMotion(ReduceMotion.Never);
/** El lado de «Atrás» y de los «−» y «+» del peso: el toque llega a 44 con el margen. */
const LADO_ATRAS = 38;
const LADO_PASO = 38;
const NINGUNO: ReadonlySet<string> = new Set();
// Lo que hay de agua cambia con un fundido corto, para arriba al sumar y para abajo al quitar (la galería).
// Con Reducir movimiento, solo el fundido.
const LITROS_SUBEN = FadeInDown.duration(300).easing(LLEGA).withInitialValues({ transform: [{ translateY: 5 }] });
const LITROS_BAJAN = FadeInUp.duration(300).easing(LLEGA).withInitialValues({ transform: [{ translateY: -5 }] });
const LITROS_CAMBIAN = FadeIn.duration(220).reduceMotion(ReduceMotion.Never);

export function HojaMas({ hoja, abierta, alCerrar, vista, alCambiarVista }: Props) {
  const insets = useSafeAreaInsets();
  const { height: alto } = useWindowDimensions();
  const altoHoja = useSharedValue(520);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const avisar: Avisar = (texto, deshacer) => setAviso((antes) => ({ texto, deshacer, vez: (antes?.vez ?? 0) + 1 }));

  // El peso o una medida escritos y sin guardar (lo dice la vista que los tiene): bajar la hoja, tocar afuera,
  // «Atrás» o el gesto de VoiceOver para salir preguntan antes si descartarlo. Un aviso o un widget, no.
  const [conAlgoEscrito, setConAlgoEscrito] = useState(false);
  const sinGuardar = conAlgoEscrito && vista !== 'menu';
  const conCambios = useSharedValue(false);
  useEffect(() => {
    conCambios.set(sinGuardar);
  }, [sinGuardar, conCambios]);

  // Al cerrarla vuelve al menú, después de bajar: así no salta mientras se va. Si se vuelve a abrir
  // antes, la vuelta no corre: si no, pisaba la vista con que se abrió (el peso, desde Progreso). El
  // menú se arma de nuevo, sin lo marcado: la próxima vez, lo mismo se vuelve a anotar.
  const [vez, setVez] = useState(0);
  useEffect(() => {
    if (abierta) return;
    const espera = setTimeout(() => {
      alCambiarVista('menu');
      setVez((v) => v + 1);
      setAviso(null);
    }, 420);
    return () => clearTimeout(espera);
  }, [abierta, alCambiarVista]);

  // Lo que se puede deshacer no se va con la hoja: sigue en el aviso de la app, arriba. Lo demás se iba
  // solo igual.
  const pasarElAviso = () => {
    if (aviso?.deshacer) avisarEnLaApp(aviso.texto, aviso.deshacer);
  };
  // Cerrarla (afuera, bajándola o con el gesto de VoiceOver) baja antes el teclado del peso o de las medidas.
  const cerrar = () => {
    Keyboard.dismiss();
    pasarElAviso();
    setAviso(null);
    alCerrar();
  };
  // También si la cierra otro: un aviso o un widget que llevan a lo suyo (Secciones).
  const alCerrarseDeAfuera = useEffectEvent(pasarElAviso);
  useEffect(() => {
    if (!abierta) alCerrarseDeAfuera();
  }, [abierta]);
  const preguntar = () => confirmarDescartar(cerrar);
  const intentarCerrar = () => (sinGuardar ? preguntar() : cerrar());

  // Al pasar de una vista a otra cambia el alto de la hoja: su borde de arriba se acomoda en vez de saltar.
  // Solo eso se anima: lo que cambia con el teclado (el tope de la hoja) va directo, porque animado
  // quedaba atrás del teclado, tapaba lo de arriba y medía mal el campo que hay que traer a la vista.
  const animarHasta = useSharedValue(0);
  const animarElAlto = useCallback(() => animarHasta.set(Date.now() + VENTANA_DEL_CAMBIO), [animarHasta]);
  const acomodar = useCallback<LayoutAnimationFunction>((v) => {
    'worklet';
    const falta = animarHasta.get() - Date.now();
    const como = falta > 0 ? { duration: Math.min(CAMBIO_MS, falta), easing: LLEGA } : { duration: 0 };
    return {
      initialValues: { originX: v.currentOriginX, originY: v.currentOriginY, width: v.currentWidth, height: v.currentHeight },
      animations: {
        originX: withTiming(v.targetOriginX, como),
        originY: withTiming(v.targetOriginY, como),
        width: withTiming(v.targetWidth, como),
        height: withTiming(v.targetHeight, como),
      },
    };
  }, [animarHasta]);
  const irA = (v: Vista) => {
    animarElAlto();
    alCambiarVista(v);
  };
  const alMenu = () => irA('menu');
  // «Atrás» con algo sin guardar pregunta; al guardar, se vuelve sin preguntar (alMenu).
  const atras = () => (sinGuardar ? confirmarDescartar(alMenu) : alMenu());

  // Con Reducir movimiento la hoja no viaja: entra y sale con un fundido (Secciones lleva `hoja` sin
  // movimiento) y el dedo la baja con su propia bajada.
  const reducido = useReducedMotion();
  const bajada = useSharedValue(0);
  useEffect(() => {
    if (abierta) bajada.set(0);
  }, [abierta, bajada]);
  const estiloFondo = useAnimatedStyle(() => ({ opacity: hoja.get() }));
  // Con el teclado (el peso, las medidas), la hoja sube con él: si no, tapaba lo que se escribe. Y se
  // achica lo mismo, para que lo de arriba (volver, la figura) no se vaya de la pantalla. Del todo
  // cerrada no lo sigue: el teclado de la hoja de registro le cambiaba el alto en cada cuadro.
  const teclado = useTecladoAnimado();
  const sube = useDerivedValue(() => (hoja.get() > 0 ? Math.max(0, teclado.get() - insets.bottom) : 0));
  const estiloHoja = useAnimatedStyle(() => {
    const y = reducido ? bajada.get() : (1 - hoja.get()) * (altoHoja.get() + 40);
    return { maxHeight: alto - insets.top - 24 - sube.get(), opacity: reducido ? hoja.get() : 1, transform: [{ translateY: Math.max(0, y) - sube.get() }] };
  });
  // Bajarla con el dedo: sigue al dedo (y lo de atrás, que se agranda) y, al soltar, se cierra o vuelve.
  const arrastre = useArrastre({
    bajada: () => {
      'worklet';
      return reducido ? bajada.get() : (1 - hoja.get()) * (altoHoja.get() + 40);
    },
    mover: (y) => {
      'worklet';
      if (reducido) bajada.set(y);
      else hoja.set(entre(1 - y / (altoHoja.get() + 40), 0, 1));
    },
    soltar: (y, velocidad, puedeCerrar) => {
      'worklet';
      const cierra = puedeCerrar && seCierra(y, altoHoja.get(), velocidad);
      if (cierra && !conCambios.get()) {
        scheduleOnRN(cerrar);
        return;
      }
      // Con algo sin guardar vuelve a su lugar y pregunta: «Descartar» la cierra.
      if (cierra) scheduleOnRN(preguntar);
      if (reducido) bajada.set(vuelta(0, velocidad, true));
      else hoja.set(vuelta(1, -velocidad / (altoHoja.get() + 40), false));
    },
  }, abierta);
  // Cada vista trae su scroll, que empieza arriba.
  const { scrollY } = arrastre;
  useEffect(() => {
    scrollY.set(0);
  }, [vista, scrollY]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={abierta ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, estilos.fondo, estiloFondo]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={intentarCerrar} accessibilityRole="button" accessibilityLabel={t('comun.cancelar')} />
      </Animated.View>
      <Animated.View
        style={[estilos.hoja, { paddingBottom: insets.bottom + 6 }, estiloHoja]}
        layout={acomodar}
        onLayout={(ev) => altoHoja.set(ev.nativeEvent.layout.height)}
        accessibilityViewIsModal
        onAccessibilityEscape={abierta ? intentarCerrar : undefined}
      >
        <CabezaQueBaja arrastre={arrastre} style={estilos.arriba}>
          <View style={estilos.asa} />
        </CabezaQueBaja>
        {/* Cambiar de vista nunca es de golpe: el peso y las medidas entran y salen de costado; el menú, con un
            fundido. Con Reducir movimiento, todo con un fundido. */}
        {vista === 'menu' && (
          <Animated.View key="menu" entering={ENTRA_MENU} exiting={SALE_FUNDIDO} style={estilos.vista}>
            <Menu key={vez} abierta={abierta} arrastre={arrastre} alCerrar={cerrar} alIr={irA} avisar={avisar} alCambiarElAlto={animarElAlto} />
          </Animated.View>
        )}
        {vista === 'peso' && (
          <Animated.View key="peso" entering={reducido ? ENTRA_FUNDIDO : ENTRA_PANEL} exiting={reducido ? SALE_FUNDIDO : SALE_PANEL} style={estilos.vista}>
            <VistaDePeso arrastre={arrastre} alVolver={alMenu} alAtras={atras} avisar={avisar} alEscribir={setConAlgoEscrito} />
          </Animated.View>
        )}
        {vista === 'medidas' && (
          <Animated.View key="medidas" entering={reducido ? ENTRA_FUNDIDO : ENTRA_PANEL} exiting={reducido ? SALE_FUNDIDO : SALE_PANEL} style={estilos.vista}>
            <VistaDeMedidas arrastre={arrastre} alVolver={alMenu} alAtras={atras} avisar={avisar} alEscribir={setConAlgoEscrito} alCambiarElAlto={animarElAlto} />
          </Animated.View>
        )}
        <AvisoFlotante aviso={abierta ? aviso : null} alIrse={() => setAviso(null)} abajo={insets.bottom + 14} />
      </Animated.View>
    </View>
  );
}

// La curva del teclado de iOS, la de teclado.ts: arranca rápido y frena largo.
const CURVA_DEL_TECLADO = Easing.bezier(0.2, 0.9, 0.3, 1);

/**
 * El alto del teclado como valor animado, con su misma duración, como `useTeclado` (teclado.ts) pero
 * sin estado de React: la hoja está siempre armada, y con el estado se volvía a dibujar dos veces con
 * cada teclado de la app, aunque estuviera cerrada.
 */
function useTecladoAnimado() {
  const animado = useSharedValue(0);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const cambiar = (h: number, ms: number | undefined) => animado.set(withTiming(h, { duration: ms || 250, easing: CURVA_DEL_TECLADO }));
    const mostrar = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', (ev) => cambiar(ev.endCoordinates.height, ev.duration));
    const ocultar = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', (ev) => cambiar(0, ev.duration));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, [animado]);
  return animado;
}

// ------------------------------------------------------------------ el menú
function Menu({ abierta, arrastre, alCerrar, alIr, avisar, alCambiarElAlto }: { abierta: boolean; arrastre: Arrastre; alCerrar: () => void; alIr: (v: Vista) => void; avisar: Avisar; alCambiarElAlto: () => void }) {
  const e = useEstado();
  const a = elAlmacen();
  const numeros = useNumeros();
  const sistema = sistemaDe(e);
  // Con la hoja abierta, lo de un toque no se reordena con lo que se anota: lo tocado no salta de lugar.
  const [registros, setRegistros] = useState(e.registros);
  if (!abierta && registros !== e.registros) setRegistros(e.registros);
  // El menú está armado aunque la hoja esté cerrada: tus horas de comer se recorren solo cuando cambia lo anotado.
  const horas = useMemo(
    () => horasDeLasComidas({ hoy: e.hoy, registros, respuestas: e.respuestas, horasDeComer: e.horasDeComer }),
    [e.hoy, registros, e.respuestas, e.horasDeComer],
  );
  const comida = comidaDeAhora(horas);
  const [otra, setOtra] = useState(false);
  // Al volver a abrir el «+» empieza plegado, también si se abre antes de que el menú se rearme (key={vez}).
  const [abiertaAntes, setAbiertaAntes] = useState(abierta);
  if (abierta !== abiertaAntes) {
    setAbiertaAntes(abierta);
    if (abierta) setOtra(false);
  }
  // Lo de un toque se anota con lo que vale ahora lo tuyo o la receta, si lo corregiste después (alDia).
  const conLoDeAhora = useCallback((items: Item[]) => items.map((i) => alDia(i, e.propios, e.recetas)), [e.propios, e.recetas]);
  // Tu comida de siempre de esta hora, de un toque (lo pediste el 2/11/2026: «tocas desayuno y se suma»). Sin lo que ya
  // anotaste hoy en esa comida: con todo anotado, no se ofrece.
  const siempre = useMemo(() => {
    const items = deSiempre(registros.values(), comida, e.hoy);
    const falta = items && sinLoAnotado(conLoDeAhora(items), registros.values(), e.hoy, comida, e.hoy);
    return falta?.length ? falta : null;
  }, [registros, comida, e.hoy, conLoDeAhora]);
  const kcalDe = (items: Item[]) => (numeros ? `${numero(Math.round(sumarValores(items.map((i) => i.valores)).kcal))} kcal` : '');
  // Lo marcado con ✓, con el día en que se marcó: si pasa la hora de corte con la hoja abierta, lo de
  // ayer no sigue marcado (se reiniciaba solo al cerrarla).
  const [hechos, setHechos] = useState<{ dia: ClaveDia; claves: ReadonlySet<string> }>(() => ({ dia: e.hoy, claves: NINGUNO }));
  const marcados = hechos.dia === e.hoy ? hechos.claves : NINGUNO;
  const agua = useMemo(() => vigentes(e.agua.values()).filter((x) => x.dia === e.hoy).reduce((s, x) => s + x.ml, 0), [e.agua, e.hoy]);
  const ultimo = e.pesos[e.pesos.length - 1];
  const detallePeso = ultimo
    ? t('mas.ultimoPeso', { cuando: ultimo.fecha === e.hoy ? t('mas.hoy') : fechaDiaMes(ultimo.fecha), peso: textoDePeso(ultimo.kg, sistema) })
    : t('mas.hoy');
  const deEstaComida = useMemo(() => conLoDeAhora(deEstaHora(registros.values(), comida, e.hoy, 6)), [registros, comida, e.hoy, conLoDeAhora]);
  const guardadas = useMemo(() => vigentes(e.recetas.values()).filter((r) => r.tipo === 'comida'), [e.recetas]);
  // Con cuidados no se habla de la grasa corporal (reglasDeCuidados().grasa), como en Progreso.
  const conGrasa = reglasDeCuidados(e)?.grasa !== false;
  const grasa = useMemo(() => {
    if (!e.perfil || !conGrasa) return null;
    return rangoDeGrasa(e.perfil.sexo, e.perfil.alturaCm, ultimasMedidas(e.medidas.values(), e.hoy));
  }, [e.perfil, e.medidas, e.hoy, conGrasa]);

  // Un toque y queda registrado en la comida de esta hora, con su última cantidad. Otro toque en lo ya
  // marcado no lo anota dos veces: para sacarlo está «Deshacer».
  const registrar = (clave: string, nombre: string, items: Item[]) => {
    if (marcados.has(clave)) return;
    const nuevos = a.registrar(items, { comida, momento: momentoDe(e, e.hoy, comida) });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const dia = e.hoy;
    setHechos((h) => ({ dia, claves: new Set(h.dia === dia ? h.claves : []).add(clave) }));
    avisar(t('mas.registrado', { que: nombre, donde: t(`comida.aLa.${comida}`) }), () => {
      nuevos.forEach((r) => a.borrarRegistro(r.id));
      setHechos((h) => {
        if (h.dia !== dia || !h.claves.has(clave)) return h;
        const otras = new Set(h.claves);
        otras.delete(clave);
        return { dia, claves: otras };
      });
    });
  };
  const sumarAgua = () => {
    const toma = a.sumarAgua(250);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    avisar(t('mas.vasoSumado'), () => a.quitarAgua(toma.id));
  };
  // Restar un vaso: mantener apretada el agua (o su «+») quita el último de hoy, con «Deshacer». Sin agua hoy, nada.
  const quitarVaso = () => {
    quitarUltimoVaso(avisar);
  };

  return (
    <ScrollQueBaja arrastre={arrastre} style={estilos.cuerpo} contentContainerStyle={estilos.cuerpoAdentro} showsVerticalScrollIndicator={false} scrollsToTop={false}>
      {/* Decir la comida entera de una vez: lo más rápido para lo que no es de siempre. */}
      <View style={[estilos.fila, estilos.filaDecir]}>
        <Principal
          icono="mic"
          titulo={t('mas.decir')}
          detalle={t('mas.decirDetalle')}
          alTocar={() => {
            alCerrar();
            abrirRegistro({ comida, panel: 'decir' });
          }}
        />
      </View>
      <View style={estilos.fila}>
        <Principal
          icono="fork.knife"
          titulo={t('mas.agregarComida')}
          detalle={t(`comida.comidas.${comida}`)}
          alTocar={() => {
            alCerrar();
            abrirRegistro({ comida });
          }}
        />
        <Principal icono="scalemass" titulo={t('mas.registrarPeso')} detalle={detallePeso} alTocar={() => alIr('peso')} />
      </View>
      {/* Se despliega con un fundido, la caja crece y lo de abajo se corre: nada salta (como «Cómo medir»). */}
      <Animated.View layout={ACOMODA_EN_LA_HOJA} style={estilos.otra}>
        <Pressable
          onPress={() => {
            alCambiarElAlto();
            setOtra(!otra);
          }}
          style={({ pressed }) => [estilos.otraAdentro, pressed && estilos.filaApretada]}
          accessibilityRole="button"
          accessibilityLabel={t('mas.otraComida')}
          accessibilityState={{ expanded: otra }}
        >
          <Text style={estilos.otraTitulo}>{`${t('mas.otraComida')} ${otra ? '‹' : '›'}`}</Text>
        </Pressable>
        {otra && (
          <Animated.View entering={ENTRAN_OTRAS} exiting={SALEN_OTRAS} style={estilos.otras}>
            {COMIDAS.filter((c) => c !== comida).map((c) => (
              <Pastilla
                key={c}
                texto={t(`comida.comidas.${c}`)}
                etiqueta={t(`mas.anotarEn.${c}`)}
                elegida={false}
                alTocar={() => {
                  alCerrar();
                  abrirRegistro({ comida: c });
                }}
                estilo={estilos.otraPastilla}
              />
            ))}
          </Animated.View>
        )}
      </Animated.View>
      <Animated.View layout={ACOMODA_EN_LA_HOJA}>
        <Text style={estilos.grupo}>{t('mas.cargaRapida')}</Text>
        {/* Tu comida de siempre a todo el ancho, con el título y las kcal a la vista (es lo que se anota de un toque); el agua, debajo. */}
        {siempre && (
          <Aparece>
            <Pressable
              onPress={() => {
                // Lo anotado al momento: lo que tocaste más abajo con la hoja abierta no se anota dos veces.
                const falta = sinLoAnotado(siempre, e.registros.values(), e.hoy, comida, e.hoy);
                if (falta.length) registrar('siempre', t(`comida.deSiempre.${comida}`), falta);
              }}
              style={({ pressed }) => [estilos.rapido, estilos.siempre, marcados.has('siempre') && estilos.chipHecho, pressed && estilos.apretado]}
              accessibilityRole="button"
              accessibilityState={{ checked: marcados.has('siempre') }}
            >
              <Icono nombre="fork.knife" tam={17} peso="light" />
              <View style={estilos.crece}>
                <View style={estilos.siempreCabeza}>
                  <Text style={[estilos.rapidoTitulo, estilos.encoge]} numberOfLines={1}>
                    {marcados.has('siempre') && <Text style={estilos.tilde}>{'✓ '}</Text>}
                    {t(`comida.deSiempre.${comida}`)}
                  </Text>
                  {numeros && <Text style={estilos.detalle} numberOfLines={1}>{kcalDe(siempre)}</Text>}
                </View>
                <Text style={estilos.siempreDetalle} numberOfLines={2}>{siempre.map((i) => i.nombre).join(', ')}</Text>
              </View>
            </Pressable>
          </Aparece>
        )}
        <Animated.View layout={ACOMODA_EN_LA_HOJA} style={estilos.rapidos}>
          <Mantener alMantener={quitarVaso} lugar={estilos.mitad} style={[estilos.rapido, estilos.llena]}>
            <Icono nombre="drop" tam={17} peso="light" color="#bcd8f2" />
            <View style={estilos.crece}>
              <Text style={estilos.rapidoTitulo}>{t('mas.agua')}</Text>
              <Litros ml={agua} />
            </View>
            <Pressable
              onPress={sumarAgua}
              onLongPress={quitarVaso}
              delayLongPress={MANTENER_MS}
              style={({ pressed }) => [estilos.aguaMas, pressed && estilos.botonApretado]}
              accessibilityRole="button"
              accessibilityLabel={t('mas.sumarVaso')}
              // Con VoiceOver, quitar el último vaso es una acción del «+» (mantener apretado no es la única forma).
              accessibilityHint={agua > 0 ? t('mas.mantenerParaQuitar') : undefined}
              accessibilityActions={agua > 0 ? [{ name: 'quitar', label: t('mas.quitarVaso') }] : undefined}
              onAccessibilityAction={(ev) => {
                if (ev.nativeEvent.actionName === 'quitar') quitarVaso();
              }}
              hitSlop={6}
            >
              <Icono nombre="plus" tam={14} peso="semibold" color="#d6e7f7" />
            </Pressable>
          </Mantener>
        </Animated.View>
        {deEstaComida.length > 0 && (
          <>
            <Text style={estilos.grupo}>{t(`mas.aEstaHora.${comida}`)}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={estilos.carril} contentContainerStyle={estilos.chips} scrollsToTop={false}>
              {deEstaComida.map((item) => {
                const clave = `h-${claveDeAlimento(item.fuente, item.ref)}`;
                return (
                  <Chip
                    key={clave}
                    hecho={marcados.has(clave)}
                    titulo={item.nombre}
                    detalle={[cantidadDeTexto(item.cantidad, sistema), kcalDe([item])].filter(Boolean).join(' · ')}
                    alTocar={() => registrar(clave, item.nombre, [item])}
                  />
                );
              })}
            </ScrollView>
          </>
        )}
        {guardadas.length > 0 && (
          <>
            <Text style={estilos.grupo}>{t('mas.guardadas')}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={estilos.carril} contentContainerStyle={estilos.chips} scrollsToTop={false}>
              {guardadas.map((r) => {
                const clave = `g-${r.id}`;
                const items = conLoDeAhora(itemsParaRegistrar(r, t('comida.receta.plato')));
                return (
                  <Chip
                    key={clave}
                    hecho={marcados.has(clave)}
                    titulo={r.nombre}
                    detalle={kcalDe(items)}
                    alTocar={() => registrar(clave, r.nombre, items)}
                  />
                );
              })}
            </ScrollView>
          </>
        )}
        <Pressable onPress={() => alIr('medidas')} style={({ pressed }) => [estilos.medidas, pressed && estilos.apretado]} accessibilityRole="button">
          <Icono nombre="ruler" tam={22} peso="light" />
          <View style={estilos.crece}>
            <Text style={estilos.medidasTitulo}>{t('mas.medidas')}</Text>
            <Text style={estilos.detalle}>{t('mas.medidasTexto')}</Text>
          </View>
          {grasa && <Text style={estilos.medidasRango}>{t('cuerpo.rango', { desde: grasa.desde, hasta: grasa.hasta })}</Text>}
          <Icono nombre="chevron.right" tam={15} color="rgba(239, 230, 207, 0.4)" />
        </Pressable>
      </Animated.View>
    </ScrollQueBaja>
  );
}

function Principal({ icono, titulo, detalle, alTocar }: { icono: SFSymbol; titulo: string; detalle: string; alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} style={({ pressed }) => [estilos.principal, pressed && estilos.apretado]} accessibilityRole="button">
      <View style={estilos.principalIcono}><Icono nombre={icono} tam={24} peso="light" /></View>
      <Text style={estilos.principalTitulo}>{titulo}</Text>
      <Text style={estilos.detalle} numberOfLines={1}>{detalle}</Text>
    </Pressable>
  );
}

/** Lo que hay de agua hoy: al cambiar, lo nuevo entra para arriba si se sumó y para abajo si se quitó. */
function Litros({ ml }: { ml: number }) {
  const reducido = useReducedMotion();
  const [antes, setAntes] = useState(ml);
  const [sube, setSube] = useState(true);
  if (ml !== antes) {
    setAntes(ml);
    setSube(ml > antes);
  }
  return (
    // Al armarse el menú, lo de siempre: solo lo que cambia después entra con su movimiento.
    <LayoutAnimationConfig skipEntering>
      <Animated.Text key={ml} entering={reducido ? LITROS_CAMBIAN : sube ? LITROS_SUBEN : LITROS_BAJAN} style={estilos.litros} numberOfLines={1} maxFontSizeMultiplier={1.4}>
        {`${decimal(ml / 1000, idioma())} L`}
      </Animated.Text>
    </LayoutAnimationConfig>
  );
}

function Chip({ titulo, detalle, hecho, alTocar }: { titulo: string; detalle: string; hecho: boolean; alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} style={({ pressed }) => [estilos.chip, hecho && estilos.chipHecho, pressed && estilos.apretado]} accessibilityRole="button" accessibilityState={{ checked: hecho }}>
      <Text style={estilos.chipTitulo} numberOfLines={1}>
        {hecho && <Text style={estilos.tilde}>{'✓ '}</Text>}
        {titulo}
      </Text>
      {!!detalle && <Text style={estilos.chipDetalle} numberOfLines={1}>{detalle}</Text>}
    </Pressable>
  );
}

function Cabeza({ titulo, alVolver }: { titulo: string; alVolver: () => void }) {
  return (
    <View style={estilos.cabeza}>
      <Pressable
        onPress={alVolver}
        style={({ pressed }) => [estilos.atras, pressed && estilos.botonApretado]}
        hitSlop={margenDeToque(LADO_ATRAS)}
        accessibilityRole="button"
        accessibilityLabel={t('comun.atras')}
      >
        <SymbolView name="chevron.left" size={18} weight="medium" tintColor={colores.oroClaro} fallback={<Text style={estilos.atrasTexto}>‹</Text>} />
      </Pressable>
      <Text style={estilos.cabezaTitulo}>{titulo}</Text>
      <View style={estilos.atrasLugar} />
    </View>
  );
}

function Guardar({ alTocar, desactivado }: { alTocar: () => void; desactivado?: boolean }) {
  return (
    <Pressable onPress={alTocar} disabled={desactivado} style={({ pressed }) => [estilos.guardar, desactivado && estilos.desactivado, pressed && estilos.apretado]} accessibilityRole="button">
      <Text style={estilos.guardarTexto}>{t('comun.guardar')}</Text>
    </Pressable>
  );
}

/** Lo que cada vista le dice a la hoja: si tiene algo escrito y sin guardar. Al irse, ya no. */
function useAvisarLoEscrito(sinGuardar: boolean, alEscribir: (si: boolean) => void) {
  useEffect(() => {
    alEscribir(sinGuardar);
  }, [sinGuardar, alEscribir]);
  useEffect(() => () => alEscribir(false), [alEscribir]);
}

// ------------------------------------------------------------------ el peso
/** `alVolver`: al menú, después de guardar; `alAtras`: la flecha, que con algo sin guardar pregunta antes. */
function VistaDePeso({ arrastre, alVolver, alAtras, avisar, alEscribir }: { arrastre: Arrastre; alVolver: () => void; alAtras: () => void; avisar: Avisar; alEscribir: (si: boolean) => void }) {
  const e = useEstado();
  const sistema = sistemaDe(e);
  const ultimo = e.pesos[e.pesos.length - 1];
  const [inicial] = useState(() => pesoCorporalEn(ultimo?.kg ?? 75, sistema).valor);
  const [valor, setValor] = useState(inicial);
  const [escrito, setEscrito] = useState<string | null>(null);
  const unidad = pesoCorporalEn(1, sistema).unidad;
  const deTendencia = ultimo ? tendencia(e.pesos, e.hoy).get(e.hoy) : undefined;
  const kg = pesoParaGuardar(escrito, valor, sistema);
  // Al salir del campo lo escrito pasa a ser el número (y lo escrito, null): lo que cuenta es si cambió
  // desde que se abrió, escrito o con los pasos.
  useAvisarLoEscrito(escrito !== null || valor !== inicial, alEscribir);
  // En un iPhone chico, con el teclado arriba no entra todo: el peso se recorre y el campo queda a la vista.
  useCampoALaVista(arrastre.scroll, arrastre.scrollY);
  /** Un paso de 0,1 en la unidad de cada uno. En el borde de lo que se puede guardar, no sigue (ni repite). */
  const paso = (signo: 1 | -1) => {
    const siguiente = Math.round((valor + 0.1 * signo) * 10) / 10;
    if (pesoParaGuardar(null, valor, sistema) !== null && pesoParaGuardar(null, siguiente, sistema) === null) return false;
    setEscrito(null);
    setValor(siguiente);
    return true;
  };
  const unPaso = `${decimal(0.1, idioma())} ${unidad}`;
  const guardar = () => {
    if (kg === null) return;
    // Un peso por día: si hoy ya había uno, este lo pisa, y «Deshacer» lo devuelve.
    const antes = e.pesos.find((p) => p.fecha === e.hoy);
    elAlmacen().anotarPeso(kg, 'manual');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    avisar(t('mas.pesoGuardado', { peso: textoDePeso(kg, sistema) }), antes ? () => elAlmacen().anotarPeso(antes.kg, antes.origen, antes.fecha) : undefined);
    alVolver();
  };
  return (
    <>
      <CabezaQueBaja arrastre={arrastre}>
        <Cabeza titulo={t('mas.registrarPeso')} alVolver={alAtras} />
      </CabezaQueBaja>
      <ScrollQueBaja arrastre={arrastre} style={estilos.cuerpo} contentContainerStyle={estilos.peso} showsVerticalScrollIndicator={false} scrollsToTop={false}>
        <View style={estilos.pesoCifra}>
          <BotonDePaso alPaso={() => paso(-1)} etiqueta={t('comun.menos', { que: unPaso })} lado={LADO_PASO} style={estilos.paso}>
            <SymbolView name="minus" size={16} weight="semibold" tintColor={colores.oroClaro} fallback={<Text style={estilos.atrasTexto}>−</Text>} />
          </BotonDePaso>
          <TextInput
            value={escrito ?? decimal(valor, idioma())}
            onChangeText={(x) => {
              setEscrito(x);
              const n = Number(x.replace(',', '.'));
              if (n > 0) setValor(n);
            }}
            // Al salir del campo, lo escrito vacío queda vacío: si no, volvía el peso de antes y se guardaba ese.
            onBlur={() => setEscrito((x) => (x !== null && pesoParaGuardar(x, valor, sistema) === null ? x : null))}
            keyboardType="decimal-pad"
            {...tecladoDeNumeros()}
            selectTextOnFocus
            maxLength={6}
            selectionColor={colores.oro}
            // Con el texto grande crece un poco y el campo con él: más, el «−» y el «+» no entraban.
            maxFontSizeMultiplier={1.3}
            style={estilos.pesoEntrada}
            accessibilityLabel={t('mas.registrarPeso')}
          />
          <Text style={estilos.pesoUnidad}>{unidad}</Text>
          <BotonDePaso alPaso={() => paso(1)} etiqueta={t('comun.mas', { que: unPaso })} lado={LADO_PASO} style={estilos.paso}>
            <SymbolView name="plus" size={16} weight="semibold" tintColor={colores.oroClaro} fallback={<Text style={estilos.atrasTexto}>+</Text>} />
          </BotonDePaso>
        </View>
        <Text style={estilos.pesoDia}>{t('mas.pesoHoy')}</Text>
        <View style={estilos.pesoDatos}>
          {ultimo && <Text style={estilos.detalleNumero}>{t('mas.ultimoPeso', { cuando: fechaDiaMes(ultimo.fecha), peso: textoDePeso(ultimo.kg, sistema) })}</Text>}
          {deTendencia !== undefined && <Text style={estilos.detalleNumero}>{t('mas.tendencia', { peso: textoDePeso(deTendencia, sistema) })}</Text>}
        </View>
        <Text style={estilos.nota}>{t('mas.pesoNota')}</Text>
      </ScrollQueBaja>
      <View style={estilos.pie}>
        <Guardar desactivado={kg === null} alTocar={guardar} />
      </View>
    </>
  );
}

// ------------------------------------------------------------------ las medidas del cuerpo
/**
 * La figura marca dónde va la cinta en la medida que se escribe, con cómo tomarla; los consejos de
 * siempre van plegados. Lo que se estima sale de las medidas que hay: las de hoy y, si falta alguna,
 * la última.
 */
function VistaDeMedidas({ arrastre, alVolver, alAtras, avisar, alEscribir, alCambiarElAlto }: {
  arrastre: Arrastre; alVolver: () => void; alAtras: () => void; avisar: Avisar; alEscribir: (si: boolean) => void; alCambiarElAlto: () => void;
}) {
  const e = useEstado();
  const sistema = sistemaDe(e);
  const sexo = e.perfil?.sexo ?? 'm';
  const ultimas = useMemo(() => ultimasMedidas(e.medidas.values(), e.hoy), [e.medidas, e.hoy]);
  const [sitio, setSitio] = useState<Sitio>('cintura');
  const [escritas, setEscritas] = useState<Partial<Record<Sitio, string>>>({});
  const [consejos, setConsejos] = useState(false);
  const campos = useRef<Partial<Record<Sitio, TextInputInstance | null>>>({});
  const usadas: Sitio[] = sexo === 'm' ? ['cintura', 'cuello'] : ['cintura', 'cuello', 'cadera'];
  const nuevas: Centimetros = {};
  const malas = new Set<Sitio>();
  for (const s of SITIOS) {
    const texto = escritas[s]?.trim();
    if (!texto) continue;
    const cm = aCm(Number(texto.replace(',', '.')), sistema);
    if (medidaValida(s, cm)) nuevas[s] = Math.round(cm * 10) / 10;
    else malas.add(s);
  }
  useAvisarLoEscrito(SITIOS.some((s) => !!escritas[s]?.trim()), alEscribir);
  const rango = e.perfil ? rangoDeGrasa(e.perfil.sexo, e.perfil.alturaCm, { ...ultimas, ...nuevas }) : null;
  const unidad = largoEn(1, sistema).unidad;
  const como = t(`cuerpo.como.${sitio === 'cintura' ? (sexo === 'm' ? 'cinturaHombre' : 'cinturaMujer') : sitio}`);
  // La hoja se achica con el teclado: la medida que se escribe no queda abajo del borde.
  useCampoALaVista(arrastre.scroll, arrastre.scrollY);
  return (
    <>
      <CabezaQueBaja arrastre={arrastre}>
        <Cabeza titulo={t('mas.medidas')} alVolver={alAtras} />
      </CabezaQueBaja>
      <ScrollQueBaja arrastre={arrastre} style={estilos.cuerpo} contentContainerStyle={estilos.cuerpoMedidas} showsVerticalScrollIndicator={false} scrollsToTop={false}>
        <View style={estilos.tutorial}>
          <Figura activa={sitio} ancho={96} />
          <View style={estilos.crece}>
            <Text style={estilos.comoTitulo}>{t(`cuerpo.sitios.${sitio}`)}</Text>
            <Text style={estilos.comoTexto}>{como}</Text>
          </View>
        </View>
        {/* «Cómo medir» se despliega con un fundido, la caja crece y lo de abajo se corre: nada salta. */}
        <Animated.View layout={ACOMODA_EN_LA_HOJA} style={estilos.consejos}>
          <Pressable
            onPress={() => {
              alCambiarElAlto();
              setConsejos(!consejos);
            }}
            style={({ pressed }) => [estilos.consejosAdentro, pressed && estilos.filaApretada]}
            accessibilityRole="button"
            accessibilityState={{ expanded: consejos }}
          >
            <Text style={estilos.consejosTitulo}>{`${t('cuerpo.comoMedir')} ${consejos ? '‹' : '›'}`}</Text>
            {consejos && (
              <Aparece style={estilos.consejosLista}>
                {lista('cuerpo.consejos').map((c) => <Text key={c} style={estilos.consejo}>{`•  ${c}`}</Text>)}
              </Aparece>
            )}
          </Pressable>
        </Animated.View>
        <Animated.View layout={ACOMODA_EN_LA_HOJA}>
          {SITIOS.map((s, i) => {
            const siguiente: Sitio | undefined = SITIOS[i + 1];
            return (
              // Tocar el nombre de la medida es escribirla. La fila no es un botón para VoiceOver: así llega al campo.
              <Pressable key={s} onPress={() => campos.current[s]?.focus()} style={({ pressed }) => [estilos.campo, pressed && estilos.filaApretada]} accessible={false}>
                <View style={estilos.crece}>
                  <Text style={[estilos.campoNombre, usadas.includes(s) && estilos.campoUsado]}>{t(`cuerpo.sitios.${s}`)}</Text>
                  {ultimas.fechas[s] && <Text style={estilos.campoUltima}>{t('cuerpo.ultima', { fecha: fechaDiaMes(ultimas.fechas[s]!) })}</Text>}
                </View>
                <TextInput
                  ref={(x) => {
                    campos.current[s] = x;
                  }}
                  value={escritas[s] ?? ''}
                  onChangeText={(x) => setEscritas((antes) => ({ ...antes, [s]: x }))}
                  onFocus={() => setSitio(s)}
                  // «Siguiente» pasa a la medida de abajo; en la última, «Listo» baja el teclado.
                  onSubmitEditing={siguiente ? () => campos.current[siguiente]?.focus() : undefined}
                  placeholder={ultimas[s] !== undefined ? decimal(largoEn(ultimas[s]!, sistema).valor, idioma()) : '—'}
                  placeholderTextColor="rgba(239, 230, 207, 0.35)"
                  keyboardType="decimal-pad"
                  {...tecladoDeNumeros(!!siguiente)}
                  selectTextOnFocus
                  maxLength={6}
                  selectionColor={colores.oro}
                  style={[estilos.campoEntrada, sitio === s && estilos.campoElegido, malas.has(s) && estilos.campoMal]}
                  accessibilityLabel={t(`cuerpo.sitios.${s}`)}
                />
                <Text style={estilos.campoUnidad}>{unidad}</Text>
              </Pressable>
            );
          })}
          {e.perfil && <Text style={estilos.notaIzquierda}>{t(sexo === 'm' ? 'cuerpo.usaHombre' : 'cuerpo.usaMujer')}</Text>}
          {reglasDeCuidados(e)?.grasa !== false && (
            <View style={estilos.grasa}>
              <Text style={estilos.grasaEtiqueta}>{t('cuerpo.grasaEstimada')}</Text>
              <Text style={estilos.grasaRango}>{rango ? t('cuerpo.rango', { desde: rango.desde, hasta: rango.hasta }) : '—'}</Text>
              <Text style={estilos.grasaAviso}>{t('cuerpo.aviso')}</Text>
            </View>
          )}
        </Animated.View>
      </ScrollQueBaja>
      <View style={estilos.pie}>
        <Guardar
          desactivado={!Object.keys(nuevas).length}
          alTocar={() => {
            if (!elAlmacen().guardarMedidas(nuevas)) return;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            avisar(t('mas.medidasGuardadas'));
            alVolver();
          }}
        />
      </View>
    </>
  );
}

const estilos = StyleSheet.create({
  fondo: { backgroundColor: 'rgba(1, 2, 6, 0.6)' },
  hoja: {
    position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#0f1733',
    // El fondo de las hojas de la galería (.hb): de la noche clara a la oscura.
    ...degradado('linear-gradient(180deg, #0f1733 0%, #0a1026 55%, #080c1d 100%)'),
    borderTopWidth: 1, borderColor: 'rgba(232, 196, 106, 0.2)',
  },
  arriba: { paddingTop: 8, paddingBottom: 6, alignItems: 'center' },
  asa: { width: 38, height: 5, borderRadius: 3, backgroundColor: 'rgba(239, 230, 207, 0.22)' },
  // Que la vista se achique hasta el tope de la hoja: así su scroll scrollea y el pie queda a la vista.
  vista: { flexShrink: 1 },
  cuerpo: { flexGrow: 0 },
  cuerpoAdentro: { paddingHorizontal: 16, paddingTop: 8 },
  cuerpoMedidas: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 16 },
  fila: { flexDirection: 'row', gap: 10 },
  filaDecir: { marginBottom: 10 },
  otra: { marginTop: 10, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)', backgroundColor: 'rgba(239, 230, 207, 0.04)' },
  otraAdentro: { paddingVertical: 13, paddingHorizontal: 14 },
  otraTitulo: { fontFamily: letras.texto, fontSize: 13, color: colores.oroClaro },
  otras: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 12, paddingBottom: 12 },
  otraPastilla: { borderRadius: 999, minHeight: 36, paddingVertical: 0, paddingHorizontal: 10 },
  rapidos: { flexDirection: 'row', gap: 8 },
  principal: { flex: 1, gap: 4, paddingTop: 14, paddingBottom: 13, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.28)', backgroundColor: 'rgba(232, 196, 106, 0.07)' },
  apretado: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  botonApretado: { opacity: 0.6, transform: [{ scale: 0.94 }] },
  filaApretada: { opacity: 0.6 },
  principalIcono: { marginBottom: 6 },
  principalTitulo: { fontFamily: letras.textoMedio, fontSize: 15, color: colores.pergamino, ...justo('texto', 15, 17.25) },
  // El renglón de 9,5, justo: lo que le sobra al alto natural de la letra sale de los márgenes.
  grupo: { marginTop: 15.9, marginBottom: 5.9, marginLeft: 4, fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 1.7, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.55)' },
  rapido: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 48, paddingLeft: 13, paddingRight: 8, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.1)', backgroundColor: 'rgba(239, 230, 207, 0.04)' },
  mitad: { flex: 1 },
  // Lo de adentro de lo que se mantiene apretado llena su lugar: así queda del alto del de al lado.
  llena: { flexGrow: 1 },
  crece: { flex: 1, gap: 3, minWidth: 0 },
  rapidoTitulo: { fontFamily: letras.texto, fontSize: 13.5, color: colores.pergamino, ...justo('texto', 13.5, 15.5) },
  siempre: { minHeight: 56, marginBottom: 8, paddingVertical: 8, paddingRight: 12 },
  siempreCabeza: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  encoge: { flexShrink: 1 },
  siempreDetalle: { fontFamily: letras.texto, fontSize: 11, lineHeight: 13.2, color: 'rgba(239, 230, 207, 0.5)' },
  tilde: { color: colores.oroClaro },
  detalle: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.55)', fontVariant: ['tabular-nums'], ...justo('texto', 12, 14.4) },
  detalleNumero: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 16.25, color: 'rgba(239, 230, 207, 0.58)', fontVariant: ['tabular-nums'] },
  litros: { fontFamily: letras.numeroMedio, fontSize: 13, color: 'rgba(239, 230, 207, 0.7)', fontVariant: ['tabular-nums'], ...justo('numero', 13) },
  aguaMas: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(188, 216, 242, 0.4)', backgroundColor: 'rgba(188, 216, 242, 0.08)', alignItems: 'center', justifyContent: 'center' },
  // Los recientes y las guardadas corren hasta el borde de la hoja, como en la galería.
  carril: { marginHorizontal: -16 },
  chips: { gap: 8, paddingBottom: 2, paddingHorizontal: 16 },
  chip: { maxWidth: 190, gap: 3, paddingVertical: 9, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.12)', backgroundColor: 'rgba(239, 230, 207, 0.04)' },
  chipHecho: { borderColor: 'rgba(239, 230, 207, 0.42)', backgroundColor: 'rgba(239, 230, 207, 0.08)' },
  chipTitulo: { fontFamily: letras.texto, fontSize: 14, color: colores.pergamino, ...justo('texto', 14, 16.1) },
  chipDetalle: { fontFamily: letras.texto, fontSize: 11.5, color: 'rgba(239, 230, 207, 0.5)', fontVariant: ['tabular-nums'], ...justo('texto', 11.5, 13.2) },
  medidas: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, marginBottom: 4, paddingVertical: 13, paddingLeft: 14, paddingRight: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.1)', backgroundColor: 'rgba(239, 230, 207, 0.04)' },
  medidasTitulo: { fontFamily: letras.textoMedio, fontSize: 14.5, color: colores.pergamino, ...justo('texto', 14.5, 16.7) },
  medidasRango: { fontFamily: letras.numeroMedio, fontSize: 13, color: colores.oroClaro },
  cabeza: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6 },
  atras: { width: LADO_ATRAS, height: LADO_ATRAS, borderRadius: LADO_ATRAS / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.07)' },
  atrasTexto: { fontSize: 20, color: colores.oroClaro },
  atrasLugar: { width: LADO_ATRAS },
  cabezaTitulo: { flex: 1, textAlign: 'center', fontFamily: letras.numeroMedio, fontSize: 16, color: colores.pergamino },
  peso: { alignItems: 'center', paddingTop: 18, paddingHorizontal: 20 },
  pesoCifra: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  paso: { width: LADO_PASO, height: LADO_PASO, borderRadius: LADO_PASO / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.07)' },
  // Con el ancho mínimo y no fijo: con el texto grande, «165,3» ya no se corta.
  pesoEntrada: { minWidth: 140, borderBottomWidth: 1, borderColor: 'rgba(232, 196, 106, 0.4)', textAlign: 'center', fontFamily: letras.numeroLiviano, fontSize: 50, letterSpacing: -1, color: colores.cifra, outlineWidth: 0 },
  pesoUnidad: { marginLeft: -4, fontFamily: letras.texto, fontSize: 15, color: 'rgba(239, 230, 207, 0.6)' },
  pesoDia: { marginTop: 14, fontFamily: letras.texto, fontSize: 13, lineHeight: 16.9, color: 'rgba(239, 230, 207, 0.72)' },
  pesoDatos: { marginTop: 18, flexDirection: 'row', gap: 14 },
  nota: { marginTop: 18, maxWidth: 236, textAlign: 'center', fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.48)' },
  notaIzquierda: { marginTop: 12, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.55)' },
  pie: { marginTop: 10, paddingTop: 10, paddingHorizontal: 20, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)' },
  guardar: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: colores.oro },
  guardarTexto: { fontFamily: letras.textoMedio, fontSize: 16, color: colores.tinta },
  desactivado: { opacity: 0.4 },
  tutorial: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 6, paddingBottom: 4 },
  comoTitulo: { fontFamily: letras.numeroMedio, fontSize: 17, color: colores.oroClaro },
  comoTexto: { marginTop: 7, fontFamily: letras.texto, fontSize: 13, lineHeight: 18.5, color: 'rgba(239, 230, 207, 0.78)' },
  consejos: { marginTop: 10, marginBottom: 4, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)', backgroundColor: 'rgba(239, 230, 207, 0.04)' },
  consejosAdentro: { paddingVertical: 11, paddingHorizontal: 14, gap: 5 },
  consejosLista: { gap: 5 },
  consejosTitulo: { fontFamily: letras.texto, fontSize: 13, color: colores.oroClaro },
  consejo: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.7)' },
  campo: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  campoNombre: { fontFamily: letras.texto, fontSize: 14.5, color: 'rgba(239, 230, 207, 0.8)' },
  campoUsado: { color: colores.pergamino },
  campoUltima: { fontFamily: letras.texto, fontSize: 11, color: 'rgba(239, 230, 207, 0.42)' },
  // Con el ancho mínimo: con el texto grande, la medida no se corta.
  campoEntrada: { minWidth: 104, height: 40, borderRadius: 10, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.16)', backgroundColor: 'rgba(239, 230, 207, 0.06)', paddingHorizontal: 12, textAlign: 'right', fontFamily: letras.texto, fontSize: 16, color: colores.pergamino, outlineWidth: 0 },
  campoElegido: { borderColor: 'rgba(232, 196, 106, 0.6)', boxShadow: '0 0 0 3px rgba(232, 196, 106, 0.1)' },
  campoMal: { borderColor: 'rgba(231, 140, 110, 0.8)', color: '#f0b39c' },
  campoUnidad: { width: 24, fontFamily: letras.texto, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.55)' },
  grasa: { marginTop: 16, paddingTop: 14, paddingBottom: 15, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.22)', backgroundColor: 'rgba(232, 196, 106, 0.06)', gap: 6 },
  grasaEtiqueta: { fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 1.7, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.6)', ...justo('texto', 9.5) },
  grasaRango: { fontFamily: letras.numeroLiviano, fontSize: 34, letterSpacing: -0.3, color: colores.cifra, fontVariant: ['tabular-nums'], ...justo('numero', 34) },
  grasaAviso: { marginTop: 4, fontFamily: letras.texto, fontSize: 12, lineHeight: 17.4, color: 'rgba(239, 230, 207, 0.62)' },
});
