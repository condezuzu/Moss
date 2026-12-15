// Inicio, el de la galería (galeria/src/inicio.js; especificación, cambio 9): lo primero que se ve,
// hecho de bloques que cada uno elige y ordena. De fábrica: las calorías y los macros que quedan,
// el progreso al objetivo, el peso con el balance, el día en el cielo y, al final, «Para hoy»; el sueño
// de anoche y el agua están para sumarlos. Tocar un bloque lleva a su sección; tocar la luna abre «Todo
// lo de hoy»; mantener apretada el agua quita el último vaso. Cuando el control está cerca, va debajo
// de la luna; arriba a la derecha, tu energía. El primer día, sin nada anotado, cada bloque dice qué hacer.

import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn, FadeOut, ReduceMotion, useAnimatedRef, useAnimatedStyle, useReducedMotion, useScrollOffset, useSharedValue, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { elAlmacen } from '@/almacen';
import { useCieloDeHoy, useEncendidos } from '@/cielo/dia';
import { decimal } from '@/comida/porciones';
import { pesoCorporalEn } from '@/dominio/cantidades';
import { estadoDeMacro, type Macros } from '@/dominio/metas';
import { calidadDeNoche, ultimasNoches } from '@/dominio/sueno';
import { aguaDelDia, vigentes } from '@/dominio/registros';
import { sumarDias } from '@/dominio/fechas';
import { CON_ASCENT } from '@/lib/banderas';
import { idioma, plural, t } from '@/textos';
import { colores, letras } from '@/tema';
import { anunciar } from '../anuncio';
import { CabezaQueBaja, useBajarParaCerrar } from '../arrastre';
import { alTocarDeNuevo, useEsLaActual } from '../arriba';
import { InvitacionDeAscent } from '../ascent/Invitacion';
import { PESTANAS, type Pestana } from '../Barra';
import { comidaEnHoy } from '../comida/Comida';
import { COLOR_DE_MACRO, fondoDeMacro, Icono, MACROS, NombreDeMacro, PuntoDeMacro } from '../comida/comunes';
import { cifraDePeso, comidasDelDia, conSigno, duracion, fechaCorta, fechaDiaMes, horaDelDia, metaDelDia, numero, sistemaDe, textoDePeso, totalDe, useEstado } from '../comida/datos';
import { avisar } from '../comida/registro';
import { DEBAJO_DE_LA_HORA, FranjaBajoLaHora, LADOS } from '../franja';
import { usePersona, useSueno } from '../ganchos';
import { useCerrarConLasCapas } from '../HojaModal';
import { margenDeToque } from '../paso';
import { ACOMODA, Aparece, Camino } from '../tarjetas';
import { Relleno, useCuenta, Vaso } from '../animados';
import { Balance, Hipnograma, Linea, MiniCielo } from '../graficos/Graficos';
import { Luna } from '../kcal/Figuras';
import { FiguraGrande } from '../kcal/Kcal';
import { degradado } from '../sueno/comunes';
import { irAEnergia, useEnergia } from '../sueno/Energia';
import { MANTENER_MS, quitarUltimoVaso } from './agua';
import { bloques, Cabeza, Cuenta, justo } from './comunes';
import { metaDeAguaDe } from './consejos';
import { ControlCerca } from './Control';
import { BotonDeEnergia, GloboDeEnergia } from './Energia';
import { Mantener } from './Mantener';
import { ParaHoy } from './ParaHoy';
import { PendientesSolos } from './Pendientes';
import { PrimerDia } from './PrimerDia';
import { TodoLoDeHoy } from './TodoLoDeHoy';

export const BLOQUES = ['calorias', 'objetivo', 'peso', 'cielo', 'sueno', 'agua', 'consejos'] as const;
export type Bloque = (typeof BLOQUES)[number];
const DE_FABRICA: Bloque[] = ['calorias', 'objetivo', 'peso', 'cielo', 'consejos'];
// Adónde lleva cada bloque: las secciones de la barra. Las calorías abren «Todo lo de hoy»; el agua y «Para hoy» son quietos.
const SECCION = { objetivo: 'progreso', peso: 'progreso', cielo: 'habitos', sueno: 'sueno' } as const satisfies Record<Exclude<Bloque, 'agua' | 'calorias' | 'consejos'>, Pestana>;
const INICIO = PESTANAS.indexOf('inicio');
const VASO_ML = 250;
// Los bloques entran y salen al sumarlos o sacarlos: un fundido no es movimiento, también con Reducir movimiento.
const ENTRA_BLOQUE = FadeIn.duration(320).reduceMotion(ReduceMotion.Never);
/** Desde este ancho entran en una línea la fecha más larga («WEDNESDAY · DEC 16») y el botón de energía con su título. */
const ANCHO_CON_TITULO = 375;
const SALE_BLOQUE = FadeOut.duration(200).reduceMotion(ReduceMotion.Never);
/** El vaso de más de la meta que se quita se va como entró, con un fundido. */
const SALE_VASO = FadeOut.duration(320).reduceMotion(ReduceMotion.Never);
/** La cifra grande de lo que queda, con el texto grande: crece hasta 1,3 veces y, si no entra al lado de la luna, se achica. */
const CIFRA_GRANDE = { maxFontSizeMultiplier: 1.3, numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.6 } as const;
/** Las cifras de cada macro, en su tercio: en una línea, achicadas si no entran. */
const EN_SU_COLUMNA = { numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 } as const;

type Ir = (a: Pestana) => void;

/** Lo elegido, con lo que falte al final: un bloque nuevo de fábrica aparece aunque haya algo guardado de antes; los otros, apagados. */
function preferencias(guardadas: { orden: string[]; visibles: string[] } | null): { orden: Bloque[]; visibles: Set<Bloque> } {
  if (!guardadas) return { orden: [...BLOQUES], visibles: new Set(DE_FABRICA) };
  const orden = [...guardadas.orden.filter((b): b is Bloque => (BLOQUES as readonly string[]).includes(b)), ...BLOQUES.filter((b) => !guardadas.orden.includes(b))];
  const nuevos = DE_FABRICA.filter((b) => !guardadas.orden.includes(b));
  return { orden, visibles: new Set([...guardadas.visibles.filter((b): b is Bloque => (BLOQUES as readonly string[]).includes(b)), ...nuevos]) };
}

