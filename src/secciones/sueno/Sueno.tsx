// Sueño, el de la galería (galeria/src/sueno.js; spec/sueno.md): lo que Salud trae de cada noche, con las reglas
// de src/dominio/sueno.ts, sobre una noche oscura con auroras. Arriba, la deuda, el número con su palabra,
// compacta, con lo que necesitas y «Más», y justo debajo la pregunta de la mañana; después, tu periodo de
// melatonina, que informa, y la nota de lo pendiente; la noche en un arco y, debajo, tu energía de ahora; las
// dos semanas para elegir otra noche, su calidad en un anillo, el horario, lo que mide el reloj y de dónde sale
// cada dato. Sin reloj, las noches que estima Moss con el teléfono (spec/sueno.md, «Sin reloj»). Sin noches, la
// invitación y, en cada tarjeta, el ejemplo marcado como ejemplo con cuánto falta. Lo que falta va en gris: nunca
// se inventa. Arriba de todo, tirar para abajo vuelve a leer Salud.

import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion, useAnimatedRef, useAnimatedStyle, useReducedMotion, useScrollOffset, type SharedValue } from 'react-native-reanimated';

import { actualizarSalud } from '@/almacen';
import { reglasDeCuidados, type Estado } from '@/almacen/almacen';
import { CON_ASCENT } from '@/lib/banderas';
import { entrenasteCercaDeLaCama, horasDeSueno } from '@/dominio/avisos';
import { terminasteEnAscent } from '@/dominio/alrededorDelEntreno';
import { deportesDe } from '@/dominio/cuestionario';
import { minutosEnElDia, sumarDias, type ClaveDia } from '@/dominio/fechas';
import { periodoDeMelatonina, seVeElPeriodo } from '@/dominio/melatonina';
import { edadDe } from '@/dominio/metas';
import { segunElDeporte, textoDelDeporte } from '@/dominio/segunElDeporte';
import { aparatoQueFalta } from '@/dominio/sinReloj';
import { dormirParaElMusculo, pocoSuenoSostenido, ultimasNoches, type Noche } from '@/dominio/sueno';
import { nocheDeLaManana } from '@/salud/nocheSinReloj';
import { pedirEntrenamientos, saludPedida } from '@/salud/salud';
import { suenoDelDia } from '@/recordatorios/programar';
import { plural, t, type Clave } from '@/textos';
import { colores, letras } from '@/tema';
import { anunciar } from '../anuncio';
import { alTocarDeNuevo, useEsLaActual } from '../arriba';
import { PESTANAS } from '../Barra';
import { duracion, fechaCorta, fechaDiaMes, numero, useEstado } from '../comida/datos';
import { DE_LA_NOCHE, DEBAJO_DE_LA_HORA, FranjaBajoLaHora, LADOS } from '../franja';
import { useSueno } from '../ganchos';
import type { Sueno } from '../persona';
import { ACOMODA, Aparece, Cabecera } from '../tarjetas';
import { RecuperacionEnSueno } from '../ascent/EnSueno';
import { Afinar } from './Afinar';
import { CartaDeSueno, Crece, degradado, letraDe, Nota, SN, Texto } from './comunes';
import { LaDeuda } from './Deuda';
import { ElHorario, LaCalidad, LasFuentes, LoDelReloj, VitalesSinReloj } from './Detalle';
import { TarjetaDeEnergia, useAhora, useEnergia, useIrAEnergia } from './Energia';
import { ElMovimiento, Invitacion, LaNoche, LaNocheDeMoss, SinNoche } from './LaNoche';
import { LaManana } from './Manana';
import { conPendientes, FilaDePendientes, LaNota, useAbrirLaNota } from './Pendientes';
import { ElPeriodo } from './Periodo';

const DIAS = 14;
const SUENO = PESTANAS.indexOf('sueno');

// ------------------------------------------------------------------ volver a leer Salud
// Arriba de todo, tirar para abajo vuelve a leer Salud (aprobado en la galería 46, Detalles.tirar): la
// ruedita de iOS gira mientras lee; al terminar, «Al día con Salud» un momento en su lugar, y la página sube.

