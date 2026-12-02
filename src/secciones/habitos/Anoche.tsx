// Lo de anoche, a la mañana (2/12/2026): un hábito «de la noche» que se hace sin el teléfono (escribir antes de dormir)
// se marca hasta el mediodía y cuenta para el día anterior. Arriba de Hábitos, debajo de los botones; se va al marcarlo.

import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, ReduceMotion } from 'react-native-reanimated';

import { elAlmacen } from '@/almacen';
import { claveDeMarca } from '@/dominio/dias';
import { claveDelDia, sumarDias } from '@/dominio/fechas';
import { anocheParaMarcar } from '@/dominio/habitos';
import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { useAhora } from '../ascent/titularDeHoy';
import { Icono } from '../comida/comunes';
import { useEstado } from '../comida/datos';
import { avisar } from '../comida/registro';

export function Anoche({ ancho, arriba }: { ancho: number; arriba: number }) {
  const e = useEstado();
  const ahora = useAhora();
  const lista = anocheParaMarcar(e.habitos, (h, dia) => !!e.marcas.get(claveDeMarca(h, dia))?.hecho, e.hoy, claveDelDia(ahora), ahora.getHours() * 60 + ahora.getMinutes());
  const ayer = sumarDias(e.hoy, -1);
  return (
    // La página de Hábitos pone lo suyo en fila: encima, no al lado.
    <View style={[st.capa, { width: ancho }]} pointerEvents="box-none">
      {lista.length > 0 && (
        <Animated.View
          entering={FadeIn.duration(320).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(220).reduceMotion(ReduceMotion.System)}
          layout={LinearTransition.duration(260).reduceMotion(ReduceMotion.System)}
          style={[st.tarjeta, { top: arriba + 112 }]}
        >
          <Text style={st.titulo} accessibilityRole="header">{t('habitos.anoche.titulo')}</Text>
          <View style={st.fila}>
            {lista.map((h) => (
              <Animated.View key={h.id} exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.System)} layout={LinearTransition.duration(260).reduceMotion(ReduceMotion.System)}>
                <Pressable
                  onPress={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                    elAlmacen().marcarEnDia(h.id, ayer, true, 'toque');
                    avisar(t('habitos.anoche.hecho', { habito: h.nombre }), () => elAlmacen().marcarEnDia(h.id, ayer, false, 'deshacer'));
                  }}
                  style={({ pressed }) => [st.habito, pressed && st.apretado]}
                  accessibilityRole="button"
                  accessibilityLabel={t('habitos.anoche.marcar', { habito: h.nombre })}
                >
                  <Icono nombre={h.icono as 'star'} tam={15} color={colores.oroClaro} />
                  <Text style={st.nombre} numberOfLines={1}>{h.nombre}</Text>
                  <Icono nombre="checkmark" tam={13} color="rgba(239, 230, 207, 0.7)" peso="semibold" />
                </Pressable>
              </Animated.View>
            ))}
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  capa: { position: 'absolute', left: 0, top: 0 },
  tarjeta: {
    position: 'absolute', left: 16, right: 16, gap: 8, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18,
    borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.14)', backgroundColor: 'rgba(6, 10, 22, 0.72)',
  },
  titulo: { fontFamily: letras.texto, fontSize: 13, color: 'rgba(239, 230, 207, 0.7)' },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  habito: {
    flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 40, paddingHorizontal: 14, borderRadius: 999,
    borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.4)', backgroundColor: 'rgba(232, 196, 106, 0.1)',
  },
  apretado: { opacity: 0.65 },
  nombre: { maxWidth: 200, fontFamily: letras.texto, fontSize: 15, color: colores.pergamino },
});