export function PaginaDeInicio({ ancho, arriba, abajo, alIr }: { ancho: number; arriba: number; abajo: number; alIr: (seccion: number) => void }) {
  const e = useEstado();
  const [personalizando, setPersonalizando] = useState(false);
  const [todo, setTodo] = useState(false);
  const { orden, visibles } = useMemo(() => preferencias(e.inicio), [e.inicio]);
  // Recién instalada, sin nada anotado nunca: el primer día.
  const primerDia = useMemo(() => !!metaDelDia(e, e.hoy) && !vigentes(e.registros.values()).some((r) => !r.planificado), [e]);
  const energia = useEnergia();
  // El globo de tu energía: dónde va (debajo del botón) y si se está cerrando.
  const pagina = useRef<ComponentRef<typeof View>>(null);
  const boton = useRef<ComponentRef<typeof View>>(null);
  const [globo, setGlobo] = useState<{ arriba: number; derecha: number; cerrando: boolean } | null>(null);
  const cerrarGlobo = useCallback(() => setGlobo((g) => (g && !g.cerrando ? { ...g, cerrando: true } : g)), []);
  const quitarGlobo = useCallback(() => setGlobo(null), []);
  const abrirGlobo = () => {
    if (globo) return cerrarGlobo();
    if (!boton.current || !pagina.current) return;
    boton.current.measureLayout(pagina.current, (x, y, w, h) => setGlobo({ arriba: y + h + 6, derecha: ancho - (x + w), cerrando: false }));
  };
  const anchoGrafico = Math.min(150, (ancho - 2 * LADOS - 32) * 0.45);
  const scroll = useAnimatedRef<ScrollView>();
  // Lo que bajó el scroll: con eso aparece la franja bajo la hora.
  const scrollY = useScrollOffset(scroll);
  const reducido = useReducedMotion();
  const esLaActual = useEsLaActual(INICIO);
  // Tocar otra vez la pestaña: arriba de todo.
  useEffect(() => alTocarDeNuevo(INICIO, () => scroll.current?.scrollTo({ y: 0, animated: !reducido })), [reducido, scroll]);
  // Al irse de Inicio, el globo se va: quedaría colgado al volver.
  const [eraLaActual, setEraLaActual] = useState(esLaActual);
  if (eraLaActual !== esLaActual) {
    setEraLaActual(esLaActual);
    if (!esLaActual) setGlobo(null);
  }
  const ir: Ir = (a) => {
    // Las calorías de hoy llevan a Comida en hoy y en «Día», aunque ahí hubiera quedado otro día elegido.
    if (a === 'comida') comidaEnHoy();
    alIr(PESTANAS.indexOf(a));
  };
  const armar: Record<Bloque, () => ReactNode> = {
    calorias: () => <Calorias alTocar={() => setTodo(true)} ancho={ancho - 2 * LADOS - 34} />,
    objetivo: () => <Objetivo alIr={ir} />,
    peso: () => <Peso anchoGrafico={anchoGrafico} alIr={ir} />,
    cielo: () => <Cielo ancho={ancho - 2 * LADOS - 32} alIr={ir} />,
    sueno: () => <SuenoDeAnoche anchoGrafico={anchoGrafico} alIr={ir} />,
    agua: () => <Agua />,
    consejos: () => <ParaHoy />,
  };
  const enOrden = orden.filter((b) => visibles.has(b));
  const control = <ControlCerca key="control" alIr={() => ir('progreso')} />;
  return (
    <View style={{ width: ancho }} ref={pagina}>
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ paddingTop: arriba + DEBAJO_DE_LA_HORA, paddingHorizontal: LADOS, paddingBottom: abajo + 40 }}
        showsVerticalScrollIndicator={false}
        scrollsToTop={esLaActual}
        scrollEventThrottle={16}
        // Al mover Inicio, el globo se va: se quedaría colgado lejos del botón.
        onScrollBeginDrag={cerrarGlobo}
      >
        <View style={estilos.cabecera}>
          <View style={estilos.cabeceraTextos}>
            <Text style={estilos.fecha} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{fechaCorta(e.hoy)}</Text>
            <Text style={estilos.titulo}>{t('inicio.titulo')}</Text>
          </View>
          {!primerDia && energia && (
            <View ref={boton} collapsable={false} style={estilos.energia}>
              {/* En una pantalla angosta (320, con Zoom de pantalla), el botón sin su título: si no, la fecha baja a dos líneas. */}
              <BotonDeEnergia datos={energia} abierto={!!globo && !globo.cerrando} alTocar={abrirGlobo} conTitulo={ancho >= ANCHO_CON_TITULO} />
            </View>
          )}
        </View>
        {primerDia ? (
          <PrimerDia ancho={ancho - 2 * LADOS - 34} alIr={ir} />
        ) : enOrden.flatMap((b, i) => {
          // Sumar, sacar u ordenar bloques en Personalizar nunca es de golpe: entran, salen y se acomodan.
          const bloque = (
            <Animated.View key={b} entering={ENTRA_BLOQUE} exiting={SALE_BLOQUE} layout={ACOMODA}>
              {armar[b]()}
            </Animated.View>
          );
          // El control, cuando se acerca, debajo de la luna (o arriba de todo, sin la luna).
          const lista = b === 'calorias' ? [bloque, control] : i === 0 && !visibles.has('calorias') ? [control, bloque] : [bloque];
          // La invitación de Ascent, debajo del segundo bloque: se ve sin bajar y no tapa lo de hoy.
          return CON_ASCENT && i === Math.min(1, enOrden.length - 1) ? [...lista, <InvitacionDeAscent key="ascent" />] : lista;
        })}
        {/* Sin «Para hoy» a la vista (el primer día, o sacado en Personalizar), lo que hay que hacer hoy va solo. */}
        {(primerDia || !visibles.has('consejos')) && <PendientesSolos />}
        <View style={estilos.pie}>
          <Pressable onPress={() => setPersonalizando(true)} style={({ pressed }) => [estilos.personalizar, pressed && estilos.botonApretado]} accessibilityRole="button">
            <Icono nombre="line.3.horizontal" tam={15} color="rgba(239, 230, 207, 0.72)" />
            <Text style={estilos.personalizarTexto}>{t('inicio.personalizar')}</Text>
          </Pressable>
        </View>
      </ScrollView>
      <FranjaBajoLaHora scrollY={scrollY} arriba={arriba} />
      {globo && energia && (
        <GloboDeEnergia
          datos={energia}
          arriba={globo.arriba}
          derecha={globo.derecha}
          anchoDePagina={ancho}
          cerrando={globo.cerrando}
          alCerrar={cerrarGlobo}
          alCerrado={quitarGlobo}
          alIrASueno={() => {
            cerrarGlobo();
            irAEnergia();
            ir('sueno');
          }}
        />
      )}
      <Personalizar abierta={personalizando} orden={orden} visibles={visibles} alCerrar={() => setPersonalizando(false)} />
      <TodoLoDeHoy
        abierta={todo}
        alCerrar={() => setTodo(false)}
        alVerComida={() => {
          setTodo(false);
          ir('comida');
        }}
      />
    </View>
  );
}