/** Cómo va: girando, con «Al día con Salud» en el lugar de la ruedita, o con la página subiendo otra vez. */
type Lectura = 'quieta' | 'leyendo' | 'alDia' | 'subiendo';
/** La ruedita, del color de la de la galería. */
const PERGAMINO = '239, 230, 207';
const ALFA_DE_LA_RUEDITA = 0.85;
/** Al terminar, la ruedita se apaga en estos pasos, de a 50 ms: iOS no deja fundirla, pero sí cambiarle el color. */
const APAGAR = [0.6, 0.35, 0.12, 0];
/** Lo mínimo que gira: si Salud contesta enseguida, no es un parpadeo. */
const GIRA_AL_MENOS = 700;
/** Cuánto queda «Al día con Salud» antes de que la página vuelva a subir, como en la galería. */
const AL_DIA_MS = 1000;
/** Lo que tarda iOS en subir la página: hasta entonces la ruedita sigue apagada, si no reaparece al irse. */
const SUBE_MS = 600;
/** El alto que iOS le da a la ruedita mientras gira: «Al día con Salud» va en su medio. */
const ALTO_DE_LA_RUEDITA = 60;

function useLeerSalud() {
  const [lectura, setLectura] = useState<Lectura>('quieta');
  // Cada lectura lleva su número: una que empieza mientras la anterior termina deja sin efecto a la anterior.
  const vez = useRef(0);
  const esperas = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pendientes = esperas.current;
    return () => {
      vez.current += 1;
      pendientes.forEach(clearTimeout);
      pendientes.clear();
    };
  }, []);
  const esperar = (ms: number) => new Promise<void>((listo) => {
    const id = setTimeout(() => {
      esperas.current.delete(id);
      listo();
    }, ms);
    esperas.current.add(id);
  });
  const leer = async () => {
    vez.current += 1;
    const esta = vez.current;
    // Al armarse vibra como el tope de deslizar: desde iOS 17.4, la ruedita de React Native no vibra sola.
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setLectura('leyendo');
    anunciar(t('sueno.leer.leyendo'));
    // Si todavía no se pidieron los entrenamientos, primero eso: después se leen junto con lo demás.
    await pedirEntrenamientos().catch(() => false);
    const [, pedida] = await Promise.all([actualizarSalud().catch(() => {}), saludPedida(), esperar(GIRA_AL_MENOS)]);
    if (esta !== vez.current) return;
    // Sin Salud pedida no se leyó nada de ahí (sí la noche del teléfono): la ruedita se va sin decir que está al día.
    if (!pedida) {
      setLectura('quieta');
      return;
    }
    setLectura('alDia');
    anunciar(t('sueno.leer.listo'));
    await esperar(AL_DIA_MS);
    if (esta !== vez.current) return;
    setLectura('subiendo');
    await esperar(SUBE_MS);
    if (esta === vez.current) setLectura('quieta');
  };
  return { lectura, leer };
}

/** La ruedita de iOS, debajo de la hora (`arriba`). Con «Al día con Salud» se apaga y queda así mientras la página sube. */
function Ruedita({ lectura, alLeer, arriba }: { lectura: Lectura; alLeer: () => void; arriba: number }) {
  const apagada = lectura === 'alDia' || lectura === 'subiendo';
  const [paso, setPaso] = useState(0);
  const [antes, setAntes] = useState(apagada);
  if (apagada !== antes) {
    setAntes(apagada);
    setPaso(0);
  }
  useEffect(() => {
    if (!apagada) return;
    const pasos = APAGAR.map((_, i) => setTimeout(() => setPaso(i + 1), (i + 1) * 50));
    return () => pasos.forEach(clearTimeout);
  }, [apagada]);
  const alfa = apagada && paso > 0 ? APAGAR[paso - 1] : ALFA_DE_LA_RUEDITA;
  return (
    <RefreshControl
      refreshing={lectura === 'leyendo' || lectura === 'alDia'}
      onRefresh={alLeer}
      tintColor={`rgba(${PERGAMINO}, ${alfa})`}
      // El scroll empieza arriba de todo: sin correrla, la ruedita quedaba debajo de la isla.
      progressViewOffset={arriba}
    />
  );
}

