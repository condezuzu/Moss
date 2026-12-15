// «Para hoy», al final de Inicio (lo pediste el 2/11/2026), en vez del saludo de arriba: hasta tres comentarios
// cortos de la comida, una idea cada uno, con lo del deporte primero (paraHoy.ts). Sin nada que decir, una línea
// tranquila. Lo que falta anotar se anota de ahí mismo, en esa comida. Arriba de todo, «Lo que hay que hacer hoy»:
// los pendientes que anotaste anoche (Pendientes.tsx). Abajo de todo, el consejo del día (consejoDelDia.ts), marcado
// «Consejo general»: no es un dato tuyo.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, ReduceMotion, useReducedMotion } from 'react-native-reanimated';
import type { SFSymbol } from 'expo-symbols';

import { reglasDeCuidados, type Estado } from '@/almacen/almacen';
import { usePesoUnico } from '@/almacen/ascent';
import type { ConsejoDelDia } from '@/dominio/consejoDelDia';
import type { Peso } from '@/dominio/control';
import type { ConsejoDeHoy } from '@/dominio/paraHoy';
import type { Tema } from '@/dominio/segunElDeporte';
import { t } from '@/textos';
import { colores, letras } from '@/tema';
import { COLOR_DE_MACRO, Icono } from '../comida/comunes';
import { comidaDeAhora, useEstado } from '../comida/datos';
import { abrirRegistro } from '../comida/registro';
import { useSueno } from '../ganchos';
import type { Sueno } from '../persona';
import { ACOMODA } from '../tarjetas';
import { bloques, Cabeza, justo } from './comunes';
import { consejoDelDiaDe, consejosDeHoy, textoDelConsejo, type ConsejoElegido } from './consejos';
import { EntrenamientoIntenso, useEntrenamientoIntenso } from './EntrenamientoIntenso';
import { LoQueHayQueHacer, pendientesDeHoy } from './Pendientes';

const AGUA = '#a9c4f5';
const ICONO: Record<Exclude<ConsejoDeHoy['tipo'], 'deporte'>, SFSymbol> = {
  anotar: 'fork.knife', nadaAnotado: 'fork.knife', pocosCarbohidratos: 'bolt', pocaProteina: 'bolt', muchaGrasa: 'bolt', faltaProteina: 'bolt', agua: 'drop',
};
// Lo del deporte, por su tema: los carbohidratos con el color de los carbohidratos, el agua como el agua.
const ICONO_DEL_TEMA: Record<Tema, SFSymbol> = { carbohidratos: 'bolt', agua: 'drop', alcohol: 'moon', piernas: 'figure.run', minerales: 'fork.knife', sueno: 'moon', energia: 'bolt' };
const COLOR: Partial<Record<ConsejoDeHoy['tipo'] | Tema, string>> = {
  pocosCarbohidratos: COLOR_DE_MACRO.carbohidratos, pocaProteina: COLOR_DE_MACRO.proteina, faltaProteina: COLOR_DE_MACRO.proteina, muchaGrasa: COLOR_DE_MACRO.grasas, agua: AGUA, carbohidratos: COLOR_DE_MACRO.carbohidratos,
};

/** Lo que se dice cambia con la hora: se rehace cada cinco minutos. */
function useAhora(): Date {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(new Date()), 5 * 60_000);
    return () => clearInterval(reloj);
  }, []);
  return ahora;
}

const ELEGIDO = 'moss:consejoDelDia';
// Lo leído queda: al volver a Inicio ya se sabe. undefined, todavía sin leer.
let elegido: ConsejoElegido | null | undefined;

/** El consejo del día, el mismo todo el día aunque iOS cierre Moss: el que salió queda guardado en el teléfono. */
function useConsejoDelDia(e: Estado, sueno: Sueno, pesos: readonly Peso[]): ConsejoDelDia | null {
  const [leido, setLeido] = useState(elegido !== undefined);
  useEffect(() => {
    if (leido) return;
    AsyncStorage.getItem(ELEGIDO)
      .then((x) => {
        const y = x ? (JSON.parse(x) as Partial<ConsejoElegido>) : null;
        elegido = typeof y?.dia === 'string' && typeof y.consejo === 'string' ? (y as ConsejoElegido) : null;
      })
      .catch(() => {
        elegido = null;
      })
      .finally(() => setLeido(true));
  }, [leido]);
  const consejo = useMemo(() => (leido ? consejoDelDiaDe(e, sueno, pesos, elegido ?? null) : null), [leido, e, sueno, pesos]);
  useEffect(() => {
    if (!consejo || (elegido?.dia === e.hoy && elegido.consejo === consejo)) return;
    elegido = { dia: e.hoy, consejo };
    AsyncStorage.setItem(ELEGIDO, JSON.stringify(elegido)).catch(() => {});
  }, [consejo, e.hoy]);
  return consejo;
}