/**
 * Un bloque que lleva a su sección. VoiceOver dice lo que muestra, con los valores a los que llega (no
 * la cifra mientras cuenta), y adónde lleva: con el título solo, no se sabía qué había adentro.
 */
function Lleva({ a, alIr, etiqueta, cielo, children }: { a: Pestana; alIr: Ir; etiqueta: string; cielo?: boolean; children: ReactNode }) {
  return (
    <Pressable
      onPress={() => alIr(a)}
      style={({ pressed }) => [bloques.bloque, cielo && bloques.bloqueCielo, pressed && bloques.apretado]}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityHint={t('inicio.lector.lleva', { seccion: t(`pestanas.${a}`) })}
    >
      {children}
    </Pressable>
  );
}

/** Lo que dice VoiceOver de un bloque: lo que hay, en frases, sin lo que no está. */
const frases = (...partes: (string | false | null | undefined)[]) => partes.filter(Boolean).join('. ');

const Chip = ({ texto, tipo }: { texto: string; tipo?: 'bien' | 'atencion' | 'tenue' }) => (
  <View style={[estilos.chip, tipo === 'bien' && estilos.chipBien, tipo === 'atencion' && estilos.chipAtencion]}>
    <Text style={[estilos.chipTexto, tipo === 'bien' && estilos.chipTextoBien, tipo === 'atencion' && estilos.chipTextoAtencion]}>{texto}</Text>
  </View>
);

/** Lo que la figura de las calorías se mete en el margen de la tarjeta, como en la galería (.in-luna, .kc-grande). */
const MARGEN_DE_LA_FIGURA = {
  luna: { marginTop: -6, marginRight: -4, marginBottom: -6, marginLeft: -10 },
  anillo: { marginTop: -2, marginRight: 2, marginBottom: -2, marginLeft: -2 },
  macros: { marginTop: -2, marginRight: 2, marginBottom: -2, marginLeft: -2 },
  arco: null,
  barra: null,
} as const;

// ------------------------------------------------------------------ calorías y macros: lo que queda
type Comido = ReturnType<typeof totalDe>;

/** Las calorías: tocarlas abre «Todo lo de hoy». */
function Abre({ alTocar, etiqueta, children }: { alTocar: () => void; etiqueta: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={alTocar}
      style={({ pressed }) => [bloques.bloque, estilos.calorias, pressed && bloques.apretado]}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityHint={t('inicio.todo.titulo')}
    >
      {children}
    </Pressable>
  );
}

function Calorias({ alTocar, ancho }: { alTocar: () => void; ancho: number }) {
  const e = useEstado();
  const numeros = e.numeros;
  const meta = metaDelDia(e, e.hoy);
  const comido = totalDe(e.registros, e.hoy, e.hoy);
  const titulo = t('inicio.bloques.calorias');
  if (!meta) {
    return (
      <Abre alTocar={alTocar} etiqueta={frases(titulo, numeros && t('inicio.lector.llevas', { n: numero(Math.round(comido.kcal)) }), t('comida.sinMeta'))}>
        <View style={estilos.calArriba}>
          <View style={MARGEN_DE_LA_FIGURA.luna}><Luna tam={124} fraccion={0} /></View>
          <View style={estilos.calCifra}>
            <Text style={estilos.calEtiqueta}>{titulo}</Text>
            {numeros && <Text style={estilos.calNumero} {...CIFRA_GRANDE}>{numero(Math.round(comido.kcal))}</Text>}
            <Text style={estilos.nota}>{t('comida.sinMeta')}</Text>
          </View>
        </View>
      </Abre>
    );
  }
  return (
    <Abre alTocar={alTocar} etiqueta={frases(titulo, ...loQueQueda(comido, meta, numeros))}>
      <CaloriasConMeta numeros={numeros} comido={comido} meta={meta} ancho={ancho} />
    </Abre>
  );
}

/** Lo que queda del día, para VoiceOver: las calorías y cada macro, con lo que se ve al terminar de contar. */
function loQueQueda(comido: Comido, meta: Macros, numeros: boolean): string[] {
  const queda = Math.round(meta.kcal - comido.kcal);
  const kcal = queda >= 0 ? t('inicio.lector.quedan', { n: numero(queda), meta: numero(meta.kcal) }) : t('inicio.lector.deMas', { n: numero(-queda), meta: numero(meta.kcal) });
  const macros = MACROS.map((m) => {
    const macro = t(`comida.${m}`);
    const resto = Math.round(meta[m] - comido[m]);
    const estado = estadoDeMacro(comido[m], meta[m]);
    if (estado === 'cumplido') return t('inicio.lector.macroListo', { macro });
    if (!numeros) return t(estado === 'falta' ? 'inicio.lector.macroFaltaSinNumeros' : 'inicio.lector.macroPasadoSinNumeros', { macro });
    return estado === 'falta' ? t('inicio.lector.macroFalta', { macro, n: numero(resto) }) : t('inicio.lector.macroPasado', { macro, n: numero(-resto) });
  });
  return numeros ? [kcal, ...macros] : macros;
}

/** Cuánto de la meta se comió. Con una meta de 0 (a mano), lleno si se comió algo y vacío si no: nunca NaN ni Infinity. */
const deLaMeta = (comido: number, meta: number) => (meta > 0 ? comido / meta : comido > 0 ? 1 : 0);

