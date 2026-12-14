// Las seis secciones con el «+» en el medio de la barra (cambio 9 de la especificación) y Ascent
// arriba de Progreso (spec/ascent.md, «Ascent en Progreso»), como se aprobaron en la galería. Se pasa
// de una a otra tocando su nombre o deslizando, con el gesto de Ascent; el cielo queda quieto detrás de
// todas, oscurecido salvo en Hábitos, y la constelación va con su página. Abre en Inicio: la comida es el centro.
// Sin perfil, primero la entrada, sobre el mismo cielo: al terminarla aparece Inicio.

import * as Haptics from 'expo-haptics';
import * as QuickActions from 'expo-quick-actions';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Keyboard, Linking, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, interpolate, Keyframe, ReduceMotion, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { almacenListo, elAlmacen } from '@/almacen';
import { reglasDeCuidados, soloLosDeEjemplo } from '@/almacen/almacen';
import PantallaDelCielo from '@/cielo/PantallaDelCielo';
import { algoSeAbrio } from '@/lib/actualizaciones';
import { CON_ASCENT } from '@/lib/banderas';
import { contestoApple } from '@/lib/premium';
import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { programarAvisos, useAlTocarUnAviso } from '@/recordatorios/programar';
import { ponerSeccionActual, tocarDeNuevo } from './arriba';
import { Ascent, pedirLaHojaDeVincular } from './Ascent';
import { SeccionVisible } from './animados';
import { alAbrirAscent, alIrAFuerza, pedirElPlan } from './ascent/abrir';
import { ALTO_BARRA, Barra, HABITOS, PESTANAS, VELO } from './Barra';
import { PaginaDeComida } from './comida/Comida';
import { AvisoFlotante, Icono } from './comida/comunes';
import { HojaRegistro } from './comida/HojaRegistro';
import { abrirRegistro, avisar, cerrarRegistro, quitarAviso, useAviso, useRegistro } from './comida/registro';
import { guardarSenales } from '@/salud/anclas';
import { accionPendiente, enlaceDeLaAccion, ponerAccionesRapidas } from './accionesRapidas';
import { leerEnlace, type Enlace } from './enlaces';
import { Entrada } from './entrada/Entrada';
import { Anoche } from './habitos/Anoche';
import { EditorDeHabito } from './habitos/Editor';
import { Mes } from './habitos/Mes';
import { Sugeridos, useVolverAOfrecer } from './habitos/Sugeridos';
import { HojaMas, type VistaDelMas } from './HojaMas';
import { cerrarLasHojas } from './HojaModal';
import { pagoALaVista, PantallaPremium } from './premium/Premium';
import { PaginaDeInicio } from './inicio/Inicio';
import { HojaDeAvisos, PaginaDePerfil } from './perfil/Perfil';
import { FondoDeFuerza } from './progreso/FondoDeFuerza';
import { aQuienLeToca, CUERPO, FUERZA, limitesDe, parteAlAsomar, type AQuien, type Parte, type PartesDeProgreso } from './progreso/partes';
import { PaginaDeProgreso } from './progreso/Progreso';
import { abrirLaNota } from './sueno/Pendientes';
import { FondoDeSueno, PaginaDeSueno } from './sueno/Sueno';
import { CEDE_EN_EL_BORDE, entre, LLEGA, subirOBajar, UMBRAL, VELOCIDAD_MINIMA, viaje, VIAJE_MS } from './movimiento';
import { bajarTeclado } from './teclado';

const ULTIMA = PESTANAS.length - 1;
const PROGRESO = PESTANAS.indexOf('progreso');
const FONDO = '#000';
// Lo que se mueve el dedo, ya deslizando, para saber hacia dónde va: con menos lo decidiría un temblor.
const DECIDE = 2;
// Con la tira a esto de Progreso, ya se mueven sus partes: termina de llegar sola. Frena muy largo, y esperar a que
// quede quieta salteaba una parte al deslizar dos veces seguidas.
const YA_LLEGA = 0.05;
// Con una hoja abierta, lo de atrás: cuánto se achica y el radio de sus esquinas.
const ACHICA = 0.07;
const RADIO = 30;
// El ancho del borde del marco de las esquinas. Para tapar lo que queda afuera del radio alcanza con
// RADIO × (√2 − 1), unos 12 puntos; más ancho, iOS dibuja más grande la imagen del borde, que rehace en
// cada cuadro mientras el radio cambia.
const MARCO = 16;

// El enlace con el que se abrió Moss se atiende una sola vez: volver a la entrada y salir no lo repite.
let inicialAtendido = false;