// ------------------------------------------------------------ la noche de fondo
// La de la galería (galeria/src/sueno.js, `.velo-sueno`): casi negra, con algo del cielo detrás; arriba, la aurora:
// cortinas suaves de verde agua, un poco de celeste y de violeta, quietas, con sus pliegues (lo pediste el
// 2/11/2026: «como Alaska», sin nieve, que se note que es de noche). No se desliza con la página: va detrás de la
// tira de las secciones (Secciones.tsx) y se aclara y se apaga con el gesto, como el velo del cielo.
const NOCHE_DE_FONDO = [
  'radial-gradient(70% 34% at 50% -6%, rgba(36, 120, 112, 0.16) 0%, rgba(36, 120, 112, 0) 74%)',
  'linear-gradient(180deg, rgba(4, 8, 18, 0.93) 0%, rgba(5, 9, 22, 0.95) 46%, rgba(3, 5, 13, 0.97) 100%)',
].join(', ');
// En la galería las cortinas van desenfocadas (24 px); sin desenfoque, se apagan un poco más lejos.
const CORTINAS = [
  'radial-gradient(34% 50% at 26% 34%, rgba(52, 196, 158, 0.2) 0%, rgba(52, 196, 158, 0) 82%)',
  'radial-gradient(28% 40% at 50% 20%, rgba(64, 170, 196, 0.15) 0%, rgba(64, 170, 196, 0) 82%)',
  'radial-gradient(32% 42% at 74% 30%, rgba(112, 104, 226, 0.13) 0%, rgba(112, 104, 226, 0) 84%)',
].join(', ');
// Los pliegues: una raya cada 13 puntos, que se apaga lejos de su centro (en la galería, con una máscara). Allá son
// de 2 px al 6 % y desenfocadas (3 px): acá, más anchas y más tenues, que es como quedan.
const PLIEGUES = { cada: 13, ancho: 7, alfa: 0.014, x: 0.36, y: 0.32, rx: 0.48, ry: 0.46, hasta: 0.76 };

function Pliegues({ ancho, alto }: { ancho: number; alto: number }) {
  const P = PLIEGUES;
  const rayas = [];
  for (let x = 0; x < ancho; x += P.cada) {
    const dx = (x - P.x * ancho) / (P.rx * ancho);
    if (Math.abs(dx) >= P.hasta) continue;
    const medio = Math.sqrt(P.hasta ** 2 - dx ** 2) * P.ry * alto;
    const alfa = (P.alfa * (1 - Math.abs(dx) / P.hasta)).toFixed(3);
    rayas.push(<View key={x} style={[st.pliegue, { left: x, width: P.ancho, top: P.y * alto - medio, height: 2 * medio }, degradado(`linear-gradient(180deg, rgba(150, 236, 206, 0) 0%, rgba(150, 236, 206, ${alfa}) 50%, rgba(150, 236, 206, 0) 100%)`)]} />);
  }
  return <>{rayas}</>;
}

export function FondoDeSueno({ posicion }: { posicion: SharedValue<number> }) {
  const { width: ancho, height: alto } = useWindowDimensions();
  const estilo = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(posicion.get() - SUENO)) }));
  const cortinas = { left: -0.22 * ancho, width: 1.44 * ancho, top: -0.08 * alto, height: 0.6 * alto };
  return (
    <Animated.View style={[StyleSheet.absoluteFill, st.fondo, estilo]} pointerEvents="none">
      <View style={[StyleSheet.absoluteFill, degradado(NOCHE_DE_FONDO)]} />
      <View style={[st.cortinas, cortinas, degradado(CORTINAS)]}>
        <Pliegues ancho={cortinas.width} alto={cortinas.height} />
      </View>
    </Animated.View>
  );
}

// ------------------------------------------------------------ según el deporte
const TRAZO_DE_LA_AURORA = 'linear-gradient(180deg, rgba(138, 219, 200, 0.8), rgba(112, 104, 226, 0.6))';

/**
 * La línea de Sueño según el deporte (spec/entreno.md 5.12; segunElDeporte.ts), con lo del cuestionario: el partido
 * de noche, la mañana siguiente, y dormir más en semanas de partidos. «Más carga con poco sueño» (la regla 8) no
 * sale: Moss todavía no lee la carga de cada semana.
 */