export function ParaHoy() {
  const e = useEstado();
  const ahora = useAhora();
  const hoy = useMemo(() => consejosDeHoy(e, ahora), [e, ahora]);
  const reducido = useReducedMotion();
  const intenso = useEntrenamientoIntenso();
  const sueno = useSueno();
  const pesos = usePesoUnico(e.pesos);
  const delDia = useConsejoDelDia(e, sueno, pesos);
  const titulo = t('inicio.bloques.consejos');
  if (!hoy) return null;
  // Arriba de todo, lo que anotaste anoche (17/11): con el aviso de anotar lo pendiente activado y algo para hoy.
  const pendientes = pendientesDeHoy(e);
  // Con un cuidado que apaga lo de anotar (un trastorno de la alimentación), ni «Cuando anotes algo…» ni «Vas bien hoy»:
  // hablan de lo que comes. Sin nada más que decir, «Para hoy» no está.
  const callado = !!reglasDeCuidados(e)?.apagar.includes('anotar');
  if (callado && !hoy.lista.length && !pendientes.length && !intenso && !delDia) return null;
  return (
    // Callado, «Para hoy» puede aparecer o irse en el día (el agua de la tarde, el consejo del día): con un fundido.
    <Animated.View entering={callado ? ENTRA : undefined} exiting={callado ? SALE : undefined} style={bloques.bloque}>
      <Cabeza titulo={titulo} />
      <EntrenamientoIntenso intenso={intenso} />
      {pendientes.length > 0 && <LoQueHayQueHacer lista={pendientes} />}
      {hoy.lista.length === 0 ? (
        // Con «Entrenamiento intenso» arriba, «Vas bien hoy» se contradice: queda la tarjeta sola.
        intenso === null && !callado && (
          <Animated.Text
            entering={ENTRA}
            exiting={SALE}
            layout={ACOMODA}
            style={st.nada}
          >
            {t(hoy.anotadas ? 'inicio.paraHoy.bien' : 'inicio.paraHoy.todaviaNada')}
          </Animated.Text>
        )
      ) : (
        hoy.lista.map((x, i) => {
          const tema = x.tipo === 'deporte' ? x.consejo.tema : null;
          const color = (tema ? COLOR[tema] : COLOR[x.tipo]) ?? 'rgba(239, 230, 207, 0.7)';
          const anotar = x.tipo === 'anotar' || x.tipo === 'nadaAnotado';
          return (
            <Animated.View
              // La clave es el consejo: el que sigue igual no vuelve a entrar al cambiar los otros.
              key={x.tipo === 'deporte' ? `${x.tipo}-${x.consejo.que}` : x.tipo}
              // Cada idea baja apenas al aparecer, una después de otra (sn-aparece); con Reducir movimiento, solo el fundido.
              // En la web también: ahí Reanimated deja con posición absoluta lo que entra con una animación propia
              // (withInitialValues), y las filas se salían de la tarjeta.
              entering={reducido || Platform.OS === 'web' ? FadeIn.duration(400).delay(60 * i).reduceMotion(ReduceMotion.Never) : FadeInUp.duration(400).delay(60 * i).withInitialValues({ transform: [{ translateY: -6 }] })}
              layout={ACOMODA}
              style={[st.fila, i > 0 && st.filaSiguiente]}
            >
              <View style={[st.ico, { backgroundColor: color.startsWith('#') ? `${color}1a` : 'rgba(239, 230, 207, 0.1)' }]}>
                <Icono nombre={tema ? ICONO_DEL_TEMA[tema] : ICONO[x.tipo as Exclude<ConsejoDeHoy['tipo'], 'deporte'>]} tam={15} color={color} />
              </View>
              <Text style={st.texto}>{textoDelConsejo(x, e.numeros)}</Text>
              {anotar && (
                <Pressable
                  onPress={() => abrirRegistro({ comida: x.tipo === 'anotar' ? x.comidas[0] : comidaDeAhora() })}
                  style={({ pressed }) => [st.accion, pressed && st.apretado]}
                  accessibilityRole="button"
                  hitSlop={6}
                >
                  <Text style={st.accionTexto} maxFontSizeMultiplier={1.4}>{t('inicio.paraHoy.anotarBoton')}</Text>
                </Pressable>
              )}
            </Animated.View>
          );
        })
      )}
      {delDia && (
        <Animated.View
          key={delDia}
          entering={FadeIn.duration(400).delay(180).reduceMotion(ReduceMotion.Never)}
          exiting={FadeOut.duration(200).reduceMotion(ReduceMotion.Never)}
          layout={ACOMODA}
          style={st.general}
          // VoiceOver lo lee de una vez, con lo que es: «Consejo general».
          accessible
          accessibilityLabel={`${t('fuerza.general')}. ${t(`inicio.paraHoy.delDia.${delDia}`)}`}
        >
          <Text style={st.generalRotulo} maxFontSizeMultiplier={1.4}>{t('fuerza.general')}</Text>
          <Text style={st.generalTexto}>{t(`inicio.paraHoy.delDia.${delDia}`)}</Text>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const ENTRA = FadeIn.duration(320).reduceMotion(ReduceMotion.Never);
const SALE = FadeOut.duration(200).reduceMotion(ReduceMotion.Never);

const st = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingTop: 2, paddingBottom: 10 },
  filaSiguiente: { paddingTop: 10, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.06)' },
  ico: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1, marginTop: 3, fontFamily: letras.textoLiviano, fontSize: 14, lineHeight: 20.3, color: 'rgba(239, 230, 207, 0.86)' },
  accion: { alignSelf: 'center', paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.45)', backgroundColor: 'rgba(232, 196, 106, 0.08)' },
  accionTexto: { fontFamily: letras.textoMedio, fontSize: 12.5, color: colores.oroClaro, ...justo('texto', 12.5) },
  apretado: { opacity: 0.6, transform: [{ scale: 0.96 }] },
  nada: { fontFamily: letras.textoLiviano, fontSize: 13.5, lineHeight: 19.5, color: 'rgba(239, 230, 207, 0.6)' },
  general: { marginTop: 4, paddingTop: 10, borderTopWidth: 1, borderColor: 'rgba(239, 230, 207, 0.06)', gap: 3 },
  generalRotulo: { fontFamily: letras.textoMedio, fontSize: 11, letterSpacing: 0.4, color: 'rgba(239, 230, 207, 0.45)' },
  generalTexto: { fontFamily: letras.textoLiviano, fontSize: 13.5, lineHeight: 19.5, color: 'rgba(239, 230, 207, 0.72)' },
});
