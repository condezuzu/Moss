// El plan completo de una meta de fuerza (lo pediste el 2/12/2026): cuántas semanas, cómo seguirlo y cada semana con su
// peso y sus repeticiones, desde lo que hiciste la última vez (planDeLaMeta). Se abre desde la meta, en Fuerza.

import { StyleSheet, Text, View } from 'react-native';

import { KG_POR_LIBRA, type Sistema } from '@/dominio/cantidades';
import { sumarDias, type ClaveDia } from '@/dominio/fechas';
import { planDeLaMeta, type PlanDeLaMeta } from '@/dominio/planDeLaMeta';
import { lista, plural, t } from '@/textos';
import { letras } from '@/tema';
import { numero } from '../comida/datos';
import { HojaModal } from '../HojaModal';
import { C } from './colores';
import { enLaUnidad, ladoDe, nombreDelEjercicio, pesoEn, siguienteEn, type Lado } from './palabras';
import { Etiqueta } from './piezas';
import type { MetaConProyeccion } from './vista';

/** Un peso redondo cuando lo es («60»), con un decimal cuando no («62,5»). */
const cifra = (v: number) => numero(v, v % 1 ? 1 : 0);

/** Un paso del plan, dicho: «30 kg por mancuerna × 9». Los kilos van por lado si se anota así. */
export function textoDelPaso(kilos: number, reps: number, s: Sistema, lado: Lado): string {
  return `${enLaUnidad(`${cifra(pesoEn(kilos, s))} kg`, s, lado)} × ${reps}`;
}

/**
 * El plan de una meta con lo de la última vez, en la unidad en que se carga: por mancuerna o por lado si se anota así,
 * y en libras con el paso de «Próxima vez» (siguienteEn). null sin una sesión con peso y repeticiones.
 */
export function planDe(x: MetaConProyeccion, s: Sistema): (PlanDeLaMeta & { lado: Lado }) | null {
  if (!x.ultima) return null;
  const lado = ladoDe({ id: x.meta.ejercicio, carga: x.carga });
  const d = lado ? 2 : 1;
  if (s === 'imperial') {
    // En libras redondas: Ascent las guarda en kilos con centésimas (215 lb son 97,52 kg).
    const lb = (kg: number) => Math.round((kg / d / KG_POR_LIBRA) * 2) / 2;
    const siguiente = (l: number) => siguienteEn(l * KG_POR_LIBRA, s);
    const plan = planDeLaMeta({ kilos: lb(x.ultima.kilos), reps: x.ultima.reps, meta: { kilos: lb(x.meta.kilos), reps: x.meta.reps }, tope: x.tope, siguiente, pausa: x.ultima.dias, confirmada: x.ultima.confirmada });
    return { ...plan, semanas: plan.semanas.map((y) => ({ ...y, kilos: y.kilos * KG_POR_LIBRA })), lado };
  }
  return { ...planDeLaMeta({ kilos: x.ultima.kilos / d, reps: x.ultima.reps, meta: { kilos: x.meta.kilos / d, reps: x.meta.reps }, tope: x.tope, pausa: x.ultima.dias, confirmada: x.ultima.confirmada }), lado };
}

function fechaCorta(f: ClaveDia): string {
  const [, m, d] = f.split('-').map(Number);
  return t('fecha.corta', { num: d, mes: lista('fecha.mesesCortos')[m - 1] });
}

export function HojaDelPlan({ x, sistema, hoy, alCerrar }: { x: MetaConProyeccion | null; sistema: Sistema; hoy: ClaveDia; alCerrar: () => void }) {
  const plan = x ? planDe(x, sistema) : null;
  const n = plan?.semanas.length ?? 0;
  const p = x?.proyeccion;
  // El paso del peso va segundo, en la unidad de cada uno.
  const [doble, ...base] = lista('fuerza.plan.base');
  const enQueSeBasa = [doble, t(sistema === 'imperial' ? 'fuerza.plan.paso.imperial' : 'fuerza.plan.paso.metrico'), ...base];
  return (
    <HojaModal abierta={!!x && !!plan} titulo={x ? t('fuerza.plan.titulo', { ejercicio: nombreDelEjercicio(x.e) }) : ''} alCerrar={alCerrar}>
      {x && plan && (
        <View style={st.cuerpo}>
          <Text style={st.resumen}>
            {plan.llega ? plural('fuerza.plan.resumen', n, { fecha: fechaCorta(sumarDias(hoy, 7 * n)) }) : t('fuerza.plan.lejos', { n })}
          </Text>
          {plan.liviano && x.ultima && <Text style={st.texto}>{t('fuerza.metas.volver', { n: Math.floor(x.ultima.dias / 7) })}</Text>}
          {p?.estado === 'enCamino' && p.semanas[1] !== null && (
            <Text style={st.texto}>{p.semanas[1] === p.semanas[0] ? plural('fuerza.plan.ritmoExacto', p.semanas[0]) : t('fuerza.plan.ritmo', { de: p.semanas[0], a: p.semanas[1] })}</Text>
          )}
          <Etiqueta style={st.etq}>{t('fuerza.plan.como')}</Etiqueta>
          {lista('fuerza.plan.reglas').map((r) => (
            <View key={r} style={st.regla}>
              <View style={st.punto} />
              <Text style={st.texto}>{r}</Text>
            </View>
          ))}
          <Etiqueta style={st.etq}>{t('fuerza.plan.semanas')}</Etiqueta>
          <View style={st.semanas}>
            {plan.semanas.map((y, i) => {
              const ultima = plan.llega && i === n - 1;
              return (
                <View key={i} style={[st.semana, i > 0 && st.conLinea]}>
                  <Text style={st.numero}>{t('fuerza.plan.semana', { n: i + 1 })}</Text>
                  <Text style={[st.paso, ultima && st.pasoMeta]}>{textoDelPaso(y.kilos, y.reps, sistema, plan.lado)}</Text>
                  {ultima && <Text style={st.meta}>{t('fuerza.plan.tuMeta')}</Text>}
                </View>
              );
            })}
          </View>
          <Etiqueta style={st.etq}>{t('ascent.enQueSeBasa')}</Etiqueta>
          {enQueSeBasa.map((parrafo) => <Text key={parrafo} style={st.base}>{parrafo}</Text>)}
        </View>
      )}
    </HojaModal>
  );
}

const st = StyleSheet.create({
  cuerpo: { paddingBottom: 12 },
  resumen: { fontFamily: letras.textoMedio, fontSize: 18, lineHeight: 24, color: C.tinta },
  texto: { flex: 1, marginTop: 6, fontFamily: letras.texto, fontSize: 14.5, lineHeight: 20.5, color: C.sub },
  etq: { marginTop: 22, marginBottom: 4 },
  regla: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  punto: { width: 6, height: 6, borderRadius: 3, marginTop: 13, backgroundColor: C.claro },
  semanas: { marginTop: 4 },
  semana: { flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 10 },
  conLinea: { borderTopWidth: 1, borderTopColor: C.lineaSuave },
  numero: { width: 78, fontFamily: letras.texto, fontSize: 13, color: C.sub },
  paso: { flex: 1, fontFamily: letras.numero, fontSize: 15, color: C.tinta, fontVariant: ['tabular-nums'] },
  pasoMeta: { fontFamily: letras.textoMedio },
  meta: { fontFamily: letras.texto, fontSize: 12.5, color: C.ambar },
  base: { marginTop: 8, fontFamily: letras.texto, fontSize: 13, lineHeight: 18.5, color: C.sub },
});