function lineaDelDeporte(e: Estado, noches: Noche[], necesidad: number): string | null {
  if (!e.perfil) return null;
  const consejo = segunElDeporte({
    hoy: e.hoy, entreno: deportesDe(e.entreno), sexo: e.perfil.sexo, edad: edadDe(e.perfil, e.hoy), pesoKg: null, necesidad,
    noches: ultimasNoches(noches, e.hoy, 7).map((n) => (n && n.confianza.duracion !== 'baja' ? n.dormido + n.siestas : null)),
  }).find((c) => c.donde === 'sueno');
  return consejo ? textoDelDeporte(consejo, { t: (clave, valores) => t(clave as Clave, valores), numero }) : null;
}

export function PaginaDeSueno({ ancho, arriba, abajo }: { ancho: number; arriba: number; abajo: number }) {
  const e = useEstado();
  const s = useSueno();
  const energia = useEnergia();
  // Al minuto: a las 19 aparece el periodo.
  const ahora = useAhora(60_000);
  // Sin elegir, la de hoy: pasada la medianoche sigue siendo la de hoy, no la de ayer.
  const [elegida, setElegida] = useState<ClaveDia | null>(null);
  const clave = elegida ?? e.hoy;
  // Sin noches tuyas, las de ejemplo van solo como ejemplo, en cada tarjeta.
  const conNoches = !s.deEjemplo;
  const reales = conNoches ? s.noches : [];
  const muestra = conNoches ? [] : ultimasNoches(s.noches, e.hoy, DIAS);
  const deMuestra = [...muestra].reverse().find((x): x is Noche => !!x) ?? null;
  // Las dos semanas antes de una noche: con eso se miden el horario de siempre y lo tuyo.
  const anterioresA = (c: ClaveDia) => ultimasNoches(s.noches, sumarDias(c, -1), DIAS);
  const noche = conNoches ? (s.noches.find((n) => n.clave === clave) ?? null) : null;
  // Con el corte a las 5 o a las 6, a las 5:10 la noche que terminó ya es la de hoy, aunque el día de Moss siga siendo ayer.
  const manana = nocheDeLaManana(e.hoy, ahora);
  const deLaManana = reales.find((n) => n.clave === manana) ?? null;
  const delDetalle = noche ?? deMuestra;
  const interior = ancho - 2 * LADOS - 34;
  const primera = reales.length ? reales.reduce((a, n) => (n.clave < a ? n.clave : a), reales[0].clave) : null;
  // Antes de los 18 el umbral de poco sueño es otro, y el texto también.
  const edad = e.perfil ? edadDe(e.perfil, e.hoy) : undefined;
  const menor = edad !== undefined && edad < 18;
  const reducido = useReducedMotion();
  const animar = !reducido;
  const esLaActual = useEsLaActual(SUENO);
  // Los entrenamientos de Salud se piden una vez al llegar acá a quien ya pasó la entrada, y con eso se vuelve a leer.
  useEffect(() => {
    if (esLaActual) pedirEntrenamientos().then((pedidos) => (pedidos ? actualizarSalud() : undefined)).catch(() => {});
  }, [esLaActual]);
  const scroll = useAnimatedRef<ScrollView>();
  const scrollY = useScrollOffset(scroll);
  // Tocar otra vez la pestaña sube arriba de todo.
  useEffect(() => alTocarDeNuevo(SUENO, () => scroll.current?.scrollTo({ y: 0, animated: !reducido })), [reducido, scroll]);
  const { lectura, leer } = useLeerSalud();
  // Desde el globo de Inicio: la noche de hoy, y baja suave hasta tu energía cuando la sección ya se deslizó; la tarjeta brilla.
  const yDeLaEnergia = useRef<number | null>(null);
  // Mientras se llega, si la tarjeta se corre (lo de arriba todavía se acomoda), el scroll la sigue.
  const llegando = useRef(false);
  const [resaltar, setResaltar] = useState(0);
  const bajarALaEnergia = useCallback(() => {
    if (yDeLaEnergia.current !== null) scroll.current?.scrollTo({ y: Math.max(0, yDeLaEnergia.current - arriba - 12), animated: !reducido });
  }, [arriba, reducido, scroll]);
  const irAEnergia = useCallback(() => {
    setElegida(null);
    setResaltar((n) => n + 1);
    llegando.current = true;
    setTimeout(bajarALaEnergia, reducido ? 0 : 380);
    setTimeout(() => { llegando.current = false; }, 1600);
  }, [reducido, bajarALaEnergia]);
  useIrAEnergia(irAEnergia);
  // La nota de lo pendiente: se abre desde su fila o, desde afuera, con el aviso de la noche (abrirLaNota).
  const [nota, setNota] = useState(false);
  const [pedida, setPedida] = useState(0);
  const abrirNota = useCallback(() => {
    setElegida(null);
    setPedida((n) => n + 1);
  }, []);
  useAbrirLaNota(abrirNota);
  useEffect(() => {
    if (!pedida) return;
    // Un momento después: la sección ya se deslizó, y la hoja que estuviera abierta ya se cerró (iOS no abre una
    // mientras cierra otra).
    const espera = setTimeout(() => setNota(true), 420);
    return () => clearTimeout(espera);
  }, [pedida]);
  // Tu periodo de melatonina de esta noche (melatonina.ts), con tus noches; sin noches tuyas, el de la persona de
  // ejemplo. Y tu hora de acostarte, la del aviso (horasDeSueno), que el periodo ya no mueve.
  const periodo = periodoDeMelatonina(s.noches, e.hoy);
  const avisos = suenoDelDia(e);
  const horas = avisos ? horasDeSueno(e.hoy, avisos) : null;
  const deNoche = seVeElPeriodo(ahora, e.corte, reales);
  // Ahora, como cuentan las noches: en minutos desde las 18 de hoy (de madrugada, más de 360).
  const deLaNoche = minutosEnElDia(ahora, e.hoy) - 18 * 60;
  const cuidados = reglasDeCuidados(e)?.cuidados ?? [];
  const reflujo = cuidados.includes('reflujo');
  // Con un trastorno de la alimentación, nada que empuje a bajar de peso.
  const musculo = conNoches && clave === e.hoy && !cuidados.includes('tca') && dormirParaElMusculo(reales, e.pesos, e.hoy);
  const conEnergia = clave === e.hoy && conNoches && !!energia;
  const deporte = lineaDelDeporte(e, reales, s.necesidad);
  return (
    <View style={{ width: ancho }}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ paddingTop: arriba + DEBAJO_DE_LA_HORA, paddingHorizontal: LADOS, paddingBottom: abajo + 40 }}
        showsVerticalScrollIndicator={false}
        scrollsToTop={esLaActual}
        scrollEventThrottle={16}
        // En la web no hay Salud que leer.
        refreshControl={Platform.OS === 'ios' ? <Ruedita lectura={lectura} alLeer={leer} arriba={arriba} /> : undefined}
      >
        <Cabecera fecha={fechaCorta(e.hoy)} titulo={t('sueno.titulo')} />
        {/* Sin noches, primero lo que hace que aparezcan. */}
        {!conNoches && <Aparece><Invitacion muestra={muestra} ancho={interior} /></Aparece>}
        {/* La deuda, primera (17/11): es lo primero que se mira, y la pregunta de la mañana ya no la empuja para abajo. */}
        <LaDeuda noches={reales} hoy={e.hoy} clave={clave} necesidad={s.necesidad} edad={edad} conNoches={conNoches} muestra={muestra} acostarse={horas?.acostarse == null ? null : horas.acostarse - 18 * 60} ahora={deLaNoche} deAPoco={horas?.deAPoco ?? false} entrenaste={clave === e.hoy && horas?.acostarse != null && entrenasteCercaDeLaCama(terminasteEnAscent(e.gimnasio, e.hoy), horas.acostarse)} musculo={musculo} reflujo={reflujo} animar={animar} />
        <LaManana hoy={manana} noche={deLaManana} propia={e.noches.get(manana)} noches={reales} ancho={interior} desde={e.metas[0]?.desde ?? null} />
        {/* Debajo, lo de esta noche (17/11): tu periodo de melatonina y, con su aviso activado, la nota de lo pendiente. */}
        {clave === e.hoy && (
          <Aparece>
            {/* El periodo, solo de noche (18/11): desde las 19 hasta que te despiertas o el corte del día. */}
            {deNoche && <Aparece><ElPeriodo periodo={periodo} noches={reales} hoy={e.hoy} conNoches={conNoches} ahora={deLaNoche} /></Aparece>}
            {conPendientes(e) && <Aparece><FilaDePendientes alTocar={() => setNota(true)} /></Aparece>}
          </Aparece>
        )}
        {/* Poco sueño por semanas: la sugerencia de un médico, arriba. Una estimación, no un diagnóstico. */}
        {conNoches && pocoSuenoSostenido(ultimasNoches(s.noches, e.hoy, DIAS), edad) && (
          <Aparece>
            <CartaDeSueno titulo={t('sueno.pocoSueno.titulo')}>
              <Texto>{t(menor ? 'sueno.pocoSueno.textoMenor' : 'sueno.pocoSueno.texto')}</Texto>
              <Nota>{t('sueno.pocoSueno.nota')}</Nota>
            </CartaDeSueno>
          </Aparece>
        )}
        {/* Elegir otra noche no cambia todo de golpe: lo de esa noche entra con un fundido. También cuando llega la del
            reloj o el anillo y reemplaza a la estimada. */}
        {conNoches && (
          <Aparece key={`noche-${clave}-${noche ? noche.fuente.id : ''}`}>
            {noche?.moss ? (
              <LaNocheDeMoss n={noche} hoy={e.hoy} propia={e.noches.get(noche.clave)} ancho={interior} lista={ultimasNoches(s.noches, clave, DIAS)} animar={animar} aparato={aparatoQueFalta(reales, clave)} />
            ) : noche ? (
              <LaNoche n={noche} hoy={e.hoy} ancho={interior} anteriores={anterioresA(noche.clave)} lista={ultimasNoches(s.noches, clave, DIAS)} animar={animar} />
            ) : (
              <SinNoche clave={clave} hoy={e.hoy} cama={s.soloEnCama.get(clave)} ancho={interior} aparato={aparatoQueFalta(reales, clave)} />
            )}
            {noche?.moss && <ElMovimiento />}
          </Aparece>
        )}
        {/* Según el deporte: una línea debajo de la noche de anoche, sin caja, con un trazo de la aurora. */}
        {clave === e.hoy && deporte && (
          <Aparece key={deporte} demora={120} style={st.deporte}>
            <View style={[st.deporteTrazo, degradado(TRAZO_DE_LA_AURORA)]} />
            <Text style={st.deporteTexto}>{deporte}</Text>
          </Aparece>
        )}
        {/* Tu energía vive acá (5/11, a la noche), con la noche de hoy: la de ahora, según la hora. */}
        {conEnergia && energia && (
          // Como <Aparece>, con la medida en lo que cuelga del scroll: adentro de la envoltura, la `y` era siempre 0 y
          // «Más en Sueño» quedaba arriba de todo.
          <Animated.View
            entering={FadeIn.duration(280).reduceMotion(ReduceMotion.Never)}
            exiting={FadeOut.duration(180).reduceMotion(ReduceMotion.Never)}
            layout={ACOMODA}
            onLayout={(ev) => {
              yDeLaEnergia.current = ev.nativeEvent.layout.y;
              if (llegando.current) bajarALaEnergia();
            }}
          >
            <TarjetaDeEnergia datos={energia} ancho={interior} resaltar={resaltar} />
          </Animated.View>
        )}
        {/* Sin tu energía, y con Ascent vinculada, cómo llegas a entrenar: el titular de hoy de su sección. */}
        {CON_ASCENT && !conEnergia && clave === e.hoy && conNoches && <RecuperacionEnSueno />}
        {/* Los días, para elegir otra noche: más abajo (5/11, a la noche). */}
        <Tira s={s} reales={reales} conNoches={conNoches} hoy={e.hoy} elegida={clave} primera={primera} alElegir={(c) => setElegida(c === e.hoy ? null : c)} />
        <Aparece key={`detalle-${clave}`}>
          {delDetalle && (
            <LaCalidad
              n={delDetalle}
              necesidad={s.necesidad}
              anteriores={anterioresA(delDetalle.clave)}
              conNoches={conNoches}
              cara={conNoches ? (e.noches.get(clave)?.cara ?? null) : null}
              animar={animar}
            />
          )}
          <ElHorario noches={conNoches ? ultimasNoches(s.noches, clave, DIAS) : muestra} fin={conNoches ? clave : e.hoy} elegida={clave} conNoches={conNoches} primera={primera} animar={animar} />
          {noche?.moss ? <VitalesSinReloj /> : delDetalle ? <LoDelReloj n={delDetalle} s={s} conNoches={conNoches} /> : null}
        </Aparece>
        {/* Sin reloj ni anillo en las dos semanas: lo que le da a Moss horas exactas (spec/sueno-sin-esfuerzo.md). */}
        {!reales.some((n) => !n.moss && n.clave >= sumarDias(e.hoy, -DIAS) && (n.fuente.tipo === 'reloj' || n.fuente.tipo === 'otra')) && (
          <Aparece>
            <Afinar hoy={e.hoy} />
          </Aparece>
        )}
        <LasFuentes n={noche} s={s} clave={clave} conNoches={conNoches} />
        <Text style={st.pie}>{t('sueno.noMedico')}</Text>
      </ScrollView>
      <FranjaBajoLaHora scrollY={scrollY} arriba={arriba} rgb={DE_LA_NOCHE} />
      {nota && <LaNota alCerrar={() => setNota(false)} />}
      {/* En el lugar de la ruedita, que ya se apagó: la fecha está más abajo, con la página bajada. VoiceOver ya lo dijo. */}
      {lectura === 'alDia' && (
        <Animated.View
          entering={FadeIn.duration(250).reduceMotion(ReduceMotion.Never)}
          exiting={FadeOut.duration(250).reduceMotion(ReduceMotion.Never)}
          style={[st.alDia, { top: arriba }]}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={st.alDiaTexto} numberOfLines={1} maxFontSizeMultiplier={1.3}>{t('sueno.leer.listo')}</Text>
        </Animated.View>
      )}
    </View>
  );
}