// Aparte, así el hook de la cifra que cuenta no depende de si hay meta.
function CaloriasConMeta({ numeros, comido, meta, ancho }: { numeros: boolean; comido: Comido; meta: Macros; ancho: number }) {
  const e = useEstado();
  const estilo = e.kcal;
  const queda = meta.kcal - comido.kcal;
  const de = {
    fraccion: deLaMeta(comido.kcal, meta.kcal),
    macros: { proteina: deLaMeta(comido.proteina, meta.proteina), carbohidratos: deLaMeta(comido.carbohidratos, meta.carbohidratos), grasas: deLaMeta(comido.grasas, meta.grasas) },
    comidas: comidasDelDia(e.registros, e.hoy, e.hoy).filter((c) => !c.planificada).map((c) => c.total.kcal),
  };
  const figura = <FiguraGrande estilo={estilo} de={de} numeros={numeros} ancho={ancho} />;
  // Al anotar, «te quedan» cuenta hasta lo nuevo en vez de saltar. Con su signo: de «te quedan 120» a 80
  // de más baja hasta cero y sube, y la etiqueta cambia cuando cambia lo que se ve (contaba 120 → 80 ya «de más»).
  const cifra = Math.round(useCuenta(Math.round(queda)));
  return (
    <>
      {/* La luna, un anillo o los macros, al lado de la cifra; el arco, alrededor; la barra, abajo. */}
      <Animated.View key={estilo} entering={ENTRA_BLOQUE} layout={ACOMODA} style={[estilos.calArriba, estilo === 'arco' && estilos.calConArco, estilo === 'barra' && estilos.calConBarra]}>
        {estilo !== 'barra' && <View style={MARGEN_DE_LA_FIGURA[estilo]}>{figura}</View>}
        {numeros && (
          <Aparece style={[estilos.calCifra, estilo === 'arco' && estilos.calCifraEnArco]}>
            <Text style={estilos.calEtiqueta}>{t(cifra >= 0 ? 'inicio.teQuedan' : 'inicio.deMas')}</Text>
            <Text style={[estilos.calNumero, estilo === 'arco' && estilos.centrado]} {...CIFRA_GRANDE}>{numero(Math.abs(cifra))}</Text>
            <Text style={estilos.calDe}>{t('inicio.kcalDe', { comido: numero(Math.round(comido.kcal)), meta: numero(meta.kcal) })}</Text>
          </Aparece>
        )}
        {estilo === 'barra' && figura}
      </Animated.View>
      <View style={estilos.macros}>
        {MACROS.map((m) => {
          const estado = estadoDeMacro(comido[m], meta[m]);
          const resto = meta[m] - comido[m];
          const valor = estado === 'falta' ? t('inicio.gramos', { n: numero(Math.round(resto)) }) : estado === 'pasado' ? t('inicio.gramos', { n: `+${numero(Math.round(-resto))}` }) : t('inicio.listo');
          return (
            <View key={m} style={estilos.macro}>
              <View style={estilos.macroNombre}>
                <PuntoDeMacro macro={m} estado={estado} />
                <NombreDeMacro macro={m} style={estilos.macroNombreTexto} />
              </View>
              {numeros && <Text style={estilos.macroValor} {...EN_SU_COLUMNA}>{valor}</Text>}
              <View style={[estilos.barra, { backgroundColor: fondoDeMacro(m) }]}>
                <Relleno fraccion={deLaMeta(comido[m], meta[m])} style={[estilos.barraLlena, { backgroundColor: COLOR_DE_MACRO[m], opacity: estado === 'falta' ? 0.9 : 1 }]} />
              </View>
              {/* Lo comido y la meta siempre a la vista: también al pasarse (lo pediste el 30/10/2026). */}
              {numeros && <Text style={estilos.macroDe} {...EN_SU_COLUMNA}>{t('comida.gramosDe', { n: numero(Math.round(comido[m])), meta: numero(meta[m]) })}</Text>}
            </View>
          );
        })}
      </View>
    </>
  );
}

// ------------------------------------------------------------------ el progreso al objetivo
function Objetivo({ alIr }: { alIr: Ir }) {
  const p = usePersona();
  const e = useEstado();
  const sistema = sistemaDe(e);
  const cifraDe = (x: number) => cifraDePeso(x, sistema).cifra;
  const unidad = pesoCorporalEn(1, sistema).unidad;
  const g = p.progreso;
  const metaKg = p.perfil.pesoMeta;
  const bien = g.estado === 'enCamino' || g.estado === 'llegaste' || g.estado === 'estable';
  const titulo = t('inicio.bloques.objetivo');
  const estado = t(`progreso.estados.${g.estado}`);
  const [cifra, texto]: [string, string] = g.fecha && metaKg
    ? [fechaDiaMes(g.fecha), t('inicio.llegarias', { kg: cifraDe(metaKg), unidad })]
    : g.estado === 'llegaste' && metaKg
      ? [textoDePeso(metaKg, sistema), t('inicio.yaLlegaste')]
      : [g.peso === null ? '—' : textoDePeso(g.peso, sistema), t('inicio.tendencia')];
  // Sin peso, la raya no se lee: se dice que todavía no hay pesadas.
  const dato = cifra === '—' ? t('inicio.lector.sinPeso') : `${cifra}, ${texto}`;
  return (
    <Lleva a={SECCION.objetivo} alIr={alIr} etiqueta={frases(titulo, p.deEjemplo && t('inicio.ejemplo'), estado, dato)}>
      <Cabeza
        titulo={titulo}
        derecha={(
          <View style={estilos.chips}>
            {p.deEjemplo && <Chip texto={t('inicio.ejemplo')} tipo="tenue" />}
            <Chip texto={estado} tipo={bien ? 'bien' : g.estado === 'faltanDatos' || g.estado === 'sinMeta' || g.estado === 'todaviaNo' ? 'tenue' : 'atencion'} />
          </View>
        )}
      />
      <View style={estilos.objFila}>
        <Text style={estilos.objCifra}>{cifra}</Text>
        <Text style={estilos.objTexto}>{texto}</Text>
      </View>
      {g.hecho !== null && p.pesoInicial !== null && g.peso !== null && metaKg ? (
        <Camino hecho={g.hecho} etiquetas={[cifraDe(p.pesoInicial), cifraDe(g.peso), cifraDe(metaKg)]} />
      ) : null}
    </Lleva>
  );
}

