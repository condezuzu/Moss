// Las piezas de Progreso › Fuerza y de la cintura, en Cuerpo (galería 69): la tarjeta con su frase y los carriles, uno por
// medida y cada uno con su nombre y su valor.

import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated from 'react-native-reanimated';

import { colores, letras } from '@/tema';
import { Carril } from '../graficos/Graficos';
import { ACOMODA } from '../tarjetas';
import type { ClaveDeCarril, SerieSemanal } from './vistaDeFuerza';

/** Se distinguen también con daltonismo sobre este fondo (la skill dataviz); además, cada línea lleva su nombre. */
export const COLOR_DEL_CARRIL: Record<ClaveDeCarril | 'fuerza', string> = { peso: '#b48d38', kilos: '#d4577f', fuerza: '#d4577f', sueno: '#4f78e6' };
/** Lo menos que abarca cada escala: kilos, % y minutos. La cintura, en centímetros. */
export const MINIMO_DEL_CARRIL: Record<ClaveDeCarril | 'fuerza' | 'cintura', number> = { peso: 2, kilos: 1000, fuerza: 8, sueno: 40, cintura: 4 };

/** `opaca`: sobre el fondo de Ascent, para que el cuerpo no se vea debajo del texto. */
export function Tarjeta({ rotulo, derecha, opaca, consejo, estilo, children }: {
  rotulo: string; derecha?: string; opaca?: boolean; consejo?: boolean; estilo?: StyleProp<ViewStyle>; children: ReactNode;
}) {
  return (
    <Animated.View layout={ACOMODA} style={[st.tarjeta, opaca && st.opaca, consejo && st.consejo, estilo]}>
      <View style={st.cab}>
        <Text style={st.rotulo} accessibilityRole="header">{rotulo}</Text>
        {derecha !== undefined && <Text style={[st.rotulo, st.derecha]}>{derecha}</Text>}
      </View>
      {children}
    </Animated.View>
  );
}

export const Frase = ({ children }: { children: string }) => <Text style={st.frase}>{children}</Text>;
export const Cierre = ({ children, fuerte }: { children: string; fuerte?: boolean }) => <Text style={[st.cierre, fuerte && st.fuerte]}>{children}</Text>;

export function CarrilConNombre({ nombre, valor, serie, color, minimo, ancho, alto, visible }: {
  nombre: string; valor: string; serie: SerieSemanal; color: string; minimo: number; ancho: number; alto: number; visible?: boolean;
}) {
  return (
    <View style={st.carril} accessible accessibilityLabel={`${nombre}: ${valor}`}>
      <View style={st.carrilCab}>
        <View style={st.carrilNombre}>
          <View style={[st.muestra, { backgroundColor: color }]} />
          <Text style={st.carrilTexto}>{nombre}</Text>
        </View>
        <Text style={st.carrilValor}>{valor}</Text>
      </View>
      <Carril serie={serie} ancho={ancho} alto={alto} color={color} minimo={minimo} visible={visible} />
    </View>
  );
}

export const EjeDeSemanas = ({ desde, hasta }: { desde: string; hasta: string }) => (
  <View style={st.eje}>
    <Text style={st.rotulo}>{desde}</Text>
    <Text style={st.rotulo}>{hasta}</Text>
  </View>
);

/** El margen de adentro de la tarjeta y su borde: lo que le falta a un gráfico para ocuparla de lado a lado. */
export const RELLENO_DE_TARJETA = 16;
export const BORDE_DE_TARJETA = 1;

const st = StyleSheet.create({
  tarjeta: {
    marginTop: 12, gap: 8, padding: RELLENO_DE_TARJETA, borderRadius: 20, borderWidth: BORDE_DE_TARJETA, borderColor: 'rgba(239, 230, 207, 0.09)', backgroundColor: 'rgba(8, 12, 26, 0.72)',
  },
  opaca: { borderColor: 'rgba(62, 70, 89, 0.62)', backgroundColor: '#0a0c12' },
  consejo: { borderStyle: 'dashed' },
  cab: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  rotulo: { flexShrink: 1, fontFamily: letras.texto, fontSize: 13, lineHeight: 16, color: 'rgba(239, 230, 207, 0.64)' },
  derecha: { textAlign: 'right' },
  frase: { fontFamily: letras.textoMedio, fontSize: 20, lineHeight: 25, color: colores.pergamino },
  cierre: { fontFamily: letras.texto, fontSize: 15, lineHeight: 21.5, color: 'rgba(239, 230, 207, 0.78)' },
  fuerte: { color: colores.pergamino },
  carril: { gap: 4 },
  carrilCab: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 10 },
  carrilNombre: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  muestra: { width: 14, height: 3, borderRadius: 2 },
  carrilTexto: { fontFamily: letras.texto, fontSize: 14, lineHeight: 18, color: 'rgba(239, 230, 207, 0.78)' },
  carrilValor: { fontFamily: letras.numero, fontSize: 15, lineHeight: 19, color: colores.cifra, fontVariant: ['tabular-nums'] },
  eje: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
});