/** Lo que abre un widget o una acción rápida del ícono, en frío o con Moss abierta. Espera a que estén las secciones. */
function useEnlaces(listas: boolean, alEnlace: (e: Enlace) => void) {
  const ultimo = useRef(alEnlace);
  useEffect(() => {
    ultimo.current = alEnlace;
  });
  useEffect(() => {
    if (!listas) return;
    const atender = (url: string | null | undefined) => {
      const e = url ? leerEnlace(url) : null;
      if (!e) return;
      algoSeAbrio();
      // En frío, si va la pantalla de pago se sabe cuando contesta Apple: antes, lo abierto quedaría detrás.
      contestoApple().catch(() => {}).then(() => ultimo.current(e));
    };
    if (!inicialAtendido) {
      inicialAtendido = true;
      Linking.getInitialURL().then(atender).catch(() => {});
    }
    const suscripcion = Linking.addEventListener('url', ({ url }) => atender(url));
    const acciones = QuickActions.addListener((a) => atender(enlaceDeLaAccion(a)));
    // Después de escuchar: la que llegue desde ahora ya no queda pendiente.
    accionPendiente().then(atender).catch(() => {});
    return () => {
      suscripcion.remove();
      acciones.remove();
    };
  }, [listas]);
}


const LLEGAN = FadeIn.duration(320).reduceMotion(ReduceMotion.Never);
const LLEGA_DEL_VIAJE = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.88 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.out(Easing.cubic) },
})
  .duration(550)
  .reduceMotion(ReduceMotion.Never);