// ------------------------------------------------------------ las dos semanas, para elegir
const BARRA = 'linear-gradient(180deg, #a8e2f0, #6b8ff0 52%, #5a5fd0)';
const BARRA_LLEGO = 'linear-gradient(180deg, #8adbc8, #4fa6c8 46%, #5a78d8)';
const BARRA_VACIA = 'repeating-linear-gradient(135deg, rgba(196, 212, 246, 0.2) 0px, rgba(196, 212, 246, 0.2) 2px, rgba(196, 212, 246, 0) 2px, rgba(196, 212, 246, 0) 5px)';

function Tira({ s, reales, conNoches, hoy, elegida, primera, alElegir }: {
  s: Sueno; reales: Noche[]; conNoches: boolean; hoy: ClaveDia; elegida: ClaveDia; primera: ClaveDia | null; alElegir: (c: ClaveDia) => void;
}) {
  // Las dos semanas que terminan hoy o, si la noche elegida es más vieja, las de alrededor.
  const fin = elegida > sumarDias(hoy, -DIAS) ? hoy : sumarDias(elegida, 6);
  const noches = ultimasNoches(reales, fin, DIAS);
  const maximo = Math.max(s.necesidad + 60, ...noches.flatMap((n) => (n ? [n.dormido + n.siestas] : [])));
  const recientes = reales.filter((n) => n.clave > sumarDias(hoy, -DIAS)).length;
  return (
    <View style={st.tira}>
      {/* Elegir otra noche de las mismas catorce no vuelve a hacer crecer las barras: crecen al cambiar las catorce. */}
      <View key={fin} style={st.tiraFila}>
        {noches.map((n, i) => {
          const clave = sumarDias(fin, i - DIAS + 1);
          const cama = !n && conNoches ? s.soloEnCama.get(clave) : undefined;
          // Antes de la primera noche no hay nada que mirar: todavía no estabas.
          const antes = !n && !cama && (primera === null || clave < primera);
          const alto = n ? Math.max(6, (n.dormido / maximo) * 100) : cama ? Math.max(6, (cama.minutos / maximo) * 100) : 100;
          const llego = !!n && n.dormido + n.siestas >= s.necesidad;
          const esta = clave === elegida && conNoches;
          // Para VoiceOver, cada noche con cuánto dormiste: la barra no se lee.
          const cuanto = n ? `${duracion(n.dormido)} ${t(n.moss?.origen === 'estimada' ? 'sueno.dormidoAprox' : 'sueno.dormido')}`
            : cama ? `${duracion(cama.minutos)}, ${t('sueno.enCama').toLowerCase()}` : t('sueno.sinDatos');
          return (
            <Pressable
              key={clave}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                alElegir(clave);
              }}
              disabled={antes}
              style={({ pressed }) => [st.noche, esta && st.nocheElegida, pressed && !esta && st.nocheApretada]}
              accessibilityRole="button"
              accessibilityState={{ selected: esta, disabled: antes }}
              accessibilityLabel={`${t('sueno.elegirNoche', { fecha: fechaDiaMes(clave) })}, ${cuanto}`}
            >
              <View style={st.barra}>
                {!antes && (
                  <Crece
                    animar={!!n}
                    i={i}
                    style={[st.barraLlena, { height: `${alto}%` }, n ? degradado(llego ? BARRA_LLEGO : BARRA) : cama ? st.barraCama : degradado(BARRA_VACIA), n?.moss?.origen === 'estimada' && st.barraEstimada]}
                  />
                )}
                <View style={[st.barraMeta, { bottom: `${(s.necesidad / maximo) * 100}%` }]} />
              </View>
              {/* Catorce columnas en el ancho de la pantalla: con el texto grande, crecen poco. */}
              <Text style={[st.nocheLetra, esta && st.nocheTextoElegido]} maxFontSizeMultiplier={1.25}>{letraDe(clave)}</Text>
              <Text style={[st.nocheNumero, esta && st.nocheTextoElegido]} maxFontSizeMultiplier={1.25}>{Number(clave.slice(8))}</Text>
            </Pressable>
          );
        })}
      </View>
      {!recientes ? <Text style={st.tiraNota}>{t('sueno.vacio.tira')}</Text>
        : recientes < 3 ? <Text style={st.tiraNota}>{plural('sueno.vacio.tiraPocas', recientes)}</Text> : null}
    </View>
  );
}