// ------------------------------------------------------------------ el peso y el balance
function Peso({ anchoGrafico, alIr }: { anchoGrafico: number; alIr: Ir }) {
  const p = usePersona();
  const e = useEstado();
  const sistema = sistemaDe(e);
  const v = p.pesoHoy !== null ? cifraDePeso(p.pesoHoy, sistema) : null;
  const cambio = p.cambio7 !== null ? pesoCorporalEn(Math.abs(p.cambio7), sistema).valor * Math.sign(p.cambio7) : null;
  const titulo = t('inicio.bloques.peso');
  const textoDelPeso = cambio === null ? t('inicio.tendencia') : t('inicio.enSieteDias', { n: conSigno(cambio, 1), unidad: pesoCorporalEn(1, sistema).unidad });
  const dias = p.balance.dias.length;
  const cifraDelBalance = e.numeros && dias > 0 && p.balance.promedio !== null ? `${conSigno(Math.round(p.balance.promedio))} ${t('inicio.kcalPorDia')}` : null;
  const textoDelBalance = !dias ? t('progreso.sinBalance') : e.numeros ? plural('inicio.balanceCorto', dias) : plural('inicio.balanceDiasSinNumeros', dias);
  const etiqueta = frases(
    titulo,
    p.deEjemplo && t('inicio.ejemplo'),
    v ? `${v.cifra} ${v.unidad}, ${textoDelPeso}` : t('inicio.lector.sinPeso'),
    p.gasto !== null && (cifraDelBalance ? `${cifraDelBalance}, ${textoDelBalance}` : textoDelBalance),
  );
  return (
    <Lleva a={SECCION.peso} alIr={alIr} etiqueta={etiqueta}>
      <Cabeza titulo={titulo} derecha={p.deEjemplo ? <Chip texto={t('inicio.ejemplo')} tipo="tenue" /> : undefined} />
      <View style={estilos.fila}>
        <View style={estilos.dato}>
          <Text style={estilos.datoCifra}>
            {v ? v.cifra : '—'}
            <Text style={estilos.datoUnidad}>{v ? ` ${v.unidad}` : ''}</Text>
          </Text>
          <Text style={estilos.datoTexto}>{textoDelPeso}</Text>
        </View>
        {/* Con una sola pesada no hay línea, solo un punto suelto. */}
        {p.serie30.filter((x) => x.punto !== null).length >= 2 && <Aparece><Linea serie={p.serie30} ancho={anchoGrafico} alto={44} /></Aparece>}
      </View>
      {p.gasto !== null && (
        <View style={[estilos.fila, estilos.filaSegunda]}>
          <View style={estilos.dato}>
            {/* Sin días todavía, solo lo que falta: una raya y «kcal por día» no dicen nada. */}
            {e.numeros && dias > 0 && (
              <Text style={estilos.datoCifra}>
                {p.balance.promedio === null ? '—' : conSigno(Math.round(p.balance.promedio))}
                <Text style={estilos.datoUnidad}>{` ${t('inicio.kcalPorDia')}`}</Text>
              </Text>
            )}
            <Text style={estilos.datoTexto}>{textoDelBalance}</Text>
          </View>
          {/* El balance llega hasta ayer (persona.ts): cada barra va en su día. */}
          {dias > 0 && <Balance dias={p.balance.dias} hasta={sumarDias(e.hoy, -1)} gasto={p.gasto} ancho={anchoGrafico} alto={44} />}
        </View>
      )}
    </Lleva>
  );
}

// ------------------------------------------------------------------ el día en el cielo
/** La constelación de hoy en chico, con lo encendido: lo que llega de Salud está en Sueño y en Hábitos. */
function Cielo({ ancho, alIr }: { ancho: number; alIr: Ir }) {
  const dia = useCieloDeHoy();
  const encendidos = useEncendidos();
  const hechos = encendidos.filter(Boolean).length;
  const titulo = t('inicio.bloques.cielo');
  return (
    <Lleva a={SECCION.cielo} alIr={alIr} cielo etiqueta={frases(titulo, dia.habitos.length > 0 && t('inicio.lector.habitos', { n: hechos, total: dia.habitos.length }))}>
      <Cabeza titulo={titulo} derecha={dia.habitos.length ? <Cuenta texto={t('inicio.encendidas', { n: hechos, total: dia.habitos.length })} /> : undefined} />
      {dia.constelacion ? <MiniCielo constelacion={dia.constelacion} encendidas={encendidos} ancho={ancho} alto={118} /> : <View style={{ height: 40 }} />}
    </Lleva>
  );
}

// ------------------------------------------------------------------ el sueño de anoche
function SuenoDeAnoche({ anchoGrafico, alIr }: { anchoGrafico: number; alIr: Ir }) {
  const s = useSueno();
  const e = useEstado();
  const noche = s.noches.find((n) => n.clave === e.hoy);
  const calidad = noche ? calidadDeNoche(noche, s.necesidad, ultimasNoches(s.noches, sumarDias(e.hoy, -1), 14)) : null;
  const titulo = t('inicio.bloques.sueno');
  const estimada = noche?.moss?.origen === 'estimada';
  const horario = noche ? t('inicio.horario', { desde: horaDelDia(noche.dormirse + 18 * 60), hasta: horaDelDia(noche.despertar + 18 * 60) }) : '';
  const etiqueta = frases(
    titulo,
    s.deEjemplo && t('inicio.ejemplo'),
    estimada && t('sueno.origen.estimada'),
    calidad && t('inicio.calidad', { n: calidad.puntos }),
    noche ? `${duracion(noche.dormido)}, ${horario}` : t('sueno.sinNoche'),
  );
  return (
    <Lleva a={SECCION.sueno} alIr={alIr} etiqueta={etiqueta}>
      <Cabeza
        titulo={titulo}
        derecha={(
          <View style={estilos.chips}>
            {s.deEjemplo && <Chip texto={t('inicio.ejemplo')} tipo="tenue" />}
            {/* Sin reloj, si todavía es lo que estimó el teléfono, lo dice. */}
            {estimada && <Chip texto={t('sueno.origen.estimada')} tipo="tenue" />}
            {calidad && <Cuenta texto={t('inicio.calidad', { n: calidad.puntos })} />}
          </View>
        )}
      />
      {noche ? (
        <View style={estilos.fila}>
          <View style={estilos.dato}>
            <Text style={estilos.datoCifra}>{duracion(noche.dormido)}</Text>
            <Text style={estilos.datoTexto}>{horario}</Text>
          </View>
          <Hipnograma desde={noche.dormirse} hasta={noche.despertar} tramos={noche.tramos} ancho={anchoGrafico} alto={44} />
        </View>
      ) : (
        <Text style={[estilos.nota, estilos.notaSola]}>{t('sueno.sinNoche')}</Text>
      )}
    </Lleva>
  );
}

// ------------------------------------------------------------------ el agua
/** El resplandor del vaso lleno (.in-vasos i.lleno): llega con el mismo fundido con que se llena. */
function LuzDelVaso({ lleno }: { lleno: boolean }) {
  const luz = useAnimatedStyle(() => ({ opacity: withTiming(lleno ? 1 : 0, { duration: 320, reduceMotion: ReduceMotion.Never }) }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, estilos.vasoLuz, luz]} />;
}

