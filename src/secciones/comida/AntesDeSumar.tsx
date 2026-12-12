// Lo que la ventana del alimento muestra antes de sumar (lo pediste el 22/10/2026, como en la
// galería): si está verificado y de dónde sale, cómo deja el día, las vitaminas y los minerales, y
// «Reportar un error». Lo que se abre crece y lo que se va se desvanece: nada aparece de golpe.

import * as Haptics from 'expo-haptics';
import { useEffect, useEffectEvent, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';

import { buzon } from '@/almacen/buzonDeMoss';
import { MOTIVOS, type Motivo } from '@/almacen/buzon';
import type { Detalle } from '@/comida/detalle';
import { VERSION_DE_LA_BASE } from '@/comida/version-de-la-base';
import { comoDejaElDia, MACROS as MACROS_DEL_DIA } from '@/dominio/dejaElDia';
import type { Macros } from '@/dominio/metas';
import { destacados, GRUPOS, referenciaDe, UNIDAD, type Micro, type Micros, type ParaQuien, type ReferenciaDe } from '@/dominio/micronutrientes';
import type { Secundarios } from '@/dominio/registros';
import { idioma, t } from '@/textos';
import { colores, letras } from '@/tema';
import { CabezaQueBaja, useBajarParaCerrar } from '../arrastre';
import { confirmarDescartar } from '../descartar';
import { ENTRA_FUNDIDO, ENTRA_HOJA, ENTRA_VELO, SALE_FUNDIDO, SALE_HOJA, SALE_VELO } from '../movimiento';
import { margenDeToque } from '../paso';
import { ACOMODA, Aparece } from '../tarjetas';
import { Boton, COLOR_DE_MACRO, Etiqueta, Icono, Pastilla } from './comunes';
import { numero } from './datos';
import { useSinGuardar } from './Paneles';

// ------------------------------------------------------------ verificado y de dónde sale
const TABLAS = ['cnf', 'taco', 'tbca', 'ciqual', 'cofid', 'afcd', 'argenfoods', 'uruguay'] as const;
const nombreDeTabla = (con: string) => {
  const prefijo = con.split(':')[0];
  return (TABLAS as readonly string[]).includes(prefijo) ? t(`comida.tablas.${prefijo as (typeof TABLAS)[number]}`) : t('comida.tablas.otra');
};
const fechaLarga = (clave: string) => new Date(`${clave}T12:00:00`).toLocaleDateString(idioma() === 'es' ? 'es-UY' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' });

/**
 * El sello junto a la fuente: verificado, o apagado si todavía no. Lo que publicó la comunidad lo dice
 * con su color (oro, no el verde de lo que Moss comparó con una tabla oficial).
 */
export function Sello({ verificado, comunidad = false }: { verificado: boolean; comunidad?: boolean }) {
  if (comunidad) {
    return (
      <View style={[estilos.sello, estilos.selloComunidad]}>
        <Icono nombre="checkmark" tam={9} color={colores.oroClaro} peso="bold" />
        <Text style={[estilos.selloTexto, { color: colores.oroClaro }]}>{t('comida.comunidad.sello')}</Text>
      </View>
    );
  }
  return (
    <View style={[estilos.sello, verificado && estilos.selloSi]}>
      {verificado && <Icono nombre="checkmark" tam={9} color={colores.salvia} peso="bold" />}
      <Text style={[estilos.selloTexto, verificado && { color: colores.salvia }]}>{t(verificado ? 'comida.verificado' : 'comida.sinVerificar')}</Text>
    </View>
  );
}

/** «¿De dónde sale esto?»: la base, la receta o la etiqueta, y con qué se comparó y cuándo. */
export function DeDonde({ detalle, origen }: { detalle: Detalle | null; origen: string }) {
  const lineas: string[] = [];
  if (!detalle) lineas.push(origen);
  else if (detalle.comunidad) {
    lineas.push(t('comida.comunidad.deDonde', { n: detalle.comunidad.personas }), t('comida.comunidad.reportar'));
  } else {
    const d = detalle;
    lineas.push(d.origen === 'receta' && d.receta ? t('comida.deDonde.receta', { n: d.receta.ingredientes.length, g: numero(d.receta.pesoFinal) })
      : d.origen === 'producto' ? t(d.atribucion === 'off' ? 'comida.deDonde.off' : d.aproximado ? 'comida.deDonde.aproximado' : d.deDonde ? 'comida.deDonde.cadena' : 'comida.deDonde.producto')
        : d.origen === 'propio' ? t('comida.deDonde.propio') : t('comida.deDonde.usda'));
    const v = d.verificado;
    lineas.push(!v ? t('comida.deDonde.sin') : v.con === 'ingredientes' ? t('comida.deDonde.ingredientes') : v.con === 'etiqueta' ? t('comida.deDonde.etiqueta')
      : t('comida.deDonde.con', { tabla: nombreDeTabla(v.con), fecha: fechaLarga(v.fecha) }));
  }
  return (
    <Aparece style={estilos.deDonde}>
      <Text style={estilos.deDondeTitulo}>{t('comida.deDonde.titulo')}</Text>
      {lineas.map((l) => <Text key={l} style={estilos.deDondeTexto}>{l}</Text>)}
    </Aparece>
  );
}

// ------------------------------------------------------------ cómo deja el día
/** Cada macro con lo que ya había (apagado) y lo que suma esto (con su color). Sin los números, solo las barras. */
export function ComoDeja({ antes, esto, meta, numeros = true }: { antes: Macros; esto: Macros; meta: Macros; numeros?: boolean }) {
  const { barras } = comoDejaElDia(antes, esto, meta);
  return (
    <View style={estilos.deja}>
      {MACROS_DEL_DIA.map((m) => {
        const desde = Math.min(1, barras[m].antes);
        const hasta = Math.min(1, barras[m].despues);
        const porcentaje = t('comida.porcentaje', { n: numero(Math.round(barras[m].despues * 100)) });
        return (
          <View key={m} style={estilos.barra} accessible accessibilityLabel={`${t(`comida.${m}`)}: ${porcentaje}`}>
            <Text style={estilos.barraNombre}>{t(`comida.${m}`)}</Text>
            <View style={estilos.pista}>
              <Animated.View layout={ACOMODA} style={[estilos.tramo, { width: `${desde * 100}%`, backgroundColor: COLOR_DE_MACRO[m], opacity: 0.34 }]} />
              <Animated.View layout={ACOMODA} style={[estilos.tramo, { left: `${desde * 100}%`, width: `${(hasta - desde) * 100}%`, backgroundColor: COLOR_DE_MACRO[m] }]} />
            </View>
            {numeros && <Text style={[estilos.barraPorcentaje, barras[m].despues >= 1 && { color: COLOR_DE_MACRO[m] }]}>{porcentaje}</Text>}
          </View>
        );
      })}
    </View>
  );
}

// ------------------------------------------------------------ vitaminas y minerales
const cifra = (n: number) => (n === 0 ? '0' : numero(n, n < 1 ? 2 : n < 10 ? 1 : 0));
function parteDelDiaTexto(micro: Micro, cantidad: number, referencia: ReferenciaDe): string {
  const r = referencia(micro);
  if (!r) return '';
  const n = numero(Math.round((cantidad / ('meta' in r ? r.meta : r.tope)) * 100));
  return t('meta' in r ? 'comida.micros.delDia' : 'comida.micros.delMaximo', { n });
}

type DelDia = 'fibra' | 'azucares' | 'saturadas' | 'sodio';
/** Lo de todo el día, cada uno en su grupo: la fibra y los azúcares aparte, el sodio con los minerales y las saturadas con las grasas. */
const DEL_DIA_EN: Partial<Record<Grupo, readonly DelDia[]>> = { carbohidratos: ['fibra', 'azucares'], minerales: ['sodio'], grasas: ['saturadas'] };
type Grupo = keyof typeof GRUPOS | 'carbohidratos';
const ORDEN: readonly Grupo[] = ['vitaminas', 'minerales', 'carbohidratos', 'grasas', 'otros'];

/**
 * Lo que más aporta, para la edad y el sexo de la persona, y todo al tocar «Ver todo». Con un cuidado, su referencia
 * y lo que pide mirar primero; en Todo lo de hoy, también la fibra, los azúcares, el sodio y las saturadas del día.
 */
export function Micronutrientes({ micros, persona, referencia = (m) => referenciaDe(m, persona), mirar = [], secundarios, nota, conCuidado = false }: {
  micros: Micros; persona: ParaQuien; referencia?: ReferenciaDe; mirar?: readonly Micro[]; secundarios?: Secundarios; nota?: string; conCuidado?: boolean;
}) {
  const [todo, setTodo] = useState(false);
  const lo = destacados(micros, persona, 0.1, referencia, mirar).slice(0, 4);
  const primero = (a: Micro, b: Micro) => (mirar.includes(a) ? mirar.indexOf(a) : mirar.length) - (mirar.includes(b) ? mirar.indexOf(b) : mirar.length);
  return (
    <>
      <Etiqueta estilo={estilos.etiqueta}>{t('comida.micros.titulo')}</Etiqueta>
      <View style={estilos.chips}>
        {lo.map((d) => (
          <View key={d.micro} style={estilos.chip}>
            <Text style={estilos.chipNombre}>{t(`comida.micros.nombres.${d.micro}`)}</Text>
            <Text style={estilos.chipParte}>{d.parte === null ? `${cifra(d.cantidad)} ${UNIDAD[d.micro]}` : t('comida.porcentaje', { n: numero(Math.round(d.parte * 100)) })}</Text>
          </View>
        ))}
        {!lo.length && <Text style={estilos.poco}>{t('comida.micros.poco')}</Text>}
        <Pressable onPress={() => setTodo(!todo)} style={({ pressed }) => pressed && estilos.apretado} accessibilityRole="button" accessibilityState={{ expanded: todo }} hitSlop={8}>
          <Text style={estilos.ver}>{t(todo ? 'comida.micros.verMenos' : 'comida.micros.verTodo')}</Text>
        </Pressable>
      </View>
      {nota && <Text style={estilos.nota}>{nota}</Text>}
      {todo && (
        <Aparece>
          {ORDEN.map((grupo) => {
            const filas = (grupo === 'carbohidratos' ? [] : (GRUPOS[grupo] as readonly Micro[])).filter((k) => micros[k] != null).sort(primero);
            const delDia = secundarios ? (DEL_DIA_EN[grupo] ?? []).filter((k) => secundarios[k] != null) : [];
            if (!filas.length && !delDia.length) return null;
            return (
              <View key={grupo}>
                <Text style={estilos.grupo}>{t(`comida.micros.grupos.${grupo}`)}</Text>
                {grupo === 'grasas' && delDia.map((k) => <FilaDelDia key={k} que={k} cantidad={secundarios![k]!} />)}
                {filas.map((k) => (
                  <View key={k} style={estilos.microFila}>
                    <Text style={estilos.microNombre}>{t(`comida.micros.nombres.${k}`)}</Text>
                    <Text style={estilos.microCantidad}>{`${cifra(micros[k]!)} ${UNIDAD[k]}`}</Text>
                    <Text style={estilos.microParte}>{parteDelDiaTexto(k, micros[k]!, referencia)}</Text>
                  </View>
                ))}
                {grupo !== 'grasas' && delDia.map((k) => <FilaDelDia key={k} que={k} cantidad={secundarios![k]!} />)}
              </View>
            );
          })}
          <Text style={estilos.nota}>{t(conCuidado ? 'comida.micros.referenciaConCuidado' : 'comida.micros.referencia')}</Text>
        </Aparece>
      )}
    </>
  );
}

function FilaDelDia({ que, cantidad }: { que: DelDia; cantidad: number }) {
  return (
    <View style={estilos.microFila}>
      <Text style={estilos.microNombre}>{t(`comida.secundarios.${que}`)}</Text>
      <Text style={estilos.microCantidad}>{`${cifra(cantidad)} ${que === 'sodio' ? 'mg' : 'g'}`}</Text>
      <Text style={estilos.microParte} />
    </View>
  );
}

// ------------------------------------------------------------ reportar un error
/**
 * Sobre la ventana: qué está mal y una nota si quiere. Sale sin la cuenta (src/almacen/buzon.ts); lo de
 * la comunidad, con la sesión, porque varios reportes de personas distintas lo ocultan.
 */
export function Reporte({ alimento, codigo, nombre, comunidad = false, alCerrar, abajo }: {
  alimento: number | null; codigo: string | null; nombre: string; comunidad?: boolean; alCerrar: () => void; abajo: number;
}) {
  const [motivo, setMotivo] = useState<Motivo | null>(null);
  const [nota, setNota] = useState('');
  const [enviado, setEnviado] = useState(false);
  const irse = useEffectEvent(() => alCerrar());
  useEffect(() => {
    if (!enviado) return;
    const espera = setTimeout(irse, 1700);
    return () => clearTimeout(espera);
  }, [enviado]);
  // La nota se escribe con el teclado: la ventana del alimento, que tiene adentro esta hoja, sube con él.
  // Se baja con el dedo desde el título, como las otras hojas; con una nota escrita sin enviar, bajarla,
  // tocar afuera o la cruz preguntan antes de descartarla.
  const reducido = useReducedMotion();
  const sinGuardar = !!nota.trim() && !enviado;
  // La hoja de registro también lo sabe: cerrarla desde arriba, con la nota escrita, pregunta.
  useSinGuardar(sinGuardar);
  const intentarCerrar = () => (sinGuardar ? confirmarDescartar(alCerrar) : alCerrar());
  const deslizar = useBajarParaCerrar({ alCerrar, conScroll: false, sinGuardar });
  const enviar = () => {
    if (!motivo) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const texto = nota.trim().slice(0, 500) || null;
    buzon().echar(comunidad && alimento !== null
      ? { tipo: 'reporteComunidad', alimento, motivo, nota: texto }
      : { tipo: 'reporte', alimento, codigo, nombre, motivo, nota: texto, version: VERSION_DE_LA_BASE }).catch(() => {});
    setEnviado(true);
  };
  return (
    <Animated.View entering={ENTRA_VELO} exiting={SALE_VELO} style={estilos.velo}>
      <Animated.View style={[StyleSheet.absoluteFill, estilos.veloColor, deslizar.velo]} pointerEvents="none" />
      <Pressable style={StyleSheet.absoluteFill} onPress={intentarCerrar} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} />
      <View style={estilos.reporteLugar} pointerEvents="box-none">
      <Animated.View
        entering={reducido ? ENTRA_FUNDIDO : ENTRA_HOJA}
        exiting={reducido ? SALE_FUNDIDO : SALE_HOJA}
        style={[estilos.reporte, { paddingBottom: abajo + 10 }, deslizar.estilo]}
        onLayout={deslizar.medir}
        accessibilityViewIsModal
        onAccessibilityEscape={intentarCerrar}
      >
        {enviado ? (
          <Aparece style={estilos.gracias}>
            <Text style={estilos.graciasTexto}>{t('comida.reportar.gracias')}</Text>
          </Aparece>
        ) : (
          <>
            <CabezaQueBaja arrastre={deslizar} style={estilos.reporteCabeza}>
              <View style={{ flex: 1 }}>
                <Text style={estilos.reporteTitulo}>{t('comida.reportar.titulo')}</Text>
                <Text style={estilos.reporteNombre}>{nombre}</Text>
              </View>
              <Pressable onPress={intentarCerrar} style={({ pressed }) => [estilos.redondo, pressed && estilos.apretado]} accessibilityRole="button" accessibilityLabel={t('comida.cerrar')} hitSlop={margenDeToque(36)}>
                <Icono nombre="xmark" tam={14} color="rgba(239, 230, 207, 0.75)" peso="semibold" />
              </Pressable>
            </CabezaQueBaja>
            <View style={estilos.motivos}>
              {MOTIVOS.map((m) => <Pastilla key={m} texto={t(`comida.reportar.motivos.${m}`)} elegida={motivo === m} alTocar={() => setMotivo(m)} />)}
            </View>
            <TextInput
              value={nota}
              onChangeText={setNota}
              placeholder={t('comida.reportar.nota')}
              placeholderTextColor="rgba(239, 230, 207, 0.4)"
              multiline
              maxLength={500}
              selectionColor={colores.oro}
              keyboardAppearance="dark"
              style={estilos.notaCampo}
              accessibilityLabel={t('comida.reportar.nota')}
            />
            <Boton tipo="grande" texto={t('comida.reportar.enviar')} alTocar={enviar} desactivado={!motivo} />
          </>
        )}
      </Animated.View>
      </View>
    </Animated.View>
  );
}

/** El enlace al pie de la ventana. */
export function EnlaceReportar({ alTocar }: { alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} accessibilityRole="button" style={({ pressed }) => [estilos.enlace, pressed && estilos.apretado]} hitSlop={6}>
      <Text style={estilos.enlaceTexto}>{t('comida.reportar.boton')}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  sello: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingVertical: 2, paddingLeft: 6, paddingRight: 7, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)' },
  selloSi: { borderColor: 'rgba(166, 191, 148, 0.45)' },
  selloComunidad: { borderColor: 'rgba(232, 196, 106, 0.42)' },
  selloTexto: { fontFamily: letras.texto, fontSize: 10, color: 'rgba(239, 230, 207, 0.5)' },
  deDonde: { marginTop: 10 },
  deDondeTitulo: { marginBottom: 4, fontFamily: letras.textoMedio, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.85)' },
  deDondeTexto: { marginBottom: 3, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17, color: 'rgba(239, 230, 207, 0.62)' },
  deja: { marginTop: 12, gap: 7 },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barraNombre: { width: 92, fontFamily: letras.texto, fontSize: 11.5, color: 'rgba(239, 230, 207, 0.6)' },
  pista: { flex: 1, height: 5, borderRadius: 3, backgroundColor: 'rgba(239, 230, 207, 0.07)', overflow: 'hidden' },
  tramo: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  barraPorcentaje: { width: 40, textAlign: 'right', fontFamily: letras.numeroMedio, fontSize: 11.5, color: 'rgba(239, 230, 207, 0.78)', fontVariant: ['tabular-nums'] },
  etiqueta: { marginTop: 18, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: 'rgba(239, 230, 207, 0.05)', borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)' },
  chipNombre: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.78)' },
  chipParte: { fontFamily: letras.numeroMedio, fontSize: 12, color: colores.oroClaro, fontVariant: ['tabular-nums'] },
  poco: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.5)' },
  ver: { paddingVertical: 6, paddingHorizontal: 4, fontFamily: letras.texto, fontSize: 12, color: colores.oroClaro },
  grupo: { marginTop: 12, marginBottom: 4, fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 1.7, textTransform: 'uppercase', color: 'rgba(239, 230, 207, 0.45)' },
  microFila: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingVertical: 5, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(239, 230, 207, 0.08)' },
  microNombre: { flex: 1, fontFamily: letras.texto, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.75)' },
  microCantidad: { fontFamily: letras.numeroMedio, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.85)', fontVariant: ['tabular-nums'] },
  microParte: { width: 92, textAlign: 'right', fontFamily: letras.texto, fontSize: 11, color: 'rgba(239, 230, 207, 0.5)' },
  nota: { marginTop: 10, fontFamily: letras.texto, fontSize: 11, lineHeight: 15, color: 'rgba(239, 230, 207, 0.45)' },
  enlace: { alignSelf: 'center', marginTop: 14, paddingVertical: 6, paddingHorizontal: 10 },
  apretado: { opacity: 0.6 },
  enlaceTexto: { fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.45)' },
  velo: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'flex-end' },
  veloColor: { backgroundColor: 'rgba(5, 8, 18, 0.55)' },
  reporteLugar: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, justifyContent: 'flex-end' },
  reporte: {
    gap: 14, paddingTop: 16, paddingHorizontal: 18, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colores.ventana,
    borderTopWidth: 1, borderColor: 'rgba(232, 196, 106, 0.24)',
  },
  reporteCabeza: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  reporteTitulo: { fontFamily: letras.numeroMedio, fontSize: 22, color: colores.pergamino },
  reporteNombre: { marginTop: 4, fontFamily: letras.texto, fontSize: 12, color: 'rgba(239, 230, 207, 0.55)' },
  redondo: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.08)' },
  motivos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // Crece con lo que se escribe hasta un tope, y de ahí se recorre adentro: así el botón de enviar no se va.
  notaCampo: {
    minHeight: 72, maxHeight: 140, paddingVertical: 11, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)', backgroundColor: 'rgba(6, 10, 22, 0.55)',
    color: colores.pergamino, fontFamily: letras.texto, fontSize: 14, textAlignVertical: 'top', outlineWidth: 0,
  },
  gracias: { minHeight: 180, alignItems: 'center', justifyContent: 'center' },
  graciasTexto: { fontFamily: letras.texto, fontSize: 16, color: colores.pergamino },
});