const st = StyleSheet.create({
  fondo: { overflow: 'hidden' },
  cortinas: { position: 'absolute', transform: [{ skewX: '-16deg' }] },
  pliegue: { position: 'absolute' },
  deporte: { marginTop: 12, marginHorizontal: 6, marginBottom: 4, paddingVertical: 1, paddingLeft: 14 },
  deporteTrazo: { position: 'absolute', left: 0, top: 3, bottom: 3, width: 2, borderRadius: 1 },
  deporteTexto: { fontFamily: letras.texto, fontSize: 13.5, lineHeight: 19.5, color: SN.texto },
  alDia: { position: 'absolute', left: 0, right: 0, height: ALTO_DE_LA_RUEDITA, alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  alDiaTexto: { fontFamily: letras.texto, fontSize: 11.5, color: 'rgba(239, 230, 207, 0.55)' },
  tira: { marginTop: 12, paddingTop: 10, paddingHorizontal: 6, paddingBottom: 8, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(150, 178, 240, 0.1)', backgroundColor: 'rgba(12, 20, 46, 0.42)' },
  tiraFila: { flexDirection: 'row', gap: 3 },
  tiraNota: { marginTop: 6, marginHorizontal: 4, textAlign: 'center', fontFamily: letras.texto, fontSize: 12, color: SN.texto },
  noche: { flex: 1, alignItems: 'center', gap: 4, paddingTop: 3, paddingBottom: 4, borderRadius: 9 },
  nocheElegida: { backgroundColor: 'rgba(150, 178, 240, 0.18)' },
  nocheApretada: { backgroundColor: 'rgba(150, 178, 240, 0.08)' },
  barra: { width: 10, height: 54, borderRadius: 5, overflow: 'hidden', justifyContent: 'flex-end', backgroundColor: 'rgba(150, 178, 240, 0.1)' },
  barraLlena: { width: '100%', borderRadius: 5 },
  barraCama: { backgroundColor: 'transparent', borderWidth: 1, borderStyle: 'dashed', borderColor: 'rgba(196, 212, 246, 0.45)' },
  barraEstimada: { opacity: 0.72 },
  barraMeta: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(239, 230, 207, 0.5)' },
  nocheLetra: { fontFamily: letras.textoMedio, fontSize: 9, letterSpacing: 0.4, color: SN.tenue },
  nocheNumero: { fontFamily: letras.numeroMedio, fontSize: 10.5, color: SN.tenue, fontVariant: ['tabular-nums'] },
  nocheTextoElegido: { color: colores.pergamino },
  pie: { marginTop: 18, marginHorizontal: 4, textAlign: 'center', fontFamily: letras.texto, fontSize: 11.5, lineHeight: 17, color: SN.tenue },
});