function Agua() {
  const e = useEstado();
  const ml = aguaDelDia(e.agua.values(), e.hoy);
  const vasos = Math.round(ml / VASO_ML);
  // La meta, ocho vasos; con cuidados de salud, la suya (2,5 L con cálculos) o, si Moss no la pide (el riñón),
  // ninguna: solo lo tomado, sin vasos por llenar.
  const meta = metaDeAguaDe(e);
  const vasosDeMeta = meta === null ? 0 : Math.round(meta / VASO_ML);
  // Restar un vaso: mantener apretada la fila (o el «+») quita el último de hoy, con «Deshacer». Sin agua hoy, nada.
  const quitar = () => {
    quitarUltimoVaso(avisar);
  };
  return (
    <View style={bloques.bloque}>
      <Cabeza titulo={t('inicio.bloques.agua')} />
      <Mantener alMantener={quitar} style={estilos.fila}>
        <Text style={estilos.datoCifra}>
          {decimal(ml / 1000, idioma())}
          <Text style={estilos.datoUnidad}>{meta === null ? ' L' : ` ${t('inicio.deLitros', { meta: decimal(meta / 1000, idioma()) })}`}</Text>
        </Text>
        <View style={estilos.vasos}>
          {Array.from({ length: Math.max(vasosDeMeta, vasos) }, (_, i) => (
            // Los de más de la meta entran y se van de a uno, y los otros se corren para hacerles lugar.
            <Animated.View key={i} layout={ACOMODA} exiting={i >= vasosDeMeta ? SALE_VASO : undefined}>
              <LuzDelVaso lleno={i < vasos} />
              <Vaso lleno={i < vasos} extra={i >= vasosDeMeta} style={estilos.vaso} llenoStyle={estilos.vasoLleno} />
            </Animated.View>
          ))}
        </View>
        <Pressable
          onPress={() => {
            const toma = elAlmacen().sumarAgua(VASO_ML);
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            // Un toque de más no queda: el aviso de la app lo deshace, como en el «+».
            avisar(t('mas.vasoSumado'), () => elAlmacen().quitarAgua(toma.id));
          }}
          onLongPress={quitar}
          delayLongPress={MANTENER_MS}
          style={({ pressed }) => [estilos.aguaMas, pressed && estilos.botonApretado]}
          accessibilityRole="button"
          accessibilityLabel={t('mas.sumarVaso')}
          // Con VoiceOver, quitar el último vaso es una acción del «+» (mantener apretado no es la única forma).
          accessibilityHint={ml > 0 ? t('mas.mantenerParaQuitar') : undefined}
          accessibilityActions={ml > 0 ? [{ name: 'quitar', label: t('mas.quitarVaso') }] : undefined}
          onAccessibilityAction={(ev) => {
            if (ev.nativeEvent.actionName === 'quitar') quitar();
          }}
          hitSlop={6}
        >
          <Icono nombre="plus" tam={15} peso="semibold" />
        </Pressable>
      </Mantener>
    </View>
  );
}

// ------------------------------------------------------------------ personalizar
/** El alto de cada fila con el texto de siempre; con el texto grande, todas crecen hasta la más alta. */
const ALTO_FILA = 59;
const LADO_CERRAR = 32;
const FILA_LEVANTADA = '#16203f';
// El fondo de las hojas de la galería (.hb): de la noche clara a la oscura.
const FONDO_DE_LA_HOJA = degradado('linear-gradient(180deg, #0f1733 0%, #0a1026 55%, #080c1d 100%)');

