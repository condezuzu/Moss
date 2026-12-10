// Tu horario (punto 3 de spec/estudio/lista-del-vinculo.md, 10/12/2026): la hora a la que quieres despertarte o
// dormirte, entre semana y el fin de semana. Con la de despertarte, Moss arma la noche con lo que necesitas dormir
// (horasDeSueno); con la de dormirte, esa. Las dos se adelantan de a 15 minutos por noche, desde tu hora de siempre o
// la de anoche, y entonces va la sugerencia de ir de a poco (no a menores: la evidencia es de adultos). Sin elegir, tu
// hora de siempre. Los días que suena el despertador de Moss, cuenta su hora, y sin horario despertarte empieza con
// ella. Se guarda al cerrar la hoja: mantener un «+» no reprograma los avisos a cada paso.

import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { elAlmacen } from '@/almacen';
import { alarmasDelDespertador, delHorario, horasDeSueno, HORAS_DE_DESPERTARTE, type Despertador, type HorarioDeSueno } from '@/dominio/avisos';
import { diaDeLaSemana, minutosEnElDia, sumarDias, type ClaveDia } from '@/dominio/fechas';
import { suenoDelDia } from '@/recordatorios/programar';
import { t, type Clave } from '@/textos';
import { colores, letras } from '@/tema';
import { horaDelDia, useEstado } from '../comida/datos';
import { HojaModal } from '../HojaModal';
import { Aparece, EtiquetaDeGrupo, Parrafo, Segmento } from '../tarjetas';
import { HoraConPasos } from './Afinar';

type Que = 'siempre' | HorarioDeSueno['que'];
type Horas = { semana: number; finDe: number };
const DE_FABRICA: Record<HorarioDeSueno['que'], Horas> = { despertar: { semana: 7 * 60, finDe: 8 * 60 }, dormirse: { semana: 23 * 60, finDe: 23 * 60 + 30 } };
// Lo que se puede elegir: de noche no se despierta nadie para empezar el día, ni se duerme a la tarde. Dormirse da la vuelta a la medianoche.
const ENTRE: Record<HorarioDeSueno['que'], [number, number]> = { despertar: HORAS_DE_DESPERTARTE, dormirse: [19 * 60, 3 * 60] };

/** «a las 07:00», o «a la 01:00». */
const aLas = (clave: Clave, hora: number) => t(`${clave}${horaDelDia(hora).startsWith('01:') ? 'ALaUna' : ''}` as Clave, { hora: horaDelDia(hora) });

/** Lo que dice la fila de «Esta noche»: con qué se arma tu noche. Si mañana suena el despertador de Moss, con él. */
export function resumenDelHorario(h: HorarioDeSueno | null, despertador: Despertador | null, hoy: ClaveDia): string {
  const alarma = alarmasDelDespertador(despertador, hoy, minutosEnElDia(new Date(), hoy))?.[diaDeLaSemana(sumarDias(hoy, 1))];
  if (h?.que !== 'dormirse' && alarma !== undefined) return t('sueno.tuHorario.resumen.despertador', { hora: horaDelDia(alarma) });
  if (!h) return t('sueno.tuHorario.resumen.siempre');
  return aLas(`sueno.tuHorario.resumen.${h.que}` as Clave, delHorario(h, sumarDias(hoy, 1)));
}