export default function Secciones() {
  const { width: ancho } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const abajo = ALTO_BARRA + insets.bottom;
  const [actual, setActual] = useState(0);
  const [ascentAbierta, setAscentAbierta] = useState(false);
  const [hojaAbierta, setHojaAbierta] = useState(false);
  const [vistaDelMas, setVistaDelMas] = useState<VistaDelMas>('menu');
  // Hábitos: el editor (un id, o null para uno nuevo), «Tu mes» y los primeros hábitos al terminar la entrada.
  const [editando, setEditando] = useState<string | null | undefined>(undefined);
  const [verMes, setVerMes] = useState(false);
  const [verAvisos, setVerAvisos] = useState(false);
  const [sugeridos, setSugeridos] = useState(false);
  // La pestaña, con decimales mientras se desliza; Ascent (que baja desde arriba de Progreso) y la hoja del «+», de 0 a 1.
  const posicion = useSharedValue(0);
  const desde = useSharedValue(0);
  // La sección de donde arrancó el dedo (la más cercana, si la tira venía viajando).
  const base = useSharedValue(0);
  const subida = useSharedValue(0);
  const hoja = useSharedValue(0);
  // Las dos partes de Progreso (progreso/partes.ts) y las diapositivas de Fuerza, con decimales mientras se deslizan.
  const parte = useSharedValue<number>(CUERPO);
  const diapositiva = useSharedValue(0);
  const diapositivas = useSharedValue(0);
  const partesLibres = useSharedValue(true);
  const scrollDeFuerza = useSharedValue(0);
  const [parteActual, setParteActual] = useState<Parte>(CUERPO);
  // A quién mueve el dedo: se decide con lo primero que se mueve, y hasta ahí es null.
  const toca = useSharedValue<AQuien | null>(null);
  // Hasta dónde puede llegar lo que mueve: de ahí cede, y al soltar no pasa.
  const limites = useSharedValue<readonly [number, number]>([0, ULTIMA]);
  // La hoja de registro de la comida: se abre desde Comida, Inicio o el «+».
  const registro = useRegistro();
  const conRegistro = useSharedValue(0);
  useEffect(() => {
    conRegistro.set(withTiming(registro ? 1 : 0, { duration: registro ? 340 : 230, easing: LLEGA }));
  }, [registro, conRegistro]);
  const aviso = useAviso();
  // Solo se arman la sección de ahora y sus vecinas (menos memoria y menos lienzos de Skia en un
  // iPhone viejo). Al pasar a otra, el destino se arma al instante (casi siempre ya estaba, de vecina)
  // y sus vecinas nuevas, cuando termina el viaje: armadas en medio, daban un tirón al final del gesto.
  // Las de donde se viene quedan un rato más.
  const [vecinasDe, setVecinasDe] = useState(0);
  const [anterior, setAnterior] = useState(0);
  useEffect(() => {
    const llegada = setTimeout(() => setVecinasDe(actual), VIAJE_MS + 40);
    const espera = setTimeout(() => setAnterior(actual), 600);
    return () => {
      clearTimeout(llegada);
      clearTimeout(espera);
    };
  }, [actual]);
  const armada = (i: number) => i === actual || Math.abs(i - vecinasDe) <= 1 || Math.abs(i - anterior) <= 1;
  const conHojaEncima = hojaAbierta || !!registro;
  useEffect(() => {
    ponerSeccionActual(actual, conHojaEncima);
  }, [actual, conHojaEncima]);
  const paginaX = useDerivedValue(() => (HABITOS - posicion.get()) * ancho);
  // La entrada: el cielo solo, con la cámara donde la pide cada pantalla. Hasta saber si hay perfil,
  // solo el cielo: así Inicio no asoma antes de la entrada. Solo este dato: con todo el estado, las
  // secciones se volverían a dibujar con cada toque.
  const fase = useSyncExternalStore(elAlmacen().suscribir, () => {
    const e = elAlmacen().estado();
    return !e.listo ? 'cargando' : e.perfil && e.entradaHecha ? 'secciones' : 'entrada';
  });
  const enEntrada = fase === 'entrada';
  const conSecciones = fase === 'secciones';
  // Las acciones rápidas del ícono, sin «Registrar peso» si un cuidado apaga pesarse, y ninguna en la entrada. Solo
  // con los cuidados, como fase. Lo que se apaga no depende del peso: sin pesadas, uno cualquiera.
  const cuidados = useSyncExternalStore(elAlmacen().suscribir, () => elAlmacen().estado().cuidados);
  useEffect(() => {
    const e = elAlmacen().estado();
    if (conSecciones) ponerAccionesRapidas(!reglasDeCuidados(e, e.pesos.at(-1)?.kg ?? 70)?.apagar.includes('pesarse'));
    else if (enEntrada) ponerAccionesRapidas(null);
  }, [conSecciones, enEntrada, cuidados]);
  // Si los primeros hábitos se cerraron sin elegir (un aviso llevó a otro lado, o iOS cerró Moss), vuelven al llegar a Hábitos.
  useVolverAOfrecer(conSecciones && actual === HABITOS, () => setSugeridos(true));
  const camaraDeLaEntrada = useSharedValue(0);
  const entrada = useMemo(() => (enEntrada ? { camara: camaraDeLaEntrada } : undefined), [enEntrada, camaraDeLaEntrada]);
  const sinSecciones = useSharedValue(true);
  useEffect(() => {
    sinSecciones.set(!conSecciones);
  }, [conSecciones, sinSecciones]);
  // Al volver a la entrada (cerrar sesión, cambiar de cuenta o borrar los datos), al terminarla se
  // abre otra vez en Inicio, sin hojas abiertas.
  // Al terminar la entrada, Inicio llega del viaje del cielo (el flum): de chico a su tamaño, como en la galería.
  const [faseAntes, setFaseAntes] = useState(fase);
  const [delViaje, setDelViaje] = useState(false);
  if (fase !== faseAntes) {
    setFaseAntes(fase);
    setDelViaje(faseAntes === 'entrada' && fase === 'secciones');
  }
  const [conSeccionesAntes, setConSeccionesAntes] = useState(conSecciones);
  if (conSecciones !== conSeccionesAntes) {
    setConSeccionesAntes(conSecciones);
    if (!conSecciones) {
      setActual(0);
      setVecinasDe(0);
      setAnterior(0);
      setAscentAbierta(false);
      setParteActual(CUERPO);
      setHojaAbierta(false);
      setEditando(undefined);
      setVerMes(false);
      setVerAvisos(false);
    }
  }
  useEffect(() => {
    if (conSecciones) return;
    posicion.set(0);
    subida.set(0);
    hoja.set(0);
    parte.set(CUERPO);
    diapositiva.set(0);
    cerrarRegistro();
  }, [conSecciones, posicion, subida, hoja, parte, diapositiva]);
  // Con Ascent arriba, una hoja abierta o sin las secciones (en la entrada), las pestañas no se deslizan.
  const deslizable = useDerivedValue(() => subida.get() === 0 && hoja.get() === 0 && conRegistro.get() === 0 && !sinSecciones.get());

  const cambiarDePestana = (i: number, vibrar = true) => {
    if (i !== actual && vibrar) Haptics.selectionAsync().catch(() => {});
    setActual(i);
  };

  // `vibrar` en false cuando no hay un toque (un aviso o un widget llevan a la sección).
  const ir = (i: number, vibrar = true) => {
    // El teclado de un campo de la sección que se deja quedaría tapando la que llega.
    Keyboard.dismiss();
    // Con Ascent abierta, Progreso la cierra; otra pestaña la saca de una.
    if (subida.get() > 0) {
      subida.set(i === PROGRESO ? subirOBajar(subida.get(), 0) : 0);
      setAscentAbierta(false);
    }
    cambiarDePestana(i, vibrar);
    posicion.set(viaje(i));
  };

  // Tocar la pestaña en la que ya estás la sube arriba de todo, como en iOS.
  const tocarPestana = (i: number) => {
    if (i === actual && subida.get() === 0) tocarDeNuevo(i);
    else ir(i);
  };

  const cerrarAscent = () => {
    subida.set(subirOBajar(subida.get(), 0));
    setAscentAbierta(false);
  };
  // Sin verse, Progreso queda en Fuerza.
  const dejarEnFuerza = () => {
    setParteActual(FUERZA);
    parte.set(FUERZA);
  };
  // Desde Fuerza. Desde otra sección («Reintentar» una meta), pasa por Progreso y la baja, y al cerrarla queda Fuerza.
  const abrirAscent = () => {
    if (actual !== PROGRESO) {
      dejarEnFuerza();
      cambiarDePestana(PROGRESO);
      posicion.set(viaje(PROGRESO));
    }
    subida.set(subirOBajar(subida.get(), 1));
    setAscentAbierta(true);
  };
  useEffect(() => alAbrirAscent(abrirAscent));
  const irAParte = (cual: Parte) => {
    setParteActual(cual);
    parte.set(viaje(cual));
  };
  // Desde Sueño, la fila de Perfil o moss://vincular (sin un toque, no vibra). Si hay que cambiar de sección, Progreso ya
  // llega en Fuerza: dos viajes a la vez marean.
  const irAFuerza = (vibrar = true) => {
    if (actual !== PROGRESO) dejarEnFuerza();
    ir(PROGRESO, vibrar);
    if (actual === PROGRESO) irAParte(FUERZA);
  };
  useEffect(() => alIrAFuerza(irAFuerza));
  // «Más en Sueño», desde la sección de Ascent: se cierra y se va a Sueño.
  const irASuenoDesdeAscent = () => {
    setAscentAbierta(false);
    subida.set(0);
    ir(PESTANAS.indexOf('sueno'), false);
  };
  // Fuerza puede ser lo próximo que se vea: Progreso quedó en ella, o se llega deslizando desde Cuerpo o desde Sueño.
  // Se arma antes, y no con el dedo abajo.
  const fuerzaCerca = armada(PROGRESO) && (parteActual === FUERZA || actual === PROGRESO || actual === PROGRESO + 1);
  const partes = useMemo<PartesDeProgreso | undefined>(
    () => (CON_ASCENT ? {
      parte, diapositiva, diapositivas, libres: partesLibres, scroll: scrollDeFuerza, subida, actual: parteActual, cerca: fuerzaCerca,
      alIr: (cual) => {
        setParteActual(cual);
        parte.set(viaje(cual));
      },
      alIrADiapositiva: (i) => diapositiva.set(viaje(i)),
    } : undefined),
    [parte, diapositiva, diapositivas, partesLibres, scrollDeFuerza, subida, parteActual, fuerzaCerca],
  );
  // Con Reducir movimiento la hoja del «+» no sube: aparece y se va con un fundido corto (HojaMas).
  const reducido = useReducedMotion();
  const llevarLaHoja = (hasta: 0 | 1) => hoja.set(reducido ? withTiming(hasta, { duration: 180, reduceMotion: ReduceMotion.Never }) : subirOBajar(hoja.get(), hasta));
  const abrirHoja = (vista: VistaDelMas = 'menu', vibrar = true) => {
    if (vibrar) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setVistaDelMas(vista);
    llevarLaHoja(1);
    setHojaAbierta(true);
  };
  const cerrarHoja = () => {
    // El teclado del peso o de las medidas no se queda solo, encima de la sección, mientras la hoja baja.
    Keyboard.dismiss();
    llevarLaHoja(0);
    setHojaAbierta(false);
  };
  // Un aviso o un widget llevan a lo suyo: se cierra lo que estaba abierto encima, que lo taparía: la hoja
  // del «+», los modales de Hábitos (el editor, «Tu mes» y los primeros hábitos), las hojas de las
  // secciones y, si lo que sigue no es anotar, la de registro.
  const cerrarCapas = (anota: boolean) => {
    Keyboard.dismiss();
    if (hojaAbierta) cerrarHoja();
    setEditando(undefined);
    setVerMes(false);
    setSugeridos(false);
    cerrarLasHojas();
    if (!anota) cerrarRegistro();
  };

  // Tocar un aviso lleva a lo suyo: anotar esa comida, el cielo de Hábitos, el peso o el sueño.
  useAlTocarUnAviso((a) => {
    // «Me voy a dormir» (D33): la hora queda como la de un Atajo, y Moss no se abre en ninguna sección.
    if (a.meVoyADormir) {
      const { id, en } = a.meVoyADormir;
      almacenListo().then(() => guardarSenales([{ id, que: 'meVoyADormir', en }])).then(() => avisar(t('recordatorios.buenasNoches'))).catch(() => {});
      return;
    }
    // «¿Desayunas hoy?»: la respuesta corre el día (sigueElDespertar.ts). «Voy directo al almuerzo» no abre nada.
    if (a.desayuno) {
      const { desayuno } = a;
      almacenListo().then(() => elAlmacen().ponerDesayuno(a.dia ?? elAlmacen().estado().hoy, desayuno)).catch(() => {});
      if (desayuno === 'directo') return;
    }
    const sueno = PESTANAS.indexOf('sueno');
    switch (a.tipo) {
      // La comida de su día: un aviso de la cena tocado después de medianoche anota la cena de ayer.
      case 'horario':
      case 'comida':
      case 'desayuno':
      case 'antesDeEntrenar':
      case 'despuesDeEntrenar':
      case 'ultimaComida':
        cerrarCapas(true);
        abrirRegistro({ ...(a.comida ? { comida: a.comida } : {}), ...(a.dia ? { dia: a.dia } : {}), ...(a.tipo === 'comida' && a.hora !== undefined ? { hora: a.hora } : {}) });
        // El aviso del desayuno ya preguntó (desayunoTocado): lo que se programó antes del toque no vuelve a preguntar.
        if (a.tipo === 'comida' && a.comida === 'desayuno') almacenListo().then(() => programarAvisos(elAlmacen().estado())).catch(() => {});
        return;
      // Lo que falta: para anotar lo que propone. El agua, en el «+», que siempre la tiene (en Inicio puede no estar).
      case 'falta':
        cerrarCapas(a.que !== 'agua');
        if (a.que === 'agua') abrirHoja('menu', false);
        else abrirRegistro(a.comida ? { comida: a.comida } : {});
        return;
      case 'pesarse':
        cerrarCapas(false);
        abrirHoja('peso', false);
        return;
      // El fin de la prueba: en Perfil está tu suscripción, y cómo cancelarla.
      case 'prueba':
        cerrarCapas(false);
        ir(PESTANAS.indexOf('perfil'), false);
        return;
      // Lo de la noche y la recuperación, en Sueño.
      case 'dormir':
      case 'cafe':
      case 'luces':
      case 'entrenarTarde':
      case 'recuperacion':
      case 'deuda':
      case 'melatonina':
      case 'revoluciones':
      case 'gafas':
        cerrarCapas(false);
        ir(sueno, false);
        return;
      // «Anota lo que tienes en la cabeza»: Sueño, con la nota abierta para escribir.
      case 'descarga':
        cerrarCapas(false);
        ir(sueno, false);
        abrirLaNota();
        return;
      // El partido y la carrera, en Inicio; «Lo que hay que hacer hoy» también: ahí está la lista para ir tachando.
      case 'partido':
      case 'carrera':
      case 'pendientes':
        cerrarCapas(false);
        ir(PESTANAS.indexOf('inicio'), false);
        return;
      default:
        cerrarCapas(false);
        ir(HABITOS, false);
    }
  });

  // Tocar un widget lleva a lo suyo: su sección, o anotar justo ahí. Con la pantalla de pago, nada: quedaría detrás.
  useEnlaces(conSecciones, (e) => {
    if (pagoALaVista()) return;
    if ('vincular' in e) {
      if (!CON_ASCENT) return;
      cerrarCapas(false);
      irAFuerza(false);
      pedirLaHojaDeVincular();
      return;
    }
    // Desde una meta de Ascent: Fuerza, con el plan de esa meta.
    if ('meta' in e) {
      if (!CON_ASCENT) return;
      cerrarCapas(false);
      irAFuerza(false);
      if (e.meta.ejercicio) pedirElPlan(e.meta.ejercicio);
      return;
    }
    if ('seccion' in e) {
      cerrarCapas(false);
      ir(PESTANAS.indexOf(e.seccion), false);
      return;
    }
    if ('hoja' in e) {
      cerrarCapas(false);
      abrirHoja(e.hoja === 'peso' ? 'peso' : 'menu', false);
      return;
    }
    cerrarCapas(true);
    const { comida, via } = e.anotar;
    abrirRegistro({ ...(comida ? { comida } : {}), ...(via && via !== 'buscar' ? { panel: via } : {}) });
  });

  const llegarAParte = (cual: Parte) => {
    if (cual !== parteActual) Haptics.selectionAsync().catch(() => {});
    setParteActual(cual);
  };

  const tira = usePanGesture({
    enabled: deslizable,
    activeOffsetX: [-14, 14],
    failOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      toca.set(null);
      // El teclado de un campo de la sección que se deja quedaría tapando la que llega.
      scheduleOnRN(bajarTeclado);
    },
    onUpdate: (ev) => {
      'worklet';
      let quien = toca.get();
      // Acá y no al activarse: ahí la traslación vuelve a 0 (en iOS y en la web), y no se sabe hacia dónde va.
      if (quien === null) {
        if (Math.abs(ev.translationX) < DECIDE) return;
        const p = posicion.get();
        const adelante = ev.translationX < 0;
        // Si la tira venía viajando de más lejos, se la agarra a ella.
        const enPartes = CON_ASCENT && partesLibres.get() && Math.abs(p - PROGRESO) < YA_LLEGA;
        quien = aQuienLeToca({ enPartes, parte: parte.get(), diapositiva: diapositiva.get(), diapositivas: diapositivas.get(), adelante });
        toca.set(quien);
        const en = quien === 'seccion' ? p : quien === 'parte' ? parte.get() : diapositiva.get();
        // Desde donde está: así no salta, tampoco si venía viajando de un deslizamiento anterior. La traslación arranca
        // en 0 al activarse, sin el trecho que hizo falta.
        desde.set(en);
        base.set(Math.round(en));
        limites.set(limitesDe({ quien, enPartes, adelante, diapositivas: diapositivas.get(), progreso: PROGRESO, ultima: ULTIMA }));
        // Si se vuelve a deslizar antes de que se armen las vecinas, se arman ya: la que entra no llega vacía.
        // Casi siempre ya están, y el estado no cambia.
        if (quien === 'seccion') scheduleOnRN(setVecinasDe, base.get());
      }
      const [primera, ultima] = limites.get();
      let p = desde.get() - ev.translationX / ancho;
      if (p < primera) p = primera + (p - primera) * CEDE_EN_EL_BORDE;
      if (p > ultima) p = ultima + (p - ultima) * CEDE_EN_EL_BORDE;
      // Tocando la pestaña, en cambio, queda la parte que estaba.
      const asoma = quien === 'seccion' && CON_ASCENT && partesLibres.get() ? parteAlAsomar(posicion.get(), p, PROGRESO) : null;
      if (asoma !== null) {
        parte.set(asoma);
        diapositiva.set(asoma === CUERPO ? 0 : Math.max(0, diapositivas.get() - 1));
        scheduleOnRN(setParteActual, asoma);
      }
      (quien === 'seccion' ? posicion : quien === 'parte' ? parte : diapositiva).set(p);
    },
    onDeactivate: (ev) => {
      'worklet';
      const quien = toca.get();
      // Se levantó sin moverse más: si la tira venía viajando, sigue.
      if (quien === null) return;
      const cual = quien === 'seccion' ? posicion : quien === 'parte' ? parte : diapositiva;
      const [primera, ultima] = limites.get();
      // Se cambia con un quinto de la pantalla o con un tirón rápido hacia ese lado.
      const movido = cual.get() - base.get();
      const lejos = Math.abs(movido) >= UMBRAL;
      const rapido = Math.abs(ev.velocityX) >= VELOCIDAD_MINIMA && Math.sign(-ev.velocityX) === Math.sign(movido);
      const destino = lejos || rapido ? entre(base.get() + (movido > 0 ? 1 : -1), primera, ultima) : base.get();
      cual.set(viaje(destino));
      if (quien === 'seccion') scheduleOnRN(cambiarDePestana, destino, true);
      else if (quien === 'parte') scheduleOnRN(llegarAParte, destino === FUERZA ? FUERZA : CUERPO);
    },
  });

  // Ascent trae su propio velo: el cielo se aclara mientras baja.
  const estiloVelo = useAnimatedStyle(() => ({ opacity: interpolate(posicion.get(), [0, 1, 2, 3, 4, 5], VELO, 'clamp') * (1 - subida.get()) }));
  const estiloTira = useAnimatedStyle(() => ({ transform: [{ translateX: -posicion.get() * ancho }] }));
  // Cuánto tapa una hoja (la del «+» o la de registro) lo de atrás: el cielo se frena debajo.
  const tapado = useDerivedValue(() => Math.max(hoja.get(), conRegistro.get()));
  // Con una hoja abierta, lo de atrás se achica un poco, como en iOS. Con Reducir movimiento, no: saltaba.
  const estiloAtras = useAnimatedStyle(() => ({ transform: [{ scale: 1 - ACHICA * (reducido ? 0 : tapado.get()) }] }));
  // Sus esquinas se redondean con un marco encima, del color del fondo: recortarlas con un radio obligaba a
  // iOS a componer aparte toda la pantalla (el cielo y las secciones) en cada cuadro mientras se anota.
  // Cerrada la hoja, el marco no se dibuja.
  const estiloMarco = useAnimatedStyle(() => {
    const abierta = reducido ? 0 : tapado.get();
    return { opacity: abierta > 0 ? 1 : 0, borderRadius: MARCO + RADIO * abierta, transform: [{ scale: 1 - ACHICA * abierta }] };
  });

  // Con la hoja del «+» o la de registro abiertas, VoiceOver no recorre lo de atrás: no son sus hermanas,
  // y `accessibilityViewIsModal` solo esconde a las hermanas.
  const atrasTapado = conHojaEncima;
  // El texto del cielo (la cabecera y los nombres de las estrellas) solo existe para VoiceOver en Hábitos.
  const cieloOculto = atrasTapado || (conSecciones && actual !== HABITOS);
  return (
    <View style={estilos.lleno}>
      <GestureDetector gesture={tira}>
        <View style={StyleSheet.absoluteFill}>
          <Animated.View
            style={[StyleSheet.absoluteFill, estilos.atras, estiloAtras]}
            accessibilityElementsHidden={atrasTapado}
            importantForAccessibility={atrasTapado ? 'no-hide-descendants' : 'auto'}
          >
            <View
              style={StyleSheet.absoluteFill}
              pointerEvents="box-none"
              accessibilityElementsHidden={cieloOculto}
              importantForAccessibility={cieloOculto ? 'no-hide-descendants' : 'auto'}
            >
              <PantallaDelCielo
                paginaX={paginaX}
                abajo={abajo}
                // Mientras Ascent baja, el cielo sube con ella (sin la vinculación, src/lib/banderas.ts, no está).
                subida={CON_ASCENT ? { progreso: subida } : undefined}
                entrada={entrada}
                tapado={tapado}
                alEditarHabito={setEditando}
                alIrAComida={() => ir(PESTANAS.indexOf('comida'))}
              />
            </View>
            {conSecciones && (
              <Animated.View entering={delViaje && !reducido ? LLEGA_DEL_VIAJE : LLEGAN} exiting={FadeOut.duration(240).reduceMotion(ReduceMotion.Never)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
                <Animated.View style={[StyleSheet.absoluteFill, estilos.velo, estiloVelo]} pointerEvents="none" />
                {/* La noche de Sueño sigue al dedo, como el velo: la página se desliza y el fondo no. */}
                <FondoDeSueno posicion={posicion} />
                {partes && <FondoDeFuerza posicion={posicion} pestana={PROGRESO} partes={partes} tapado={tapado} />}
                <Animated.View style={[estilos.tira, { width: ancho * PESTANAS.length }, estiloTira]} pointerEvents="box-none">
                  {/* Las secciones de al lado quedan armadas pero fuera de la pantalla: VoiceOver no las recorre. */}
                  {PESTANAS.map((n, i) => (
                    <View
                      key={n}
                      style={[estilos.pagina, { width: ancho }]}
                      pointerEvents="box-none"
                      accessibilityElementsHidden={i !== actual}
                      importantForAccessibility={i === actual ? 'auto' : 'no-hide-descendants'}
                    >
                      <SeccionVisible.Provider value={i === actual}>
                        {i === HABITOS ? (
                          <>
                            <BotonesDeHabitos ancho={ancho} arriba={insets.top} abajo={abajo} alNuevo={() => setEditando(null)} alMes={() => setVerMes(true)} alAvisos={() => setVerAvisos(true)} />
                            <Anoche ancho={ancho} arriba={insets.top} />
                          </>
                        ) : !armada(i) ? (
                          <View style={{ width: ancho }} pointerEvents="none" />
                        ) : n === 'comida' ? (
                          <PaginaDeComida ancho={ancho} arriba={insets.top} abajo={abajo} />
                        ) : n === 'inicio' ? (
                          <PaginaDeInicio ancho={ancho} arriba={insets.top} abajo={abajo} alIr={ir} />
                        ) : n === 'progreso' ? (
                          <PaginaDeProgreso ancho={ancho} arriba={insets.top} abajo={abajo} alAbrirMas={abrirHoja} partes={partes} />
                        ) : n === 'sueno' ? (
                          <PaginaDeSueno ancho={ancho} arriba={insets.top} abajo={abajo} />
                        ) : (
                          <PaginaDePerfil ancho={ancho} arriba={insets.top} abajo={abajo} alIr={ir} />
                        )}
                      </SeccionVisible.Provider>
                    </View>
                  ))}
                </Animated.View>
                {CON_ASCENT && <Ascent subida={subida} abierta={ascentAbierta} abajo={abajo} alCerrar={cerrarAscent} alIrASueno={irASuenoDesdeAscent} />}
              </Animated.View>
            )}
          </Animated.View>
          <Animated.View style={[estilos.marco, estiloMarco]} pointerEvents="none" />
          {/* Los primeros hábitos, solo si siguen los de ejemplo: los de una cuenta que ya tenía los suyos quedan. */}
          {enEntrada && <Entrada camara={camaraDeLaEntrada} alTerminar={() => setSugeridos(soloLosDeEjemplo(elAlmacen().estado()))} />}
          {conSecciones && (
            <Animated.View entering={delViaje && !reducido ? LLEGA_DEL_VIAJE : LLEGAN} exiting={FadeOut.duration(240).reduceMotion(ReduceMotion.Never)} style={StyleSheet.absoluteFill} pointerEvents="box-none">
              <View
                style={StyleSheet.absoluteFill}
                pointerEvents="box-none"
                accessibilityElementsHidden={atrasTapado}
                importantForAccessibility={atrasTapado ? 'no-hide-descendants' : 'auto'}
              >
                <Barra posicion={posicion} subida={subida} actual={actual} abajo={insets.bottom} alTocar={tocarPestana} alMas={() => abrirHoja()} />
              </View>
              <AvisoFlotante aviso={aviso} alIrse={quitarAviso} arriba={insets.top + 8} />
              {/* Cerrada, la hoja del «+» sigue armada abajo: VoiceOver no la recorre. */}
              <View style={StyleSheet.absoluteFill} pointerEvents="box-none" accessibilityElementsHidden={!hojaAbierta} importantForAccessibility={hojaAbierta ? 'auto' : 'no-hide-descendants'}>
                <HojaMas hoja={hoja} abierta={hojaAbierta} alCerrar={cerrarHoja} vista={vistaDelMas} alCambiarVista={setVistaDelMas} />
              </View>
              <HojaRegistro />
            </Animated.View>
          )}
          {editando !== undefined && <EditorDeHabito key={editando ?? 'nuevo'} id={editando} alCerrar={() => setEditando(undefined)} />}
          {verMes && <Mes alCerrar={() => setVerMes(false)} />}
          {verAvisos && <HojaDeAvisos alCerrar={() => setVerAvisos(false)} />}
          {sugeridos && <Sugeridos alCerrar={() => setSugeridos(false)} />}
        </View>
      </GestureDetector>
      {/* Afuera del gesto de la tira: deslizar sobre la pantalla de pago no cambia la sección de atrás. */}
      <PantallaPremium conSecciones={conSecciones} />
    </View>
  );
}