/** Una hoja con los bloques: la llave muestra u oculta, y se ordenan arrastrando de la manija (o, con VoiceOver, con «Subir» y «Bajar»). */
function Personalizar({ abierta, orden, visibles, alCerrar }: { abierta: boolean; orden: Bloque[]; visibles: Set<Bloque>; alCerrar: () => void }) {
  const insets = useSafeAreaInsets();
  const arrastrada = useSharedValue(-1);
  const dy = useSharedValue(0);
  // El orden en que empezó el arrastre: con el orden nuevo ya pintado, lo corrido vuelve a cero en el mismo cuadro.
  const version = orden.join();
  const versionDelArrastre = useSharedValue('');
  useEffect(() => {
    arrastrada.set(-1);
    dy.set(0);
  }, [version, arrastrada, dy]);
  // Se baja con el dedo desde arriba (la pestañita, el título y el texto): lo de abajo son las manijas, que ordenan.
  const reducido = useReducedMotion();
  const hoja = useBajarParaCerrar({ alCerrar, conScroll: false });
  const { reiniciar } = hoja;
  useEffect(() => {
    if (abierta) reiniciar();
  }, [abierta, reiniciar]);
  // Es un Modal propio: un aviso o un widget que llevan a otro lado también la cierran.
  useCerrarConLasCapas(abierta, alCerrar);
  // Las filas van una debajo de otra con el mismo alto (así arrastrar cuenta de a una fila): el de la
  // que más necesita, que con el texto grande pasa de los 56.
  const [altosDelNombre, setAltosDelNombre] = useState<Partial<Record<Bloque, number>>>({});
  const alto = Math.max(ALTO_FILA, ...orden.map((b) => (altosDelNombre[b] ?? 0) + 24));
  const medir = (b: Bloque, h: number) => setAltosDelNombre((antes) => (antes[b] === h ? antes : { ...antes, [b]: h }));
  const guardar = (o: Bloque[], v: Set<Bloque>) => elAlmacen().ponerInicio({ orden: o, visibles: o.filter((b) => v.has(b)) });
  const mover = (desde: number, hasta: number) => {
    if (desde === hasta || hasta < 0 || hasta >= orden.length) return;
    const nuevo = [...orden];
    const [b] = nuevo.splice(desde, 1);
    nuevo.splice(hasta, 0, b);
    Haptics.selectionAsync().catch(() => {});
    guardar(nuevo, visibles);
  };
  // Con VoiceOver se ordena con las acciones de la manija: dice dónde quedó.
  const moverConElLector = (desde: number, hasta: number) => {
    if (hasta < 0 || hasta >= orden.length) return;
    mover(desde, hasta);
    anunciar(t('inicio.lugar', { n: hasta + 1, total: orden.length }));
  };
  return (
    <Modal visible={abierta} transparent animationType={reducido ? 'fade' : 'slide'} onRequestClose={alCerrar}>
      <GestureHandlerRootView style={estilos.modal}>
        <Animated.View style={[StyleSheet.absoluteFill, estilos.modalVelo, hoja.velo]} pointerEvents="none" />
        <Pressable style={StyleSheet.absoluteFill} onPress={alCerrar} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} />
        <Animated.View style={[estilos.hoja, { paddingBottom: insets.bottom + 6 }, hoja.estilo]} onLayout={hoja.medir} accessibilityViewIsModal onAccessibilityEscape={alCerrar}>
          <CabezaQueBaja arrastre={hoja} style={estilos.hojaArriba}>
            <View style={estilos.asa} />
            <Text style={estilos.hojaTitulo}>{t('inicio.personalizarTitulo')}</Text>
            <Pressable
              onPress={alCerrar}
              style={({ pressed }) => [estilos.cerrar, pressed && estilos.botonApretado]}
              hitSlop={margenDeToque(LADO_CERRAR)}
              accessibilityRole="button"
              accessibilityLabel={t('comida.cerrar')}
            >
              <Icono nombre="xmark" tam={13} color="rgba(239, 230, 207, 0.75)" peso="semibold" />
            </Pressable>
            <Text style={estilos.hojaTexto}>{t('inicio.personalizarTexto')}</Text>
          </CabezaQueBaja>
          {/* Los bloques, en su caja; el borde suma dos puntos al alto de las filas. */}
          <View style={[estilos.lista, { height: alto * orden.length + 2 }]}>
            {orden.map((b, i) => (
              <FilaDeOrden
                key={b}
                bloque={b}
                indice={i}
                total={orden.length}
                alto={alto}
                visible={visibles.has(b)}
                arrastrada={arrastrada}
                dy={dy}
                version={version}
                versionDelArrastre={versionDelArrastre}
                alMover={mover}
                alMoverConElLector={moverConElLector}
                alMedirElNombre={(h) => medir(b, h)}
                alCambiar={(si) => {
                  const v = new Set(visibles);
                  if (si) v.add(b);
                  else v.delete(b);
                  guardar(orden, v);
                }}
              />
            ))}
          </View>
          <Text style={estilos.hojaNota}>{t('inicio.personalizarNota')}</Text>
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function FilaDeOrden(p: {
  bloque: Bloque; indice: number; total: number; alto: number; visible: boolean; arrastrada: SharedValue<number>; dy: SharedValue<number>;
  version: string; versionDelArrastre: SharedValue<string>; alMover: (desde: number, hasta: number) => void; alMoverConElLector: (desde: number, hasta: number) => void;
  alMedirElNombre: (alto: number) => void; alCambiar: (si: boolean) => void;
}) {
  const { indice, total, alto, arrastrada, dy, version, versionDelArrastre, alMover } = p;
  const nombre = t(`inicio.bloques.${p.bloque}`);
  const pan = usePanGesture({
    onActivate: () => {
      'worklet';
      versionDelArrastre.set(version);
      arrastrada.set(indice);
      dy.set(0);
    },
    onUpdate: (ev) => {
      'worklet';
      dy.set(ev.translationY);
    },
    onDeactivate: (ev) => {
      'worklet';
      const hasta = Math.max(0, Math.min(total - 1, indice + Math.round(ev.translationY / alto)));
      // Se suelta en su lugar nuevo y ahí queda hasta que llega el orden nuevo; sin moverse, vuelve al suyo.
      dy.set(withTiming((hasta - indice) * alto, { duration: 150 }, (terminado) => {
        if (hasta !== indice) scheduleOnRN(alMover, indice, hasta);
        else if (terminado) arrastrada.set(-1);
      }));
    },
  });
  // La que se arrastra sigue al dedo, levantada (con su fondo, como .in-fila-orden.moviendo), y las otras le hacen lugar.
  const estilo = useAnimatedStyle(() => {
    const a = arrastrada.get();
    if (a >= 0 && versionDelArrastre.get() !== version) return { transform: [{ translateY: 0 }], zIndex: 1, backgroundColor: 'transparent', borderRadius: 0 };
    if (a === indice) return { transform: [{ translateY: dy.get() }], zIndex: 2, backgroundColor: FILA_LEVANTADA, borderRadius: 12 };
    if (a < 0) return { transform: [{ translateY: withTiming(0, { duration: 150 }) }], zIndex: 1, backgroundColor: 'transparent', borderRadius: 0 };
    const hasta = Math.max(0, Math.min(total - 1, a + Math.round(dy.get() / alto)));
    const corre = a < hasta ? (indice > a && indice <= hasta ? -alto : 0) : indice < a && indice >= hasta ? alto : 0;
    return { transform: [{ translateY: withTiming(corre, { duration: 150 }) }], zIndex: 1, backgroundColor: 'transparent', borderRadius: 0 };
  });
  const acciones = [
    ...(indice > 0 ? [{ name: 'subir', label: t('inicio.subir') }] : []),
    ...(indice < total - 1 ? [{ name: 'bajar', label: t('inicio.bajar') }] : []),
  ];
  return (
    <Animated.View style={[estilos.filaOrden, indice > 0 && estilos.filaConRaya, { top: indice * alto, height: alto }, estilo]}>
      <GestureDetector gesture={pan}>
        {/* Ordenar era solo arrastrando: VoiceOver lo hace con las acciones «Subir» y «Bajar» de la manija. */}
        <View
          style={estilos.manija}
          accessible
          accessibilityLabel={t('inicio.moverBloque', { bloque: nombre })}
          accessibilityActions={acciones}
          onAccessibilityAction={(ev) => p.alMoverConElLector(indice, ev.nativeEvent.actionName === 'subir' ? indice - 1 : indice + 1)}
        >
          <Icono nombre="line.3.horizontal" tam={18} color="rgba(239, 230, 207, 0.45)" />
        </View>
      </GestureDetector>
      <Text style={estilos.filaNombre} maxFontSizeMultiplier={1.6} onLayout={(ev) => p.alMedirElNombre(ev.nativeEvent.layout.height)}>{nombre}</Text>
      <Switch value={p.visible} onValueChange={p.alCambiar} trackColor={{ true: colores.oro, false: 'rgba(239, 230, 207, 0.16)' }} thumbColor={colores.pergamino} accessibilityLabel={nombre} />
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  fecha: { fontFamily: letras.texto, fontSize: 11, letterSpacing: 2.2, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.58)', ...justo('texto', 11, 13.2) },
  titulo: { fontFamily: letras.numeroMedio, fontSize: 28, letterSpacing: -0.3, color: colores.pergamino, ...justo('numero', 28) },
  // De la cabecera al primer bloque, 16 (los bloques ya traen 14).
  cabecera: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 2 },
  cabeceraTextos: { flexShrink: 1, gap: 8 },
  energia: { marginTop: -2, marginRight: -4 },
  botonApretado: { opacity: 0.6, transform: [{ scale: 0.94 }] },
  calorias: { paddingTop: 12, paddingBottom: 16 },
  calConArco: { flexDirection: 'column', alignItems: 'center', paddingTop: 6 },
  calConBarra: { flexDirection: 'column', alignItems: 'stretch', gap: 16, paddingTop: 4 },
  calCifraEnArco: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  centrado: { textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(239, 230, 207, 0.07)' },
  chipBien: { backgroundColor: 'rgba(166, 191, 148, 0.1)' },
  chipAtencion: { backgroundColor: 'rgba(232, 196, 106, 0.1)' },
  chipTexto: { fontFamily: letras.textoMedio, fontSize: 10, letterSpacing: 0.8, color: 'rgba(239, 230, 207, 0.7)', ...justo('texto', 10) },
  chipTextoBien: { color: colores.salvia },
  chipTextoAtencion: { color: colores.oroClaro },
  calArriba: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  calCifra: { flex: 1, gap: 4, minWidth: 0 },
  calEtiqueta: { fontFamily: letras.texto, fontSize: 10, letterSpacing: 1.8, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.62)', ...justo('texto', 10) },
  calNumero: { fontFamily: letras.numeroLiviano, fontSize: 54, letterSpacing: -1.35, color: colores.cifra, fontVariant: ['tabular-nums'], ...justo('numero', 54, 51.3) },
  calDe: { fontFamily: letras.texto, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.55)', fontVariant: ['tabular-nums'], ...justo('texto', 12.5, 15) },
  macros: { marginTop: 12, paddingTop: 13, flexDirection: 'row', gap: 12, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  macro: { flex: 1, gap: 5, minWidth: 0 },
  macroNombre: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroNombreTexto: { flexShrink: 1, fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 1.2, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.78)', ...justo('texto', 9.5) },
  macroValor: { fontFamily: letras.numero, fontSize: 20, color: colores.pergamino, fontVariant: ['tabular-nums'], ...justo('numero', 20) },
  macroDe: { fontFamily: letras.texto, fontSize: 11, color: 'rgba(239, 230, 207, 0.5)', fontVariant: ['tabular-nums'], ...justo('texto', 11) },
  barra: { height: 5, marginTop: 3, borderRadius: 3, overflow: 'hidden' },
  barraLlena: { height: '100%', borderRadius: 3 },
  objFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: 9 },
  objCifra: { fontFamily: letras.numero, fontSize: 26, letterSpacing: -0.2, color: colores.cifra, fontVariant: ['tabular-nums'], ...justo('numero', 26) },
  objTexto: { fontFamily: letras.texto, fontSize: 13, color: 'rgba(239, 230, 207, 0.62)', ...justo('texto', 13, 15.6) },
  nota: { marginTop: 5, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.58)', fontVariant: ['tabular-nums'] },
  notaSola: { marginTop: 11 },
  fila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14 },
  filaSegunda: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  dato: { flex: 1, gap: 5, minWidth: 0 },
  datoCifra: { fontFamily: letras.numero, fontSize: 26, letterSpacing: -0.2, color: colores.cifra, fontVariant: ['tabular-nums'], ...justo('numero', 26, 27) },
  datoUnidad: { fontFamily: letras.texto, fontSize: 12, letterSpacing: 0, color: 'rgba(239, 230, 207, 0.55)' },
  datoTexto: { fontFamily: letras.texto, fontSize: 11.5, lineHeight: 15, color: 'rgba(239, 230, 207, 0.55)', fontVariant: ['tabular-nums'] },
  vasos: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 3 },
  vaso: { width: 7, height: 16, borderTopLeftRadius: 2, borderTopRightRadius: 2, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, borderWidth: 1, borderColor: 'rgba(188, 216, 242, 0.35)' },
  vasoLleno: { backgroundColor: '#bcd8f2', borderColor: '#bcd8f2' },
  vasoLuz: { borderTopLeftRadius: 2, borderTopRightRadius: 2, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, boxShadow: '0 0 6px rgba(188, 216, 242, 0.5)' },
  aguaMas: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.42)', backgroundColor: 'rgba(232, 196, 106, 0.08)', alignItems: 'center', justifyContent: 'center' },
  pie: { alignItems: 'center', marginTop: 18 },
  personalizar: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.12)', backgroundColor: 'rgba(8, 12, 26, 0.6)' },
  personalizarTexto: { fontFamily: letras.texto, fontSize: 13, color: 'rgba(239, 230, 207, 0.72)', ...justo('texto', 13) },
  modal: { flex: 1, justifyContent: 'flex-end' },
  modalVelo: { backgroundColor: 'rgba(1, 2, 6, 0.6)' },
  hoja: { borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#0f1733', ...FONDO_DE_LA_HOJA, borderTopWidth: 1, borderColor: 'rgba(232, 196, 106, 0.2)' },
  asa: { width: 38, height: 5, borderRadius: 3, marginTop: 8, marginBottom: 6, backgroundColor: 'rgba(239, 230, 207, 0.22)' },
  // La cabecera llega a los bordes de la hoja: desde ahí también se baja.
  hojaArriba: { alignItems: 'center' },
  hojaTitulo: { marginTop: 6, fontFamily: letras.numeroMedio, fontSize: 17, color: colores.pergamino, ...justo('numero', 17) },
  cerrar: { position: 'absolute', right: 12, top: 8, width: LADO_CERRAR, height: LADO_CERRAR, borderRadius: LADO_CERRAR / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.08)' },
  hojaTexto: { marginTop: 12, marginHorizontal: 24, marginBottom: 10, textAlign: 'center', fontFamily: letras.texto, fontSize: 13, lineHeight: 18.2, color: 'rgba(239, 230, 207, 0.6)' },
  hojaNota: { marginTop: 12, marginHorizontal: 24, marginBottom: 4, textAlign: 'center', fontFamily: letras.texto, fontSize: 12, lineHeight: 16.8, color: 'rgba(239, 230, 207, 0.45)' },
  lista: { marginTop: 4, marginHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)', backgroundColor: 'rgba(239, 230, 207, 0.04)' },
  filaOrden: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 8, paddingRight: 14, borderColor: 'rgba(239, 230, 207, 0.07)' },
  filaConRaya: { borderTopWidth: 1 },
  manija: { width: 34, height: 44, alignItems: 'center', justifyContent: 'center' },
  filaNombre: { flex: 1, fontFamily: letras.texto, fontSize: 15, lineHeight: 18, color: colores.pergamino },
});
