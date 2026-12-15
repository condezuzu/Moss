// Tu plan, arriba de Progreso (spec/progreso.md, «Más simple, con el plan arriba»; galeria/src/progreso.js):
// a dónde llegar y cuándo, la línea con los hitos y el mantenimiento, cómo vienes con el ritmo y su
// margen, y «Cambiar el plan», que despliega ahí mismo el objetivo, el peso meta, el ritmo y el plazo
// (D35) y las metas de hoy. Las cuentas son las del dominio: planPorEtapas, ritmoConRango y el plazo.

import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View, type AccessibilityActionEvent, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { elAlmacen } from '@/almacen';
import { KG_POR_LIBRA } from '@/dominio/cantidades';
import { loQueToca, opcionesDeLoQueSigue, type Despues, type EtapaDelPlan, type Experiencia, type Llegada } from '@/dominio/cuestionario';
import { diasEntre, sumarDias, type ClaveDia } from '@/dominio/fechas';
import { edadDe, objetivoPermitido, pesoMinimoSano, pisoDe, RITMOS, type Macros, type Objetivo, type Ritmo } from '@/dominio/metas';
import {
  bordeDe, direccionDe, ESTABLE_KG_SEMANA, nivelDeHoy, planPorEtapas, plazoConFecha, plazoConRitmo, ritmoConRango, SEMANAS_DE_MANTENIMIENTO,
  type ComoVienes, type Direccion, type EntradaDelPlazo, type Fechas, type PlanPorEtapas, type Plazo, type TipoDeEtapa,
} from '@/dominio/progreso';
import { lista, plural, t } from '@/textos';
import { colores, letras } from '@/tema';
import { anunciar } from '../anuncio';
import { Icono, MACROS, Punto } from '../comida/comunes';
import { fechaDiaMes, fechaLarga, numero } from '../comida/datos';
import { LoQueSigue, type LoQueSigueDibujado } from '../graficos/Graficos';
import { BotonDePaso } from '../paso';
import type { Persona } from '../persona';
import { Aparece, Carta, Chip, Cifra, ComoSeCalcula, Parrafo, Segmento, type TipoDeChip } from '../tarjetas';
import { Regla } from './Regla';
import { conSignoFijo, fijo, type U } from './unidades';

/** El ritmo o la fecha que se eligen en «Ritmo y plazo» (quedan guardados en el teléfono); sin tocar, el ritmo del perfil. */
export type EleccionDelPlazo = { pct: number | null; porFecha: boolean; fecha: ClaveDia | null };
export const SIN_ELEGIR: EleccionDelPlazo = { pct: null, porFecha: false, fecha: null };

export type Calculo = { plan: PlanPorEtapas; plazo: Plazo | null; entrada: EntradaDelPlazo | null; objetivo: Objetivo };

/** Hasta dónde llega la regla del ritmo, en % del peso por semana: más allá de lo muy agresivo. */
const TOPE: Record<Direccion, number> = { bajar: 1.15, subir: 0.7 };

function plazoDe(e: EntradaDelPlazo, objetivo: Direccion, ritmo: Ritmo, x: EleccionDelPlazo): Plazo | null {
  // Una fecha guardada que ya quedó a menos de una semana no da plazo: vale su ritmo.
  const conFecha = x.porFecha && x.fecha ? plazoConFecha(e, x.fecha) : null;
  return conFecha ?? plazoConRitmo(e, x.pct ?? Math.abs(RITMOS[objetivo][ritmo]));
}

/**
 * El plan de hoy: desde el peso de hoy sin el atraso de la tendencia (spec/estudio/progreso.md, A5),
 * con el ritmo medido y su margen. `despues`: lo que dijo en el cuestionario que sigue al llegar. Sin un peso, ninguno.
 */
export function calcularPlan(p: Persona, hoy: ClaveDia, eleccion: EleccionDelPlazo, entrenaFuerza: boolean | null, despues: Despues | null = null): Calculo | null {
  const rango = ritmoConRango(p.pesos, hoy);
  const nivel = nivelDeHoy(p.tendencia, hoy, p.pesos, rango) ?? p.pesoHoy;
  if (nivel === null) return null;
  // Sin déficit, bajar queda en mantener (objetivoPermitido): el plan es el de lo que se usa.
  const objetivo = objetivoPermitido(p.perfil);
  const meta = p.perfil.pesoMeta;
  const entrada: EntradaDelPlazo | null = objetivo !== 'mantener' && meta && p.gasto !== null && direccionDe(nivel, meta) === objetivo
    ? { hoy, pesoKg: nivel, pesoMeta: meta, sexo: p.perfil.sexo, edad: edadDe(p.perfil, hoy), gasto: p.gasto, entrenaFuerza }
    : null;
  const plazo = entrada && objetivo !== 'mantener' ? plazoDe(entrada, objetivo, p.perfil.ritmo, eleccion) : null;
  const plan = planPorEtapas({ hoy, pesoKg: nivel, objetivo, pesoMeta: meta, plazo, ritmo: rango?.kgPorSemana ?? null, rango, despues, pesoInicial: p.pesoInicial });
  return { plan, plazo, entrada, objetivo };
}

const TIPO_DEL_PLAN: Record<ComoVienes, TipoDeChip | undefined> = {
  alRitmo: 'bien', adelantado: 'bien', llegaste: 'bien', estable: 'bien', atrasado: 'atencion', alReves: 'atencion', seMueve: undefined, todaviaNo: undefined, faltanDatos: undefined,
};

/** La flecha de un enlace que despliega: gira al abrir y al cerrar. */
function Flecha({ abierta, grados = 90, tam = 13, color = colores.oroClaro }: { abierta: boolean; grados?: number; tam?: number; color?: string }) {
  const estilo = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(abierta ? `${grados}deg` : '0deg', { duration: 250 }) }] }), [abierta, grados]);
  return (
    <Animated.View style={estilo}>
      <Icono nombre={grados === 180 ? 'chevron.down' : 'chevron.right'} tam={tam} color={color} peso="semibold" />
    </Animated.View>
  );
}