/**
 * Arriba a la derecha de Hábitos, debajo de la luz de hoy: un hábito nuevo y «Tu mes». Abajo a la derecha, debajo de la
 * frase, la campanita (lo pediste el 8/12/2026: no encontrabas los avisos): abre Avisos, con los de cada hábito arriba.
 * El cielo queda limpio.
 */
function BotonesDeHabitos({ ancho, arriba, abajo, alNuevo, alMes, alAvisos }: { ancho: number; arriba: number; abajo: number; alNuevo: () => void; alMes: () => void; alAvisos: () => void }) {
  return (
    <View style={{ width: ancho }} pointerEvents="box-none">
      <View style={[estilos.botonesDeHabitos, { top: arriba + 62 }]}>
        <Pressable onPress={alMes} style={estilos.botonDeHabitos} accessibilityRole="button" accessibilityLabel={t('habitos.mes.abrir')} hitSlop={6}>
          <Icono nombre="calendar" tam={15} color="rgba(239, 230, 207, 0.75)" />
        </Pressable>
        <Pressable onPress={alNuevo} style={estilos.botonDeHabitos} accessibilityRole="button" accessibilityLabel={t('habitos.mas')} hitSlop={6}>
          <Icono nombre="plus" tam={16} color={colores.oroClaro} peso="semibold" />
        </Pressable>
      </View>
      {/* Abajo a la derecha, entre la barra y la frase del día: con la letra grande, la frase crece para arriba y no la tapa. */}
      <Pressable
        onPress={alAvisos}
        style={({ pressed }) => [estilos.campanita, { bottom: abajo + 2 }, pressed && estilos.campanitaApretada]}
        accessibilityRole="button"
        hitSlop={4}
      >
        <Icono nombre="bell" tam={13} color={colores.oroClaro} />
        <Text style={estilos.campanitaTexto} maxFontSizeMultiplier={1.15}>{t('perfil.avisos.titulo')}</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  lleno: { flex: 1, backgroundColor: FONDO },
  // Un recorte recto (sin radio) no se compone aparte: tapa las secciones de al lado y Ascent, que con lo
  // de atrás achicado asomarían por los bordes.
  atras: { overflow: 'hidden', backgroundColor: colores.noche0 },
  // Del tamaño de la pantalla más su borde, para que el borde quede justo afuera de lo de atrás: con el
  // radio de afuera MARCO + r, el de adentro es r, el de las esquinas.
  marco: { position: 'absolute', top: -MARCO, left: -MARCO, right: -MARCO, bottom: -MARCO, borderWidth: MARCO, borderColor: FONDO },
  velo: { backgroundColor: colores.noche0 },
  tira: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row' },
  // En fila, como en la tira: la sección se estira a todo el alto.
  pagina: { flexDirection: 'row' },
  botonesDeHabitos: { position: 'absolute', right: 16, flexDirection: 'row', gap: 8 },
  campanita: {
    position: 'absolute', right: 16, flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 12, borderRadius: 16,
    borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)', backgroundColor: 'rgba(6, 10, 22, 0.55)',
  },
  campanitaApretada: { opacity: 0.7, transform: [{ scale: 0.96 }] },
  campanitaTexto: { fontFamily: letras.texto, fontSize: 13, color: colores.pergamino },
  botonDeHabitos: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)', backgroundColor: 'rgba(6, 10, 22, 0.45)' },
});
