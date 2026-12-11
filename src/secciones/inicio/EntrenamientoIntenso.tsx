// «Entrenamiento intenso», arriba de «Para hoy» (la 8 de spec/estudio/lista-del-vinculo.md, 11/12/2026): solo cuando lo
// anotado en tus días completos y el peso dicen lo mismo dos semanas seguidas (segunElDeporte.ts, la regla 10). Dice qué
// puede ayudarte y de qué lo sacó Moss. «No mostrar más» queda guardado en este iPhone y no vuelve.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';

import { tarjetaDeEnergia } from '@/dominio/segunElDeporte';
import { t, type Clave } from '@/textos';
import { colores, letras } from '@/tema';
import { Icono } from '../comida/comunes';
import { numero, useEstado } from '../comida/datos';
import { usePersona } from '../ganchos';
import { ACOMODA } from '../tarjetas';
import { entrenamientoIntenso } from './consejos';

const NO_MOSTRAR = 'moss:entrenamientoIntensoNoMostrar';
// Lo leído queda: al volver a Inicio ya se sabe.
let leida: boolean | null = null;

type Intenso = { consejo: NonNullable<ReturnType<typeof entrenamientoIntenso>>; noMostrar: () => void } | null;

/**
 * La tarjeta de hoy, si va, y su «No mostrar más». Aparte, para que «Para hoy» sepa si está; undefined mientras se lee
 * si dijiste «No mostrar más», así «Vas bien hoy» no aparece para irse enseguida.
 */
export function useEntrenamientoIntenso(): Intenso | undefined {
  const e = useEstado();
  const persona = usePersona();
  const [dicha, setDicha] = useState<boolean | null>(leida);
  useEffect(() => {
    if (dicha !== null) return;
    const guardar = (x: boolean) => {
      leida = x;
      setDicha(x);
    };
    AsyncStorage.getItem(NO_MOSTRAR).then((x) => guardar(!!x)).catch(() => guardar(false));
  }, [dicha]);
  const grasa = persona.deEjemplo ? null : (persona.grasa?.estimado ?? null);
  const consejo = useMemo(() => (dicha === false ? entrenamientoIntenso(e, grasa) : null), [dicha, e, grasa]);
  if (dicha === null) return undefined;
  if (!consejo) return null;
  return {
    consejo,
    noMostrar: () => {
      leida = true;
      setDicha(true);
      AsyncStorage.setItem(NO_MOSTRAR, '1').catch(() => {});
    },
  };
}

export function EntrenamientoIntenso({ intenso }: { intenso: Intenso | undefined }) {
  if (!intenso) return null;
  const { consejo, noMostrar } = intenso;
  const tarjeta = tarjetaDeEnergia(consejo, { t: (clave, valores) => t(clave as Clave, valores), numero });
  return (
    <Animated.View
      entering={FadeIn.duration(400).reduceMotion(ReduceMotion.Never)}
      exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.Never)}
      layout={ACOMODA}
      style={st.caja}
    >
      <View style={st.cabeza}>
        <View style={st.ico}>
          <Icono nombre="bolt" tam={15} color={colores.oroClaro} />
        </View>
        <Text style={st.titulo} accessibilityRole="header">{tarjeta.titulo}</Text>
      </View>
      <Text style={st.texto}>{tarjeta.texto}</Text>
      <Text style={st.deQueSale}>{tarjeta.deQueSale}</Text>
      <Pressable
        onPress={noMostrar}
        style={({ pressed }) => [st.no, pressed && st.apretado]}
        accessibilityRole="button"
        hitSlop={8}
      >
        <Text style={st.noTexto} maxFontSizeMultiplier={1.4}>{t('inicio.energiaBaja.noMostrar')}</Text>
      </Pressable>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  caja: { gap: 6, paddingBottom: 12, marginBottom: 6, borderBottomWidth: 1, borderColor: 'rgba(239, 230, 207, 0.06)' },
  cabeza: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ico: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(232, 196, 106, 0.1)' },
  titulo: { flex: 1, fontFamily: letras.textoMedio, fontSize: 14.5, lineHeight: 19, color: colores.pergamino },
  texto: { fontFamily: letras.textoLiviano, fontSize: 14, lineHeight: 20.3, color: 'rgba(239, 230, 207, 0.86)' },
  deQueSale: { fontFamily: letras.textoLiviano, fontSize: 12.5, lineHeight: 17.5, color: 'rgba(239, 230, 207, 0.55)' },
  no: { alignSelf: 'flex-start', marginTop: 2, paddingVertical: 4 },
  noTexto: { fontFamily: letras.textoMedio, fontSize: 12.5, color: 'rgba(239, 230, 207, 0.6)' },
  apretado: { opacity: 0.6 },
});