/** Un enlace en oro que despliega lo de abajo: «Cambiar el plan», «Elegir la fecha». */
export function Enlace({ texto, abierto, alTocar }: { texto: string; abierto?: boolean; alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} style={({ pressed }) => [s.enlace, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={abierto === undefined ? undefined : { expanded: abierto }} hitSlop={8}>
      <Text style={s.enlaceTexto}>{texto}</Text>
      <Flecha abierta={!!abierto} tam={12} />
    </Pressable>
  );
}

export { Flecha };

// ------------------------------------------------------------------ el plan
type PropsDelPlan = {
  p: Persona; calculo: Calculo; hoy: ClaveDia; desde: ClaveDia; u: U;
  abierto: string | null; alternar: (cual: string) => void;
  cambiarPlan: boolean; alCambiarPlan: () => void; children: ReactNode;
};

export function ElPlan({ p, calculo, hoy, desde, u, abierto, alternar, cambiarPlan, alCambiarPlan, children }: PropsDelPlan) {
  const pl = calculo.plan;
  const sinDeficit = !!p.perfil.sinDeficit;
  const primera = pl.etapas[0];
  // El margen del ritmo, del que menos cambia al que más: «entre −0,32 y −0,46».
  const margen = pl.rango
    ? (() => {
      const [a, b] = Math.abs(pl.rango.desde) <= Math.abs(pl.rango.hasta) ? [pl.rango.desde, pl.rango.hasta] : [pl.rango.hasta, pl.rango.desde];
      return { desde: conSignoFijo(u.enUnidad(a), 2), hasta: conSignoFijo(u.enUnidad(b), 2) };
    })()
    : {};
  const clave = pl.comoVienes === 'atrasado' && !pl.fechasATuRitmo ? 'atrasadoSinFecha' : pl.comoVienes === 'seMueve' && sinDeficit ? 'seMueveSinAjustar' : pl.comoVienes;
  const como = t(`progreso.plan.comoVienes.${clave}`, {
    ritmo: pl.ritmo === null ? '' : conSignoFijo(u.enUnidad(pl.ritmo), 2), plan: conSignoFijo(u.enUnidad(pl.ritmoPlan), 2), cuando: pl.fechasATuRitmo ? cuandoDe(pl.fechasATuRitmo, hoy) : '', ...margen,
    cuanto: u.unidad === 'kg' ? `${numero(ESTABLE_KG_SEMANA * 1000)} g` : `${fijo(u.enUnidad(ESTABLE_KG_SEMANA), 1)} ${u.unidad}`,
  });
  // Al llegar, el mantenimiento; y lo que sigue, si lo dijo en el cuestionario (sin decirlo, lo elige al llegar).
  const siguiente = loQueSigueDe(pl);
  const luego = siguiente === 'despues' ? 'eliges' : siguiente;
  return (
    <Carta titulo={t('progreso.plan.titulo')} derecha={<Chip texto={t(`progreso.plan.estados.${pl.comoVienes}`)} tipo={TIPO_DEL_PLAN[pl.comoVienes]} />}>
      <Text style={s.titulo}>{u.texto(t(`progreso.plan.etapas.${primera.tipo as Objetivo}`, { kg: u.meta(primera.pesoHasta) }))}</Text>
      {primera.hasta && <Text style={s.para}>{t('progreso.plan.para', { fecha: fechaLarga(primera.hasta, hoy) })}</Text>}
      {pl.hitos.length > 0 && <Pista desde={desde} hoy={hoy} pesoInicial={p.pesoInicial ?? p.pesoHoy ?? primera.pesoDesde} pesoHoy={p.pesoHoy ?? primera.pesoDesde} plan={pl} u={u} />}
      <Aparece key={clave} style={s.como}>
        <Parrafo>{u.texto(como)}</Parrafo>
      </Aparece>
      {pl.rango && (
        <ComoSeCalcula abierto={abierto === 'ritmo'} alTocar={() => alternar('ritmo')}>
          <Parrafo>{t('progreso.plan.comoSeCalcula')}</Parrafo>
        </ComoSeCalcula>
      )}
      {pl.etapas[1] && (
        <Text style={s.despues}>
          {`${t(`progreso.plan.despues.${primera.tipo as Direccion}`, { n: SEMANAS_DE_MANTENIMIENTO })} ${u.texto(t(`progreso.plan.luego.${luego}`, { kg: u.meta(primera.pesoHasta) }))}`}
        </Text>
      )}
      {!sinDeficit && <Text style={s.ajusta}>{t('progreso.plan.ajusta')}</Text>}
      <View style={s.cambiar}>
        <Pressable onPress={alCambiarPlan} style={({ pressed }) => [s.enlace, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={{ expanded: cambiarPlan }} hitSlop={8}>
          <Text style={s.enlaceTexto}>{t('progreso.plan.cambiar')}</Text>
          <Flecha abierta={cambiarPlan} tam={12} />
        </Pressable>
      </View>
      {cambiarPlan && <Aparece style={s.estrategia}>{children}</Aparece>}
    </Carta>
  );
}

/**
 * Cuándo llegarías a tu ritmo: «en enero» si las dos puntas caen en el mismo mes; si no, «entre el 20 dic y el 25 ene».
 * Con el año si no es el de hoy.
 */
function cuandoDe(f: Fechas, hoy: ClaveDia): string {
  if (f.temprana.slice(0, 7) === f.tardia.slice(0, 7)) {
    const mes = lista('fecha.meses')[Number(f.temprana.slice(5, 7)) - 1];
    const anio = f.temprana.slice(0, 4);
    return anio === hoy.slice(0, 4) ? t('progreso.plan.cuando.mes', { mes }) : t('progreso.plan.cuando.mesConAnio', { mes, anio });
  }
  return t('progreso.plan.cuando.rango', { desde: fechaDiaMes(f.temprana, hoy), hasta: fechaDiaMes(f.tardia, hoy) });
}

// ------------------------------------------------------------------ la línea del plan
const DE_LA_ETAPA: Record<TipoDeEtapa, LoQueSigueDibujado> = { mantener: 'mantener', bajar: 'grasa', recomponer: 'recomponer', subir: 'musculo' };
/** Lo que sigue después del mantenimiento, por la etapa del plan; sin etapa, lo elige al llegar. */
const loQueSigueDe = (pl: PlanPorEtapas): LoQueSigueDibujado => (pl.etapas[2] ? DE_LA_ETAPA[pl.etapas[2].tipo] : 'despues');
/** Hasta dónde llega la línea, en %: lo último es para lo que sigue (como en la galería). */
const ANCHO_DE_LA_LINEA = 70;
const LLENA = Easing.bezier(0.2, 0.7, 0.2, 1);
/** Los trazos del mantenimiento: sobran, el tramo los recorta. */
const TRAZOS = Array.from({ length: 40 }, (_, i) => i);
/**
 * Lo que ocupa cada letra de una etiqueta de la línea, un poco de más (la fecha en Jost a 10, unos 4,6 px; el peso en
 * Outfit a 12,5, unos 6,2), y lo que queda entre dos etiquetas. Crecen con el texto grande, hasta 1,2 veces.
 */
const POR_LETRA = { fecha: 5, kg: 6.5 };
const ENTRE_ETIQUETAS = 6;
type Tramo = [number, number];
const libre = ([a, b]: Tramo, [c, d]: Tramo) => b + ENTRE_ETIQUETAS <= c || a >= d + ENTRE_ETIQUETAS;
/**
 * De dónde a dónde va una etiqueta, en px: pegada al principio sale de su punto hacia la derecha y, si no, va centrada.
 * Con porcentajes fijos, la del inicio se pisaba con la de hoy en un teléfono chico.
 */
function tramoDe(centro: number, fecha: string, kg: string, escala: number, alBorde: boolean): Tramo {
  const w = Math.max(fecha.length * POR_LETRA.fecha, kg.length * POR_LETRA.kg) * escala;
  return alBorde ? [centro, centro + w] : [centro - w / 2, centro + w / 2];
}
const escalaDeLasEtiquetas = (fontScale: number) => Math.min(fontScale, 1.2);

/**
 * Desde que empezaste (lo hecho, en oro) hasta hoy, los hitos y la meta, y el mantenimiento después,
 * más tenue. Cada punto con su fecha y su peso; los que no entran sin pisarse, sin etiqueta. Al final, lo
 * que sigue: su dibujo y su nombre, sin fecha.
 */
function Pista({ desde, hoy, pesoInicial, pesoHoy, plan, u }: { desde: ClaveDia; hoy: ClaveDia; pesoInicial: number; pesoHoy: number; plan: PlanPorEtapas; u: U }) {
  const reducido = useReducedMotion();
  const escala = escalaDeLasEtiquetas(useWindowDimensions().fontScale);
  const [anchoEnPx, setAnchoEnPx] = useState(0);
  const meta = plan.hitos[plan.hitos.length - 1];
  const fin = plan.etapas[1]?.hasta ?? meta.fecha;
  const total = Math.max(1, diasEntre(desde, fin));
  const ancho = ANCHO_DE_LA_LINEA;
  const pos = (f: ClaveDia) => Math.min(ancho, Math.max(0, (diasEntre(desde, f) / total) * ancho));
  const puntos: { f: ClaveDia; kg: string; clase: 'inicio' | 'hoy' | 'hito' | 'meta' }[] = [
    { f: desde, kg: u.peso(pesoInicial, 1), clase: 'inicio' },
    { f: hoy, kg: u.peso(pesoHoy, 1), clase: 'hoy' },
    ...plan.hitos.map((h) => ({ f: h.fecha, kg: u.hito(h.kg), clase: h.meta ? ('meta' as const) : ('hito' as const) })),
  ];
  const tramo = (x: (typeof puntos)[number], fecha: string) => tramoDe((pos(x.f) / 100) * anchoEnPx, fecha, x.kg, escala, x.clase === 'inicio');
  // La de la meta, con el año si es de otro: lo más que puede ocupar.
  const fijas = [tramo(puntos[1], t('progreso.hoy')), tramo(puntos[puntos.length - 1], fechaDiaMes(meta.fecha, hoy))];
  let anterior: Tramo | null = null;
  // El año va solo donde cambia, contra la etiqueta de antes (o contra hoy): «15 nov · Hoy · 8 feb 2027 · 3 jun».
  let delAnio = hoy;
  const etiquetas = puntos.map((x) => {
    const fecha = x.clase === 'hoy' ? t('progreso.hoy') : fechaDiaMes(x.f, delAnio);
    const r = tramo(x, fecha);
    // Hoy y la meta siempre llevan su etiqueta; los demás, si no pisan la anterior, la de hoy ni la de la meta.
    if (x.clase !== 'hoy' && x.clase !== 'meta' && !((!anterior || libre(r, anterior)) && fijas.every((f) => libre(r, f)))) return null;
    anterior = r;
    delAnio = x.f;
    return fecha;
  });
  const hasta = pos(hoy) / ancho;
  const hecho = useSharedValue(reducido ? hasta : 0);
  useEffect(() => {
    hecho.set(reducido ? hasta : withTiming(hasta, { duration: 1200, easing: LLENA, reduceMotion: ReduceMotion.Never }));
  }, [hasta, reducido, hecho]);
  const lleno = useAnimatedStyle(() => ({ width: `${hecho.get() * 100}%` }));
  const mant = pos(meta.fecha);
  // El mantenimiento, en la línea (que termina donde empieza lo que sigue).
  const mantEnLinea = (mant / ancho) * 100;
  return (
    <View style={s.pista} onLayout={(e) => setAnchoEnPx(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.linea, { right: `${100 - ancho}%` }]}>
        <Animated.View style={[s.hecho, DEGRADE_DEL_HECHO, lleno]} />
        <View style={[s.mant, { left: `${mantEnLinea}%`, width: `${100 - mantEnLinea}%` }]}>
          {TRAZOS.map((i) => <View key={i} style={s.trazo} />)}
        </View>
      </View>
      {puntos.map((x, i) => (
        <Animated.View key={`${x.clase}-${x.f}`} entering={FadeIn.duration(400).delay(80 * i).reduceMotion(ReduceMotion.Never)} style={[s.punto, x.clase === 'inicio' && s.puntoAlBorde, { left: `${pos(x.f)}%` }]}>
          <View style={[s.puntoDentro, x.clase === 'inicio' && s.puntoInicio]}>
            <View style={[s.bolita, x.clase === 'inicio' && s.bolitaInicio, x.clase === 'hoy' && s.bolitaHoy, x.clase === 'meta' && s.bolitaMeta]} />
            {etiquetas[i] !== null && (
              <>
                <Text style={[s.puntoFecha, x.clase === 'hoy' && s.puntoHoy]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{etiquetas[i]}</Text>
                <Text style={[s.puntoKg, x.clase === 'hoy' && s.puntoHoy, x.clase === 'meta' && s.puntoMeta]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{x.kg}</Text>
              </>
            )}
          </View>
        </Animated.View>
      ))}
      <View style={[s.mantEtq, { left: `${(mant + ancho) / 2}%` }]}>
        <Text style={s.mantTexto} maxFontSizeMultiplier={1.2}>{t('progreso.plan.mantener')}</Text>
      </View>
      <Siguiente key={loQueSigueDe(plan)} que={loQueSigueDe(plan)} desde={ancho} />
    </View>
  );
}

/** El dibujo va en una caja de 90 × 24 y se traza después de la línea; su nombre aparece al final. */
const CAJA_DE_LO_QUE_SIGUE = { ancho: 90, alto: 24 };
const SE_TRAZA = Easing.bezier(0.4, 0, 0.2, 1);

function Siguiente({ que, desde }: { que: LoQueSigueDibujado; desde: number }) {
  const reducido = useReducedMotion();
  const [lugar, setLugar] = useState(0);
  const escala = Math.min(1, lugar / CAJA_DE_LO_QUE_SIGUE.ancho);
  const ancho = CAJA_DE_LO_QUE_SIGUE.ancho * escala;
  const trazo = useSharedValue(reducido ? 1 : 0);
  useEffect(() => {
    if (lugar) trazo.set(reducido ? 1 : withDelay(1000, withTiming(1, { duration: 900, easing: SE_TRAZA, reduceMotion: ReduceMotion.Never })));
  }, [lugar, reducido, trazo]);
  const recorte = useAnimatedStyle(() => ({ width: trazo.get() * ancho }));
  return (
    <View style={[s.luego, { left: `${desde}%` }]} onLayout={(e) => setLugar(e.nativeEvent.layout.width)}>
      {lugar > 0 && (
        <>
          <Animated.View style={[s.luegoRecorte, recorte]}>
            <View style={{ width: ancho, height: CAJA_DE_LO_QUE_SIGUE.alto }}>
              <LoQueSigue que={que} ancho={ancho} alto={CAJA_DE_LO_QUE_SIGUE.alto} />
              {que === 'despues' && <Text style={[s.luegoSigno, { left: 69.5 * escala - 6 }]} maxFontSizeMultiplier={1.2}>?</Text>}
            </View>
          </Animated.View>
          <Animated.View entering={reducido ? undefined : FadeIn.delay(1400).duration(400)} style={s.luegoNombre}>
            <Text style={s.luegoTexto} maxFontSizeMultiplier={1.2}>{t(`progreso.plan.siguiente.${que}`)}</Text>
          </Animated.View>
        </>
      )}
    </View>
  );
}

// ------------------------------------------------------------------ al llegar
// Lo decidiste el 18/11/2026: al llegar al peso meta, Moss aplica solo lo que sigue (cuestionario.ts, etapaDelPlan).
// En lugar del plan, lo que pasa ahora: que llegaste, qué hace Moss y cómo cambiarlo. Con «Lo decido después», al
// terminar el mantenimiento pregunta, con las mismas opciones del cuestionario.

type PropsDeLaLlegada = {
  p: Persona; llegada: Llegada; etapa: Exclude<EtapaDelPlan, { cual: 'haciaLaMeta' }>; hoy: ClaveDia; u: U;
  aMano: boolean; pesas: boolean; experiencia: Experiencia | null; alElegir: (x: Exclude<Despues, 'despues'>) => void;
  cambiarPlan: boolean; alCambiarPlan: () => void; children: ReactNode;
};

export function LaLlegada({ p, llegada, etapa, hoy, u, aMano, pesas, experiencia, alElegir, cambiarPlan, alCambiarPlan, children }: PropsDeLaLlegada) {
  const kg = u.meta(llegada.pesoMeta);
  const subiendo = llegada.objetivo === 'subir';
  let chip: string;
  let titulo: string;
  let sub: string;
  if (etapa.cual === 'mantenimiento') {
    chip = t('progreso.llegada.estados.mantenimiento');
    titulo = u.texto(t('progreso.llegada.titulo', { kg }));
    sub = t('progreso.llegada.el', { fecha: fechaLarga(llegada.fecha, hoy) });
  } else {
    chip = etapa.cual === 'pregunta' ? t('progreso.llegada.estados.pregunta') : t(`progreso.plan.siguiente.${etapa.que}`);
    titulo = etapa.cual === 'pregunta' ? t('progreso.llegada.titulos.pregunta')
      : etapa.que === 'mantener' ? u.texto(t('progreso.llegada.titulos.mantener', { kg: etapa.piso ? u.corto(p.pesoHoy ?? llegada.pesoMeta) : kg }))
      : lista(`entrada.cuestionario.despues.opciones.${etapa.que}`)[0];
    sub = u.texto(t('progreso.llegada.llegaste', { kg, fecha: fechaLarga(llegada.fecha, hoy) }));
  }
  return (
    <Carta titulo={t('progreso.plan.titulo')} derecha={<Chip texto={chip} tipo={etapa.cual === 'pregunta' ? 'atencion' : 'bien'} />}>
      {/* Otra etapa es otra tarjeta: entra con un fundido. */}
      <Aparece key={etapa.cual === 'sigue' ? etapa.que : etapa.cual} style={s.llegada}>
        <Text style={s.titulo}>{titulo}</Text>
        <Text style={s.para}>{sub}</Text>
        {etapa.cual === 'mantenimiento' && (
          <>
            <PistaDeLaLlegada llegada={llegada} hasta={etapa.hasta} hoy={hoy} pesoHoy={p.pesoHoy ?? llegada.pesoMeta} luego={etapa.luego} u={u} />
            <Parrafo>{`${t('progreso.llegada.mantenimiento', { hasta: fechaLarga(etapa.hasta, hoy) })}${llegada.objetivo === 'bajar' ? ` ${t('progreso.llegada.agua')}` : ''}`}</Parrafo>
            <Text style={s.despues}>{u.texto(t(`progreso.plan.luego.${etapa.luego === 'despues' ? 'eliges' : etapa.luego}`, { kg }))}</Text>
          </>
        )}
        {etapa.cual === 'sigue' && <Parrafo>{queHaceMoss(etapa, p.perfil.ritmo, pesas)}</Parrafo>}
        {etapa.cual === 'pregunta' && <LaPregunta p={p} llegada={llegada} subiendo={subiendo} pesas={pesas} experiencia={experiencia} alElegir={alElegir} />}
        {aMano && <Text style={s.ajusta}>{t('progreso.llegada.aMano')}</Text>}
      </Aparece>
      <View style={s.cambiar}>
        <Pressable onPress={alCambiarPlan} style={({ pressed }) => [s.enlace, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={{ expanded: cambiarPlan }} hitSlop={8}>
          <Text style={s.enlaceTexto}>{t('progreso.plan.cambiar')}</Text>
          <Flecha abierta={cambiarPlan} tam={12} />
        </Pressable>
      </View>
      {cambiarPlan && <Aparece style={s.estrategia}>{children}</Aparece>}
    </Carta>
  );
}

/** El ritmo de lo que sigue, en % del peso por semana: el del perfil, que es el que sigue el control. */
const pctDe = (que: 'grasa' | 'musculo', ritmo: Ritmo) => numero(Math.abs(RITMOS[que === 'grasa' ? 'bajar' : 'subir'][ritmo]), 2);

/** Lo que hace Moss en lo que sigue: la línea aprobada de cada opción del cuestionario; sin pesas, lo que les falta. */
function queHaceMoss(etapa: { que: Exclude<Despues, 'despues'>; piso: boolean }, ritmo: Ritmo, pesas: boolean): string {
  if (etapa.piso) return t('progreso.llegada.piso');
  const { que } = etapa;
  if (que !== 'mantener' && !pesas) return t(`entrada.cuestionario.despues.sinPesas.${que}`);
  return t(`entrada.cuestionario.despues.que.${que}`, { pct: que === 'grasa' || que === 'musculo' ? pctDe(que, ritmo) : '' });
}

/** La línea del control mientras dura lo que sigue: qué busca ahora. */
export function controlDeLaEtapa(etapa: EtapaDelPlan, p: Persona): string | null {
  if (etapa.cual === 'haciaLaMeta') return null;
  const clave = etapa.cual === 'sigue' ? (etapa.piso ? 'mantener' : etapa.que) : etapa.cual;
  return t(`progreso.llegada.control.${clave}`, { pct: clave === 'grasa' || clave === 'musculo' ? pctDe(clave, p.perfil.ritmo) : '' });
}

/** «¿Cómo sigues?»: las opciones que se pueden, una elegida con lo que hace Moss, y «Empezar». */
function LaPregunta({ p, llegada, subiendo, pesas, experiencia, alElegir }: { p: Persona; llegada: Llegada; subiendo: boolean; pesas: boolean; experiencia: Experiencia | null; alElegir: PropsDeLaLlegada['alElegir'] }) {
  const [elegida, setElegida] = useState<Exclude<Despues, 'despues'> | null>(null);
  // Lo que haría Moss con la elegida: con el ritmo que pondría al empezar, todavía no el del perfil.
  const ritmo = elegida ? loQueToca({ cual: 'sigue', que: elegida, piso: false }, { experiencia, pesas })?.ritmo ?? p.perfil.ritmo : p.perfil.ritmo;
  const opciones = opcionesDeLoQueSigue({ objetivo: llegada.objetivo, pesoMeta: llegada.pesoMeta, alturaCm: p.perfil.alturaCm, sinDeficit: p.perfil.sinDeficit })
    .filter((x): x is Exclude<Despues, 'despues'> => x !== 'despues');
  return (
    <>
      <Parrafo>{t('progreso.llegada.pregunta')}</Parrafo>
      <View style={s.opciones} accessibilityRole="radiogroup">
        {opciones.map((x, i) => {
          const [nombre, detalle] = lista(`entrada.cuestionario.despues.opciones.${x}`);
          const texto = subiendo && x === 'grasa' ? t('entrada.cuestionario.despues.opciones.grasaSubir') : subiendo && x === 'musculo' ? t('entrada.cuestionario.despues.opciones.musculoSubir') : detalle;
          const si = x === elegida;
          return (
            <Pressable
              key={x}
              onPress={() => {
                if (!si) Haptics.selectionAsync().catch(() => {});
                setElegida(x);
              }}
              style={({ pressed }) => [s.opcion, i > 0 && s.opcionSeparada, pressed && !si && { opacity: 0.7 }]}
              accessibilityRole="radio"
              accessibilityState={{ selected: si }}
            >
              <View style={[s.radio, si && s.radioElegido]}>{si && <View style={s.radioPunto} />}</View>
              <View style={s.opcionTextos}>
                <Text style={s.opcionNombre}>{nombre}</Text>
                <Text style={s.opcionTexto}>{texto}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {elegida && (
        <Aparece key={elegida}>
          <Text style={s.nota}>{queHaceMoss({ que: elegida, piso: false }, ritmo, pesas)}</Text>
          <Pressable onPress={() => alElegir(elegida)} style={({ pressed }) => [s.empezar, pressed && { opacity: 0.75 }]} accessibilityRole="button">
            <Text style={s.empezarTexto}>{t('progreso.llegada.empezar')}</Text>
          </Pressable>
        </Aparece>
      )}
    </>
  );
}

/**
 * El mantenimiento en una línea: desde que llegaste (la meta, en oro) hasta que termina, con hoy encima, y al final
 * lo que sigue, con su dibujo, como en el plan.
 */
function PistaDeLaLlegada({ llegada, hasta, hoy, pesoHoy, luego, u }: { llegada: Llegada; hasta: ClaveDia; hoy: ClaveDia; pesoHoy: number; luego: Despues; u: U }) {
  const reducido = useReducedMotion();
  const ancho = ANCHO_DE_LA_LINEA;
  const total = Math.max(1, diasEntre(llegada.fecha, hasta));
  const enHoy = Math.min(ancho, Math.max(0, (diasEntre(llegada.fecha, hoy) / total) * ancho));
  const hecho = useSharedValue(reducido ? enHoy / ancho : 0);
  useEffect(() => {
    hecho.set(reducido ? enHoy / ancho : withTiming(enHoy / ancho, { duration: 1200, easing: LLENA, reduceMotion: ReduceMotion.Never }));
  }, [enHoy, ancho, reducido, hecho]);
  const lleno = useAnimatedStyle(() => ({ width: `${hecho.get() * 100}%` }));
  const escala = escalaDeLasEtiquetas(useWindowDimensions().fontScale);
  const [anchoEnPx, setAnchoEnPx] = useState(0);
  const puntos = [
    { clave: 'meta', left: 0, fecha: fechaDiaMes(llegada.fecha, hoy), kg: u.hito(llegada.pesoMeta) },
    { clave: 'hoy', left: enHoy, fecha: t('progreso.hoy'), kg: u.peso(pesoHoy, 1) },
  ];
  // Pegado al principio, hoy también se alinea al borde, como la llegada.
  const alBorde = (x: (typeof puntos)[number]) => x.clave === 'meta' || x.left < 8;
  const [laMeta, elDeHoy] = puntos.map((x) => tramoDe((x.left / 100) * anchoEnPx, x.fecha, x.kg, escala, alBorde(x)));
  // Si no entran los dos, queda el de hoy.
  const conLaMeta = libre(laMeta, elDeHoy);
  return (
    <View style={s.pista} onLayout={(e) => setAnchoEnPx(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[s.linea, { right: `${100 - ancho}%` }]}>
        <View style={[s.mant, { left: 0, width: '100%' }]}>
          {TRAZOS.map((i) => <View key={i} style={s.trazo} />)}
        </View>
        <Animated.View style={[s.hecho, s.hechoMant, lleno]} />
      </View>
      {puntos.map((x, i) => (
        <Animated.View key={x.clave} entering={FadeIn.duration(400).delay(80 * i).reduceMotion(ReduceMotion.Never)} style={[s.punto, alBorde(x) && s.puntoAlBorde, { left: `${x.left}%` }]}>
          <View style={[s.puntoDentro, alBorde(x) && s.puntoInicio]}>
            <View style={[s.bolita, x.clave === 'meta' ? s.bolitaMeta : s.bolitaHoy]} />
            {(x.clave === 'hoy' || conLaMeta) && (
              <>
                <Text style={[s.puntoFecha, x.clave === 'hoy' && s.puntoHoy]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{x.fecha}</Text>
                <Text style={[s.puntoKg, x.clave === 'hoy' ? s.puntoHoy : s.puntoMeta]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{x.kg}</Text>
              </>
            )}
          </View>
        </Animated.View>
      ))}
      <View style={[s.mantEtq, { left: `${ancho / 2}%` }]}>
        <Text style={s.mantTexto} maxFontSizeMultiplier={1.2}>{t('progreso.plan.mantener')}</Text>
      </View>
      <Siguiente key={luego} que={luego} desde={ancho} />
    </View>
  );
}

// ------------------------------------------------------------------ la estrategia, dentro del plan
function Fila({ titulo, valor, abierta, alTocar }: { titulo: string; valor: string; abierta?: boolean; alTocar: () => void }) {
  return (
    <Pressable onPress={alTocar} style={({ pressed }) => [s.fila, pressed && { opacity: 0.7 }]} accessibilityRole="button" accessibilityState={abierta === undefined ? undefined : { expanded: abierta }}>
      <Text style={s.filaTitulo}>{titulo}</Text>
      <Text style={s.filaValor} numberOfLines={1}>{valor}</Text>
      <Flecha abierta={!!abierta} color="rgba(239, 230, 207, 0.4)" />
    </Pressable>
  );
}

const Eleccion = ({ children }: { children: ReactNode }) => <Aparece style={s.eleccion}>{children}</Aparece>;

type PropsDeLaEstrategia = {
  p: Persona; calculo: Calculo; hoy: ClaveDia; u: U; numeros: boolean;
  abierto: string | null; alternar: (cual: string) => void;
  eleccion: EleccionDelPlazo; alElegir: (x: EleccionDelPlazo) => void; alVerMetas: () => void;
};

export function LaEstrategia({ p, calculo, hoy, u, numeros, abierto, alternar, eleccion, alElegir, alVerMetas }: PropsDeLaEstrategia) {
  const perfil = p.perfil;
  const ponerEstrategia = elAlmacen().ponerEstrategia;
  const [enElMinimo, setEnElMinimo] = useState(false);
  // Mientras se arrastra la regla, el ritmo nuevo cambia solo esto; al soltar, todo el plan.
  const [vivo, setVivo] = useState<Plazo | null>(null);
  const minimo = pesoMinimoSano(perfil.alturaCm);
  const { objetivo, entrada } = calculo;
  const plazo = vivo ?? calculo.plazo;
  const metaKg = perfil.pesoMeta;
  const m = p.meta;
  return (
    <View>
      <Fila titulo={t('progreso.objetivo')} valor={t(`progreso.objetivos.${objetivo}`)} abierta={abierto === 'objetivo'} alTocar={() => alternar('objetivo')} />
      {abierto === 'objetivo' && (
        <Eleccion>
          <Segmento<Objetivo>
            opciones={(['bajar', 'mantener', 'subir'] as const).map((o) => [o, t(`progreso.objetivos.${o}`)] as const)}
            elegida={objetivo}
            alElegir={(o) => {
              // El mismo otra vez no cambia nada: soltaría la fecha y el ritmo elegidos. Sin déficit, bajar de peso no se
              // elige acá (src/dominio/metas.ts, objetivoPermitido).
              if (o === objetivo || (o === 'bajar' && perfil.sinDeficit)) return;
              ponerEstrategia({ objetivo: o });
              alElegir(SIN_ELEGIR);
            }}
          />
          {perfil.sinDeficit && <Parrafo chico>{t('entrada.cuidado.bajarNo')}</Parrafo>}
          <Parrafo chico>{t('progreso.objetivoNota')}</Parrafo>
        </Eleccion>
      )}
      {objetivo !== 'mantener' && (
        <Aparece>
          <Fila titulo={t('progreso.pesoMeta')} valor={metaKg ? `${u.meta(metaKg)} ${u.unidad}` : t('progreso.sinPesoMeta')} abierta={abierto === 'pesoMeta'} alTocar={() => alternar('pesoMeta')} />
          {abierto === 'pesoMeta' && (
            <Eleccion>
              <PasosDelPesoMeta
                // Sin meta, desde el peso de hoy; con bajo peso, desde el primero que se puede.
                kg={metaKg ?? Math.max(Math.round(p.pesoHoy ?? 70), primeroPermitido(minimo, u.unidad === 'lb'))}
                u={u}
                minimo={minimo}
                alCambiar={(pesoMeta) => {
                  setEnElMinimo(false);
                  ponerEstrategia({ pesoMeta });
                }}
                alMinimo={() => {
                  setEnElMinimo(true);
                  anunciar(t('progreso.limites.imc', { n: u.peso(minimo, 1), unidad: u.unidad }));
                }}
              />
              <Parrafo chico>{t('progreso.pesoMetaNota')}</Parrafo>
              {enElMinimo && (
                <Aparece>
                  <Text style={s.limite}>{t('progreso.limites.imc', { n: u.peso(minimo, 1), unidad: u.unidad })}</Text>
                </Aparece>
              )}
            </Eleccion>
          )}
          <Fila titulo={t('progreso.plazo.fila')} valor={plazo ? `${fijo(plazo.pct, 2)} % · ${fechaDiaMes(plazo.fecha, hoy)}` : '—'} abierta={abierto === 'plazo'} alTocar={() => alternar('plazo')} />
          {abierto === 'plazo' && (
            <Eleccion>
              {entrada && plazo ? (
                <ElPlazo
                  entrada={entrada} plazo={plazo} hoy={hoy} ritmo={perfil.ritmo} sexo={perfil.sexo} u={u} numeros={numeros} eleccion={eleccion}
                  alMover={(pct) => setVivo(pct === null ? null : plazoConRitmo(entrada, pct))}
                  alElegir={(x) => {
                    setVivo(null);
                    alElegir(x);
                  }}
                />
              ) : (
                <Parrafo chico>{t('progreso.plazo.sinCamino')}</Parrafo>
              )}
            </Eleccion>
          )}
        </Aparece>
      )}
      {m && (
        <>
          <Fila titulo={t('progreso.metasActuales')} valor={numeros ? `${numero(m.kcal)} kcal` : ''} alTocar={alVerMetas} />
          {numeros && <MacrosEnLinea meta={m} />}
        </>
      )}
    </View>
  );
}

export const MacrosEnLinea = ({ meta }: { meta: Macros }) => (
  <View style={s.macros}>
    {MACROS.map((m) => (
      <View key={m} style={s.macro}>
        <Punto macro={m} tam={7} />
        <Text style={s.macroTexto}>{`${numero(meta[m])} g ${t(`comida.${m}`).toLowerCase()}`}</Text>
      </View>
    ))}
  </View>
);

// ------------------------------------------------------------------ el ritmo y el plazo (D35)
const COLOR_DE_VIABILIDAD = {
  viable: { color: colores.salvia, backgroundColor: 'rgba(166, 191, 148, 0.12)' },
  exigente: { color: colores.oroClaro, backgroundColor: 'rgba(232, 196, 106, 0.12)' },
  muyAgresivo: { color: '#eaa196', backgroundColor: 'rgba(231, 140, 128, 0.13)' },
} as const;

type PropsDelPlazo = {
  entrada: EntradaDelPlazo; plazo: Plazo; hoy: ClaveDia; ritmo: Ritmo; sexo: Persona['perfil']['sexo']; u: U; numeros: boolean;
  eleccion: EleccionDelPlazo; alMover: (pct: number | null) => void; alElegir: (x: EleccionDelPlazo) => void;
};

/**
 * Como en MacroFactor: el ritmo da la fecha, o la fecha da el ritmo (plazoConRitmo y plazoConFecha),
 * con qué tan exigente es, lo que pide por día y lo que conviene saber.
 */
function ElPlazo({ entrada, plazo, hoy, ritmo, sexo, u, numeros, eleccion, alMover, alElegir }: PropsDelPlazo) {
  const ponerEstrategia = elAlmacen().ponerEstrategia;
  const dir = plazo.direccion;
  const tope = TOPE[dir];
  const pos = (pct: number) => Math.min(100, (pct / tope) * 100);
  const mover = (dias: number) => {
    const fecha = sumarDias(eleccion.fecha ?? plazo.fecha, dias);
    // A menos de una semana no hay plazo (plazoConFecha).
    if (diasEntre(hoy, fecha) >= 7) alElegir({ ...eleccion, porFecha: true, fecha });
    return diasEntre(hoy, fecha) >= 7;
  };
  return (
    <View style={s.plazo}>
      <View style={s.plazoRes}>
        <View style={s.plazoCifra}>
          <Cifra valor={fechaDiaMes(plazo.fecha, hoy)} texto={plural('progreso.plazo.enCuantasSemanas', Math.round(plazo.semanas))} />
        </View>
        <Text style={[s.viab, COLOR_DE_VIABILIDAD[plazo.viabilidad]]}>{t(`progreso.plazo.viabilidad.${plazo.viabilidad}`)}</Text>
      </View>
      <Regla
        valor={Math.min(tope, plazo.pct)}
        min={0.05}
        max={tope}
        viable={pos(bordeDe(dir, 'viable', entrada.pesoKg))}
        exigente={pos(bordeDe(dir, 'exigente', entrada.pesoKg))}
        etiqueta={t('progreso.plazo.ritmo')}
        textoDe={(pct) => t('comida.porcentaje', { n: fijo(pct, 2) })}
        alMover={(pct) => alMover(pct)}
        alSoltar={(pct) => {
          alMover(null);
          alElegir({ pct, porFecha: false, fecha: null });
        }}
        marcas={(['suave', 'recomendado', 'rapido'] as const).map((r) => {
          const pct = Math.abs(RITMOS[dir][r]);
          return {
            clave: r, texto: t(`progreso.ritmos.${r}`), pos: pos(pct), elegida: Math.abs(pct - plazo.pct) < 0.005,
            // Uno de los tres es el ritmo del perfil: lo elegido a mano (un ritmo o una fecha) se suelta.
            alTocar: () => {
              ponerEstrategia({ ritmo: r });
              alElegir(SIN_ELEGIR);
            },
          };
        })}
      />
      <Text style={s.nota}>{u.texto(t('progreso.plazo.porSemana', { pct: fijo(plazo.pct, 2), kg: fijo(u.enUnidad(plazo.kgPorSemana), 2) }))}</Text>
      <Parrafo>{t(`progreso.plazo.textos.${plazo.viabilidad}`, { exigente: fechaDiaMes(plazo.fechaExigente, hoy), viable: fechaDiaMes(plazo.fechaViable, hoy) })}</Parrafo>
      {numeros && <Text style={s.notaChica}>{t(dir === 'bajar' ? 'progreso.plazo.kcalMenos' : 'progreso.plazo.kcalMas', { n: numero(Math.round(plazo.kcal / 10) * 10) })}</Text>}
      <Enlace
        texto={t(eleccion.porFecha ? 'progreso.plazo.elegirRitmo' : 'progreso.plazo.elegirFecha')}
        alTocar={() => alElegir(eleccion.porFecha ? { pct: plazo.pct, porFecha: false, fecha: null } : { pct: eleccion.pct, porFecha: true, fecha: plazo.fecha })}
      />
      {eleccion.porFecha && (
        <Aparece>
          <View style={s.pasos}>
            <BotonDePaso alPaso={() => mover(-7)} etiqueta={t('progreso.plazo.antes')} style={s.paso}>
              <Icono nombre="minus" tam={16} peso="semibold" />
            </BotonDePaso>
            <Text style={[s.pasoValor, s.pasoFecha]} maxFontSizeMultiplier={1.4}>{fechaDiaMes(plazo.fecha, hoy)}</Text>
            <BotonDePaso alPaso={() => mover(7)} etiqueta={t('progreso.plazo.despues')} style={s.paso}>
              <Icono nombre="plus" tam={16} peso="semibold" />
            </BotonDePaso>
          </View>
        </Aparece>
      )}
      {plazo.avisos.map((a) => (
        // El del piso sin fecha y el del piso al final se ven como el del piso.
        <Aparece key={a}>
          <Text style={[s.aviso, a !== 'sinFuerzaBajar' && a !== 'sinFuerzaSubir' && s.avisoOro]}>
            {t(`progreso.plazo.avisos.${a}`, { piso: numero(pisoDe(sexo)), fecha: plazo.fechaConPiso ? fechaDiaMes(plazo.fechaConPiso, hoy) : '' })}
          </Text>
        </Aparece>
      ))}
    </View>
  );
}

// ------------------------------------------------------------------ el peso meta
/** Una libra en kg, redondeado a 0,1 kg: lo que guarda la cuenta. */
const deLibras = (lb: number) => Math.round(lb * KG_POR_LIBRA * 10) / 10;

/** El peso meta más bajo que se puede elegir con los pasos: el medio kilo, o la libra, de arriba del mínimo. */
function primeroPermitido(minimo: number, enLibras: boolean): number {
  if (!enLibras) return Math.ceil(minimo * 2) / 2;
  const libras = Math.ceil(minimo / KG_POR_LIBRA);
  // Redondeada a 0,1 kg, esa libra puede quedar apenas por debajo: entonces, la que sigue.
  return deLibras(libras) >= minimo ? deLibras(libras) : deLibras(libras + 1);
}

/**
 * El peso meta de a medio kilo, o de a una libra, no por debajo de `minimo` (un IMC de 18,5). Solo se
 * frena al bajar: con bajo peso, subir desde abajo del mínimo salta al primero que se puede.
 */
function PasosDelPesoMeta({ kg, u, minimo, alCambiar, alMinimo }: { kg: number; u: U; minimo: number; alCambiar: (kg: number) => void; alMinimo: () => void }) {
  const enLibras = u.unidad === 'lb';
  const cambiar = (signo: 1 | -1): boolean => {
    // En libras, desde la libra que se ve: redondeado a 0,1 kg (lo que guarda la cuenta), vuelve a esa libra.
    let nuevo = enLibras ? deLibras(Math.round(u.enUnidad(kg)) + signo) : Math.round((kg + 0.5 * signo) * 2) / 2;
    if (nuevo < minimo) {
      if (signo < 0) {
        alMinimo();
        return false;
      }
      nuevo = primeroPermitido(minimo, enLibras);
    }
    if (nuevo > 400) return false;
    alCambiar(nuevo);
    anunciar(`${u.meta(nuevo)} ${u.unidad}`);
    return true;
  };
  const paso = enLibras ? '1 lb' : `${numero(0.5, 1)} kg`;
  const menos = t('comun.menos', { que: paso });
  const mas = t('comun.mas', { que: paso });
  const valor = `${u.meta(kg)} ${u.unidad}`;
  return (
    // Para VoiceOver, el valor con sus dos botones es uno solo, que se ajusta deslizando para arriba o para abajo.
    <View
      style={s.pasos}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={t('progreso.pesoMeta')}
      accessibilityValue={{ text: valor }}
      accessibilityActions={[{ name: 'increment', label: mas }, { name: 'decrement', label: menos }]}
      onAccessibilityAction={(ev: AccessibilityActionEvent) => {
        if (ev.nativeEvent.actionName === 'increment') cambiar(1);
        else if (ev.nativeEvent.actionName === 'decrement') cambiar(-1);
      }}
    >
      <BotonDePaso alPaso={() => cambiar(-1)} etiqueta={menos} style={s.paso}>
        <Icono nombre="minus" tam={16} peso="semibold" />
      </BotonDePaso>
      <Text style={s.pasoValor} maxFontSizeMultiplier={1.4}>{valor}</Text>
      <BotonDePaso alPaso={() => cambiar(1)} etiqueta={mas} style={s.paso}>
        <Icono nombre="plus" tam={16} peso="semibold" />
      </BotonDePaso>
    </View>
  );
}

const DEGRADE = 'linear-gradient(90deg, rgba(232, 196, 106, 0.2), #f6e3a6)';
// En la web, backgroundImage; en el teléfono, el de React Native (como la franja bajo la hora).
const DEGRADE_DEL_HECHO = (Platform.OS === 'web' ? { backgroundImage: DEGRADE } : { experimental_backgroundImage: DEGRADE }) as ViewStyle;

const s = StyleSheet.create({
  titulo: { fontFamily: letras.numeroMedio, fontSize: 21, lineHeight: 24, color: colores.pergamino },
  para: { marginTop: -2, fontFamily: letras.texto, fontSize: 13, lineHeight: 16, color: 'rgba(239, 230, 207, 0.6)' },
  como: { marginTop: 4 },
  despues: { fontFamily: letras.textoLiviano, fontSize: 13, lineHeight: 19, color: 'rgba(239, 230, 207, 0.66)' },
  ajusta: { fontFamily: letras.texto, fontSize: 12, lineHeight: 16, color: 'rgba(239, 230, 207, 0.45)' },
  cambiar: { flexDirection: 'row', marginTop: 2 },
  enlace: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 6 },
  enlaceTexto: { fontFamily: letras.texto, fontSize: 13, color: colores.oroClaro },
  estrategia: { marginTop: 8, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  pista: { height: 64, marginTop: 14, marginHorizontal: 8 },
  linea: { position: 'absolute', left: 0, right: 0, top: 19, height: 3, borderRadius: 3, backgroundColor: 'rgba(239, 230, 207, 0.1)' },
  hecho: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 3 },
  mant: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row', gap: 3, overflow: 'hidden', borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  trazo: { width: 4, height: 3, backgroundColor: 'rgba(166, 191, 148, 0.55)' },
  // Un ancho fijo, centrado en su día: cerca del borde, la etiqueta no se parte en dos renglones.
  punto: { position: 'absolute', top: 0, width: 80, marginLeft: -40 },
  // Pegado al principio, el mismo ancho desde su día hacia la derecha: con la mitad, «15 nov 2026» iba en dos renglones.
  puntoAlBorde: { marginLeft: 0 },
  puntoDentro: { alignItems: 'center', gap: 3 },
  puntoInicio: { alignItems: 'flex-start' },
  bolita: { width: 9, height: 9, marginTop: 16, borderRadius: 4.5, backgroundColor: '#0b1122', borderWidth: 1.5, borderColor: 'rgba(239, 230, 207, 0.45)' },
  bolitaInicio: { width: 7, height: 7, marginTop: 17, borderRadius: 3.5, backgroundColor: colores.oroClaro, borderColor: colores.oroClaro },
  bolitaHoy: {
    width: 12, height: 12, marginTop: 14.5, borderRadius: 6, backgroundColor: colores.cifra, borderColor: colores.cifra,
    shadowColor: colores.cifra, shadowOpacity: 0.6, shadowRadius: 5, shadowOffset: { width: 0, height: 0 },
  },
  bolitaMeta: { width: 13, height: 13, marginTop: 14, borderRadius: 6.5, borderWidth: 2, borderColor: colores.oroClaro },
  puntoFecha: { marginTop: 4, fontFamily: letras.texto, fontSize: 10, color: 'rgba(239, 230, 207, 0.48)' },
  puntoKg: { fontFamily: letras.numero, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.85)', fontVariant: ['tabular-nums'] },
  puntoHoy: { color: colores.pergamino },
  puntoMeta: { color: colores.oroClaro },
  mantEtq: { position: 'absolute', top: 2, width: 80, marginLeft: -40, alignItems: 'center' },
  mantTexto: { fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 0.4, color: colores.salvia },
  luego: { position: 'absolute', right: 0, top: 8.5, alignItems: 'flex-end' },
  luegoRecorte: { height: 24, overflow: 'hidden', alignSelf: 'flex-start' },
  luegoSigno: { position: 'absolute', top: 3, width: 12, textAlign: 'center', fontFamily: letras.texto, fontSize: 14, lineHeight: 17, color: 'rgba(239, 230, 207, 0.55)' },
  luegoNombre: { marginTop: 3.5 },
  luegoTexto: { fontFamily: letras.texto, fontSize: 10.5, lineHeight: 12, color: colores.pergamino, opacity: 0.85 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  filaTitulo: { flex: 1, fontFamily: letras.texto, fontSize: 15, color: colores.pergamino },
  filaValor: { flexShrink: 1, fontFamily: letras.texto, fontSize: 14, color: 'rgba(239, 230, 207, 0.6)', textAlign: 'right', fontVariant: ['tabular-nums'] },
  eleccion: { gap: 10, paddingTop: 12, paddingBottom: 14, borderBottomWidth: 1, borderColor: 'rgba(239, 230, 207, 0.07)' },
  limite: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17, color: colores.oroClaro },
  macros: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6, paddingTop: 12 },
  macro: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  macroTexto: { fontFamily: letras.texto, fontSize: 13, color: 'rgba(239, 230, 207, 0.8)', fontVariant: ['tabular-nums'] },
  plazo: { gap: 8 },
  plazoRes: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  plazoCifra: { flexShrink: 1 },
  viab: { flexShrink: 0, overflow: 'hidden', paddingVertical: 6, paddingHorizontal: 9, borderRadius: 999, fontFamily: letras.textoMedio, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase' },
  nota: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 16, color: 'rgba(239, 230, 207, 0.72)', fontVariant: ['tabular-nums'] },
  notaChica: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.55)' },
  aviso: {
    paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)', backgroundColor: 'rgba(239, 230, 207, 0.04)',
    fontFamily: letras.texto, fontSize: 12.5, lineHeight: 18, color: 'rgba(239, 230, 207, 0.66)', overflow: 'hidden',
  },
  avisoOro: { borderColor: 'rgba(232, 196, 106, 0.22)', color: 'rgba(246, 227, 166, 0.85)' },
  pasos: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)' },
  paso: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(239, 230, 207, 0.07)' },
  pasoValor: { minWidth: 84, textAlign: 'center', fontFamily: letras.numeroMedio, fontSize: 18, color: colores.pergamino, fontVariant: ['tabular-nums'] },
  pasoFecha: { minWidth: 92 },
  llegada: { gap: 6 },
  hechoMant: { backgroundColor: 'rgba(166, 191, 148, 0.8)' },
  opciones: { marginTop: 4, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.1)', backgroundColor: 'rgba(6, 10, 22, 0.55)' },
  opcion: { flexDirection: 'row', gap: 14, paddingVertical: 13, paddingHorizontal: 16 },
  opcionSeparada: { borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.08)' },
  radio: { marginTop: 3, width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: 'rgba(239, 230, 207, 0.35)', alignItems: 'center', justifyContent: 'center' },
  radioElegido: { borderColor: colores.oro },
  radioPunto: { width: 6, height: 6, borderRadius: 3, backgroundColor: colores.oro },
  opcionTextos: { flex: 1, gap: 3 },
  opcionNombre: { fontFamily: letras.textoMedio, fontSize: 15, color: colores.pergamino },
  opcionTexto: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17, color: 'rgba(239, 230, 207, 0.6)' },
  empezar: {
    alignSelf: 'flex-start', marginTop: 8, paddingVertical: 10, paddingHorizontal: 18, borderRadius: 999,
    borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.45)', backgroundColor: 'rgba(232, 196, 106, 0.1)',
  },
  empezarTexto: { fontFamily: letras.textoMedio, fontSize: 14, color: colores.oroClaro },
});