export function HojaDelHorario({ menor, alCerrar }: { menor: boolean; alCerrar: () => void }) {
  const e = useEstado();
  const guardado = e.horarioDeSueno;
  const [que, setQue] = useState<Que>(guardado?.que ?? 'siempre');
  // Un despertador a la tarde no es para despertarte (HORAS_DE_DESPERTARTE).
  const m = e.despertador ? e.despertador.hora * 60 + e.despertador.minuto : null;
  const alarma = m !== null && m >= HORAS_DE_DESPERTARTE[0] && m <= HORAS_DE_DESPERTARTE[1] ? e.despertador : null;
  const [horas, setHoras] = useState(() => {
    if (guardado) return { ...DE_FABRICA, [guardado.que]: { semana: guardado.semana, finDe: guardado.finDe } };
    if (!alarma) return DE_FABRICA;
    // Sin horario, despertarte empieza con la hora de tu despertador, en los días que suena (sin días, una vez).
    const semana = !alarma.dias.length || alarma.dias.some((d) => d >= 1 && d <= 5);
    const finDe = alarma.dias.includes(0) || alarma.dias.includes(6);
    const hora = alarma.hora * 60 + alarma.minuto;
    return { ...DE_FABRICA, despertar: { semana: semana ? hora : DE_FABRICA.despertar.semana, finDe: finDe ? hora : DE_FABRICA.despertar.finDe } };
  });

  const borrador: HorarioDeSueno | null = que === 'siempre' ? null : { que, ...horas[que] };
  const s = suenoDelDia(e);
  const noche = s ? horasDeSueno(e.hoy, { ...s, horario: borrador }) : null;
  const cerrar = () => {
    const igual = borrador === null ? guardado === null : guardado !== null && guardado.que === borrador.que && guardado.semana === borrador.semana && guardado.finDe === borrador.finDe;
    if (!igual) elAlmacen().ponerHorarioDeSueno(borrador);
    alCerrar();
  };
  const cambiar = (cual: keyof Horas, m: number) => {
    if (que !== 'siempre') setHoras((h) => ({ ...h, [que]: { ...h[que], [cual]: m } }));
  };

  return (
    <HojaModal abierta titulo={t('sueno.tuHorario.titulo')} alCerrar={cerrar} pie={<Text style={st.pie}>{t('sueno.tuHorario.pie')}</Text>}>
      <View style={st.hoja}>
        <Parrafo>{t('sueno.tuHorario.intro')}</Parrafo>
        <Segmento
          opciones={(['siempre', 'despertar', 'dormirse'] as const).map((q) => [q, t(`sueno.tuHorario.opciones.${q}`)] as const)}
          elegida={que}
          alElegir={setQue}
        />
        {que === 'siempre' ? (
          <Aparece key="siempre"><Parrafo chico>{t('sueno.tuHorario.siempreTexto')}</Parrafo></Aparece>
        ) : (
          <Aparece key={que} style={st.horas}>
            <Text style={st.quiero}>{t(`sueno.tuHorario.quiero.${que}`)}</Text>
            <EtiquetaDeGrupo>{t('sueno.tuHorario.semana')}</EtiquetaDeGrupo>
            <HoraConPasos minutos={horas[que].semana} alCambiar={(m) => cambiar('semana', m)} etiqueta={t('sueno.tuHorario.horaSemana')} entre={ENTRE[que]} />
            <EtiquetaDeGrupo>{t('sueno.tuHorario.finDe')}</EtiquetaDeGrupo>
            <HoraConPasos minutos={horas[que].finDe} alCambiar={(m) => cambiar('finDe', m)} etiqueta={t('sueno.tuHorario.horaFinDe')} entre={ENTRE[que]} />
            <Parrafo chico>{t(`sueno.tuHorario.finDeTexto.${que}`)}</Parrafo>
            {que === 'despertar' && alarma && <Parrafo chico>{t('sueno.tuHorario.despertador')}</Parrafo>}
          </Aparece>
        )}
        {noche?.acostarse != null && (
          <Aparece style={st.resultado}>
            <Text style={st.resultadoTitulo}>{t('sueno.tuHorario.estaNoche', { hora: horaDelDia(noche.acostarse) })}</Text>
            {noche.deAPoco && !menor && <Aparece><Text style={st.resultadoTexto}>{t('sueno.tuHorario.deAPoco')}</Text></Aparece>}
          </Aparece>
        )}
      </View>
    </HojaModal>
  );
}

const st = StyleSheet.create({
  hoja: { gap: 12, paddingBottom: 12 },
  horas: { gap: 6 },
  quiero: { marginTop: 4, fontFamily: letras.textoMedio, fontSize: 15, lineHeight: 20, color: colores.pergamino },
  resultado: { gap: 4, marginTop: 4, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(143, 211, 232, 0.14)', backgroundColor: 'rgba(107, 143, 240, 0.08)' },
  resultadoTitulo: { fontFamily: letras.textoMedio, fontSize: 15, lineHeight: 19, color: colores.pergamino, fontVariant: ['tabular-nums'] },
  resultadoTexto: { fontFamily: letras.textoLiviano, fontSize: 13, lineHeight: 19, color: 'rgba(239, 230, 207, 0.78)' },
  pie: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 18, color: 'rgba(239, 230, 207, 0.5)' },
});
