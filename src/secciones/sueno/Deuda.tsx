// La deuda de sueño (spec/sueno.md, «Las cuentas»; rehecha el 17/11/2026), arriba de todo y compacta: el número
// de una («4 h», «6 h 30»; «Sin deuda» en 0) con la palabra al lado en una pastilla y lo que duermes contra lo que
// necesitas, que se cambia ahí mismo. Solo con el teléfono, lo dice en una línea, que lleva a la guía para conectar
// un reloj o un anillo. «Más» despliega lo de cada noche, la última comida de esta noche y cómo se calcula. Con
// pocas noches, cuántas faltan. A qué hora acostarte va en «Esta noche», en «Más», con tu horario (TuHorario.tsx).

import { useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

import { elAlmacen } from '@/almacen';
import { sumarDias, type ClaveDia } from '@/dominio/fechas';
import { cercaDeLaCama } from '@/dominio/loQueFalta';
import { cuentaParaLaDeuda, deudaDeSueno, ESTUDIOS_DE_LA_DEUDA, faltaDeLaNoche, juicioDeLaDeuda, MINIMOS, necesidadesPara, necesidadPropuesta, nochesDeLaDeuda, redondearDeuda, TOPES_DE_UNA_NOCHE, type Noche } from '@/dominio/sueno';
import { abrirEnMoss } from '@/lib/sitio';
import { plural, t } from '@/textos';
import { colores, letras } from '@/tema';
import { Icono } from '../comida/comunes';
import { duracion, useEstado } from '../comida/datos';
import { Aparatos } from '../perfil/Aparatos';
import { Aparece, ComoSeCalcula, Segmento } from '../tarjetas';
import { CartaDeSueno, ChipDeEjemplo, Crece, diaCorto, letraDe, Nota, Progreso, reloj, SN } from './comunes';
import { HojaDelHorario, resumenDelHorario } from './TuHorario';

const DIAS = 14;

/** Las horas como se dicen en la tarjeta, cortas: «4 h», «6 h 30»; menos de una hora, «30 min». */
function enHoras(minutos: number): string {
  const total = Math.round(minutos);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (!h) return t('fecha.minutos', { m });
  return m ? t('sueno.deuda.horasYMinutos', { h, m: String(m).padStart(2, '0') }) : t('fecha.horas', { h });
}

/** Lo que sumó o pagó cada noche: lo que faltó baja de la línea de lo que necesitas y lo que sobró sube. Pesan más las recientes. */
function Barras({ lista, necesidad, fin, primera, animar }: { lista: (Noche | null)[]; necesidad: number; fin: ClaveDia; primera: ClaveDia | null; animar: boolean }) {
  const [elegida, setElegida] = useState(DIAS - 1);
  const cuenta = cuentaParaLaDeuda;
  // Lo que entra en la deuda, con sus topes (faltaDeLaNoche): lo que sobra paga hasta una hora, y la barra se corta ahí.
  const difs = lista.map((n) => (n && cuenta(n) ? -faltaDeLaNoche(n, necesidad) : null));
  const arriba = Math.max(30, ...difs.filter((d): d is number => d != null && d > 0));
  const abajo = Math.max(30, ...difs.filter((d): d is number => d != null && d < 0).map((d) => -d));
  const ALTO = 88;
  const linea = Math.round(ALTO * Math.min(0.72, Math.max(0.22, arriba / (arriba + abajo))));
  const escala = Math.min(linea / arriba, (ALTO - linea) / abajo);
  const textoDe = (n: Noche | null, c: ClaveDia) => {
    const dia = diaCorto(c);
    if (!n) return `${dia} · ${t('sueno.graficos.sinDatos')}`;
    const total = Math.round(n.dormido + n.siestas);
    if (!cuenta(n)) return `${dia} · ${duracion(total)} · ${t('sueno.graficos.noCuenta')}`;
    const d = total - necesidad;
    // Dice que es esa noche, para que no se confunda con la deuda.
    const lectura = Math.abs(d) < 5 ? 'justo' : d < 0 ? 'menos' : 'mas';
    return t(`sueno.deuda.lectura.${lectura}`, { dia, dormido: duracion(total), t: duracion(Math.abs(d)) });
  };
  const claveDe = (i: number) => sumarDias(fin, i - DIAS + 1);
  return (
    <View>
      <View style={st.leyenda}>
        <View style={st.leyendaClave}><View style={[st.leyendaMarca, { backgroundColor: SN.azul }]} /><Text style={st.leyendaTexto}>{t('sueno.graficos.deMenos')}</Text></View>
        <View style={st.leyendaClave}><View style={[st.leyendaMarca, { backgroundColor: SN.verde }]} /><Text style={st.leyendaTexto}>{t('sueno.graficos.deMas')}</Text></View>
        <View style={st.leyendaClave}><View style={st.leyendaLinea} /><Text style={st.leyendaTexto}>{t('sueno.graficos.necesitas', { t: duracion(necesidad) })}</Text></View>
      </View>
      <View style={st.dd}>
        <View style={[st.ddMeta, { top: linea }]} pointerEvents="none" />
        {lista.map((n, i) => {
          const c = claveDe(i);
          const d = difs[i];
          // Antes de la primera noche no falta nada: todavía no estabas.
          const antes = d == null && !n && primera !== null && c < primera;
          // Anoche pesa entera y hace dos semanas casi nada (deudaDeSueno): la opacidad lo muestra.
          const opacidad = elegida === i ? 1 : 0.75 + 0.25 * ((i + 1) / DIAS);
          return (
            <Pressable key={c} onPress={() => setElegida(i)} style={st.ddCol} accessibilityRole="button" accessibilityLabel={textoDe(n, c)} accessibilityState={{ selected: elegida === i }}>
              <View style={st.ddZona}>
                {d == null ? (
                  !antes && <View style={[st.ddNada, { top: linea - 3 }]} />
                ) : d > 0 ? (
                  <Crece animar={animar} i={i} desde="abajo" style={[st.ddBarra, st.ddSobra, { bottom: ALTO - linea, height: Math.max(2, d * escala), opacity: opacidad }]} />
                ) : (
                  <Crece animar={animar} i={i} desde="arriba" style={[st.ddBarra, st.ddFalta, { top: linea, height: Math.max(2, -d * escala), opacity: opacidad }]} />
                )}
              </View>
              <Text style={[st.ddLetra, elegida === i && st.ddLetraElegida]} maxFontSizeMultiplier={1.2}>{letraDe(c)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Aparece key={elegida}>
        <Text style={st.lectura}>{textoDe(lista[elegida], claveDe(elegida))}</Text>
      </Aparece>
    </View>
  );
}

/**
 * La cuenta noche por noche (lo pediste el 17/11/2026), para compararla con otra app: de anoche para atrás, el día,
 * cuánto dormiste (con las siestas), la diferencia con lo que necesitas, cuánto pesa esa noche en una barrita y si
 * la estimó el teléfono o la midió un reloj o un anillo. La cuenta es la de la deuda (nochesDeLaDeuda).
 */
function NochePorNoche({ lista, necesidad, fin }: { lista: (Noche | null)[]; necesidad: number; fin: ClaveDia }) {
  const filas = nochesDeLaDeuda(lista, necesidad).map((f, i) => ({ ...f, clave: sumarDias(fin, i - DIAS + 1) })).reverse();
  const conTope = filas.some((f) => f.entra !== null && f.entra !== f.falta);
  const c = useWindowDimensions().width < 375 ? angostas : anchas;
  return (
    <View style={st.porNoche}>
      <Text style={st.h4}>{t('sueno.deuda.porNoche.titulo')}</Text>
      {/* «Pesa» va sobre la barra y lo de dónde sale: a 320 la barra sola no le deja lugar. */}
      <View style={[st.fila, c.fila]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {([['noche', c.dia], ['dormiste', c.dormiste], ['diferencia', c.diferencia], ['pesa', st.cabPesa]] as const).map(([k, col]) => (
          <Text key={k} style={[st.filaCab, col]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25}>{t(`sueno.deuda.porNoche.${k}`)}</Text>
        ))}
      </View>
      {filas.map((f) => {
        const fuente = !f.noche ? t('sueno.deuda.porNoche.sinDatos')
          : f.entra === null ? t('sueno.deuda.porNoche.noCuenta')
            : f.noche.moss ? t(`sueno.origen.${f.noche.moss.origen}`)
              : t(f.noche.aMano ? 'sueno.deuda.porNoche.aMano' : 'sueno.deuda.porNoche.medida');
        const justo = f.falta !== null && Math.abs(f.falta) < 5;
        // Con asterisco, la noche que pasó el tope: en la deuda entra menos de lo que faltó o sobró.
        const diferencia = f.falta === null ? '' : justo ? t('sueno.deuda.porNoche.justo') : `${f.falta > 0 ? '−' : '+'}${enHoras(Math.abs(f.falta))}${f.entra !== null && f.entra !== f.falta ? '*' : ''}`;
        const dicha = f.falta === null || f.dormido === null ? fuente
          : `${duracion(f.dormido)}, ${justo ? t('sueno.graficos.justo') : t(f.falta > 0 ? 'sueno.deuda.porNoche.menos' : 'sueno.deuda.porNoche.mas', { t: duracion(Math.abs(f.falta)) })}. ${fuente}`;
        return (
          <View key={f.clave} style={[st.fila, c.fila, st.filaDeNoche, f.entra === null && st.filaTenue]} accessible accessibilityLabel={`${diaCorto(f.clave)}. ${dicha}`}>
            {/* Cada celda en un renglón que se achica: con la letra más grande, ninguna se parte ni se corta. */}
            <Text style={[st.filaDia, c.dia]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25}>{diaCorto(f.clave)}</Text>
            <Text style={[st.filaValor, c.dormiste]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25}>{f.dormido === null ? '—' : enHoras(f.dormido)}</Text>
            <Text style={[st.filaValor, c.diferencia, f.entra !== null && !justo && (f.falta! > 0 ? st.deMenos : st.deMas)]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25}>{diferencia}</Text>
            <View style={st.colPesa}>{f.entra !== null && <View style={st.pesa}><View style={[st.pesaLlena, { width: `${Math.round(f.peso * 100)}%` }]} /></View>}</View>
            <Text style={[st.filaFuente, c.fuente, !!f.noche && f.entra !== null && !f.noche.moss && !f.noche.aMano && st.fuenteMedida]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25}>{fuente}</Text>
          </View>
        );
      })}
      {conTope && (
        <Text style={st.chica}>
          {t('sueno.deuda.porNoche.tope', { sobra: enHoras(TOPES_DE_UNA_NOCHE.sobra) })}
        </Text>
      )}
      <Text style={st.chica}>{t('sueno.deuda.porNoche.leyenda')}</Text>
    </View>
  );
}

/**
 * Esta noche, en «Más»: tu hora de acostarte, con qué se arma y un toque para elegir tu horario (TuHorario.tsx, 10/12/2026);
 * si se adelanta de a poco, cómo ir (no a menores), y si entrenaste tarde en Ascent, un rato tranquilo antes. Y la
 * última comida grande, 2 h antes de acostarte, o 3 con reflujo (cercaDeLaCama).
 */
function EstaNoche({ acostarse, ahora, reflujo, deAPoco, entrenaste, menor, hoy }: { acostarse: number | null; ahora: number; reflujo: boolean; deAPoco: boolean; entrenaste: boolean; menor: boolean; hoy: ClaveDia }) {
  const e = useEstado();
  const [hoja, setHoja] = useState(false);
  const aLaUna = (m: number) => (reloj(m).startsWith('01:') ? 'ALaUna' : '');
  const comida = acostarse === null ? 0 : acostarse - cercaDeLaCama(reflujo);
  return (
    <Aparece demora={100} style={st.esta}>
      <Text style={st.h4}>{t('sueno.estaNoche.titulo')}</Text>
      <Pressable onPress={() => setHoja(true)} style={({ pressed }) => [st.estaFila, pressed && st.apretado]} accessibilityRole="button">
        <View style={st.estaIco}><Icono nombre="moon" tam={14} color="#a8c8fa" /></View>
        <View style={st.estaTextos}>
          {/* De madrugada, la hora de acostarte ya pasó: se dice en pasado. */}
          <Text style={st.estaTitulo}>{acostarse === null ? t('sueno.tuHorario.titulo') : ahora >= acostarse ? t(`sueno.estaNoche.camaPaso${aLaUna(acostarse)}`, { hora: reloj(acostarse) }) : t('sueno.estaNoche.cama', { hora: reloj(acostarse) })}</Text>
          <Text style={st.estaTexto}>{resumenDelHorario(e.horarioDeSueno, e.despertador, hoy)}</Text>
          {deAPoco && !menor && <Aparece><Text style={st.estaTexto}>{t('sueno.tuHorario.deAPoco')}</Text></Aparece>}
          {entrenaste && <Aparece><Text style={st.estaTexto}>{t('recordatorios.despertar.entrenaste')}</Text></Aparece>}
          {/* Debajo y no al lado: a 320, al lado dejaba el texto en una columna de tres palabras. */}
          {acostarse !== null && <Aparece><Text style={st.tuHorario}>{t('sueno.tuHorario.titulo')}</Text></Aparece>}
        </View>
        <View style={st.estaFlecha}><Icono nombre="chevron.right" tam={11} peso="semibold" color={SN.tenue} /></View>
      </Pressable>
      {acostarse !== null && (
        <Aparece style={st.estaFila}>
          <View style={st.estaIco}><Icono nombre="fork.knife" tam={15} color="#a8c8fa" /></View>
          <View style={st.estaTextos}>
            <Text style={st.estaTitulo}>{t(`sueno.estaNoche.comida${aLaUna(comida)}`, { hora: reloj(comida) })}</Text>
            <Text style={st.estaTexto}>{t(reflujo ? 'sueno.estaNoche.comidaReflujo' : 'sueno.estaNoche.comidaTexto')}</Text>
          </View>
        </Aparece>
      )}
      {hoja && <HojaDelHorario menor={menor} alCerrar={() => setHoja(false)} />}
    </Aparece>
  );
}

/**
 * Lo que necesitas dormir, a la vista y con un toque para cambiarlo: el mismo ajuste de «Necesito dormir» de
 * Perfil › Avisos. Debajo, si tu historial da otra (necesidadPropuesta), Moss la propone en una línea: se usa
 * con un toque o se deja pasar.
 */
function LaNecesidad({ duermes, necesidad, edad, propuesta }: { duermes: number | null; necesidad: number; edad: number | undefined; propuesta: ReturnType<typeof necesidadPropuesta> }) {
  const reducido = useReducedMotion();
  const [abierta, setAbierta] = useState(false);
  const flecha = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(abierta ? '180deg' : '0deg', { duration: reducido ? 0 : 240 }) }] }));
  const necesitas = t('sueno.deuda.necesitas', { necesidad: enHoras(necesidad) });
  return (
    <>
      <View style={st.linea}>
        {duermes !== null && <Text style={st.lineaTexto}>{`${t('sueno.deuda.duermes', { duermes: enHoras(Math.round(duermes / 10) * 10) })} · `}</Text>}
        {edad === undefined ? <Text style={st.lineaTexto}>{necesitas}</Text> : (
          <Pressable onPress={() => setAbierta((a) => !a)} style={({ pressed }) => [st.necesitas, pressed && st.apretado]} hitSlop={10} accessibilityRole="button" accessibilityState={{ expanded: abierta }} accessibilityHint={t('sueno.deuda.cambiar')}>
            <Text style={[st.lineaTexto, st.enlace]}>{necesitas}</Text>
            <Animated.View style={flecha}><Icono nombre="chevron.down" tam={10} peso="semibold" /></Animated.View>
          </Pressable>
        )}
      </View>
      {abierta && edad !== undefined && (
        <Aparece style={st.editor}>
          <Segmento opciones={necesidadesPara(edad).map((m) => [m, enHoras(m)] as const)} elegida={necesidad} alElegir={(m) => elAlmacen().ponerNecesidad(m)} />
          <Text style={st.chica}>{t(edad < 18 ? 'perfil.avisos.necesitoTextoMenor' : 'perfil.avisos.necesitoTexto')}</Text>
        </Aparece>
      )}
      {propuesta !== null && (
        <Aparece style={st.propuesta}>
          <Text style={st.chica}>{t('sueno.deuda.propuesta', { rondan: enHoras(propuesta) })}</Text>
          <Pressable onPress={() => elAlmacen().ponerNecesidad(propuesta)} style={({ pressed }) => pressed && st.apretado} hitSlop={10} accessibilityRole="button">
            <Text style={[st.chica, st.enlace]}>{t('sueno.deuda.usar', { usar: enHoras(propuesta) })}</Text>
          </Pressable>
        </Aparece>
      )}
    </>
  );
}

/** «Cómo se calcula» de la deuda (galería 70, aprobada el 2/12/2026): qué suma y qué resta, un ejemplo, los estudios con su enlace y qué tan precisa es. */
function ExplicaLaDeuda({ conTelefono }: { conTelefono: boolean }) {
  return (
    <View style={st.explica}>
      <Text style={st.como}>{t('sueno.deudaComo.que')}</Text>
      <Text style={[st.como, st.ejemplo]}>{t('sueno.deudaComo.ejemplo')}</Text>
      <Text style={st.como}>{t('sueno.deudaComo.pesan')}</Text>
      <Text style={st.como}>{t('sueno.deudaComo.detalles')}</Text>
      <Text style={st.explicaTitulo} accessibilityRole="header">{t('sueno.deudaComo.base')}</Text>
      <View>
        {ESTUDIOS_DE_LA_DEUDA.map(({ clave, url }, i) => (
          <Pressable key={clave} onPress={() => abrirEnMoss(url)} style={({ pressed }) => [st.estudio, i > 0 && st.estudioConLinea, pressed && st.apretado]} accessibilityRole="link">
            <Text style={st.estudioDice}>{t(`sueno.deudaComo.estudios.${clave}.dice`)}</Text>
            <View style={st.estudioQuien}>
              <Text style={st.estudioQuienTexto}>{t(`sueno.deudaComo.estudios.${clave}.quien`)}</Text>
              <Icono nombre="arrow.up.right" tam={10} peso="semibold" />
            </View>
          </Pressable>
        ))}
      </View>
      <Text style={st.explicaTitulo} accessibilityRole="header">{t('sueno.deudaComo.precisa')}</Text>
      <Text style={st.como}>{t('sueno.deudaComo.precisaTexto')}</Text>
      {conTelefono && <Text style={st.como}>{t('sueno.deuda.comoConTelefono')}</Text>}
    </View>
  );
}

export function LaDeuda({ noches, hoy, clave, necesidad, edad, conNoches, muestra, acostarse, ahora, deAPoco, entrenaste, musculo, reflujo, animar }: {
  /** Las noches de verdad (sin las de ejemplo). */
  noches: Noche[];
  hoy: ClaveDia; clave: ClaveDia; necesidad: number;
  /** Para lo que se puede elegir en «Necesitas» y lo que Moss propone; sin cuestionario, no se cambia acá. */
  edad: number | undefined;
  conNoches: boolean;
  /** Sin noches, las de ejemplo de las dos semanas. */
  muestra: (Noche | null)[];
  /** A qué hora acostarte esta noche (horasDeSueno, en minutos desde las 18); sin noches ni horario, null. */
  acostarse: number | null;
  /** Ahora, en minutos desde las 18 de hoy, como `acostarse`. */
  ahora: number;
  /** Con tu horario, si esta noche se adelanta de a poco (horasDeSueno). */
  deAPoco: boolean;
  /** Si tu sesión de Ascent de hoy terminó a menos de 2 h de acostarte (entrenasteCercaDeLaCama). */
  entrenaste: boolean;
  /** Bajando de peso y durmiendo poco: dormir más puede ayudarte a cuidar tu músculo (dormirParaElMusculo). */
  musculo: boolean;
  /** Con reflujo marcado en Cuidados, la última comida va tres horas antes. */
  reflujo: boolean;
  animar: boolean;
}) {
  const reducido = useReducedMotion();
  const [abierta, setAbierta] = useState(false);
  const [como, setComo] = useState(false);
  const [aparatos, setAparatos] = useState(false);
  const lista = conNoches ? ultimasDe(noches, clave) : muestra;
  const fin = conNoches ? clave : hoy;
  const d = deudaDeSueno(lista, necesidad);
  const seguras = lista.filter(cuentaParaLaDeuda).length;
  const hay = lista.filter(Boolean).length;
  // A la media hora: media hora de diferencia en lo que necesitas la cambia en más de 3 horas.
  const redondeada = d ? redondearDeuda(d.minutos) : 0;
  const juicio = d ? juicioDeLaDeuda(d) : null;
  const menor = edad !== undefined && edad < 18;
  // Sin un reloj ni un anillo en las dos semanas, las noches las estimó Moss con el teléfono.
  const conTelefono = conNoches && lista.some((n) => n?.moss) && !lista.some((n) => n && !n.moss && !n.aMano && (n.fuente.tipo === 'reloj' || n.fuente.tipo === 'otra'));
  const propuesta = conNoches && edad !== undefined ? necesidadPropuesta(noches, hoy, edad, necesidad) : null;
  const flecha = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(abierta ? '180deg' : '0deg', { duration: reducido ? 0 : 300 }) }] }));
  const primera = noches.length ? noches.reduce((a, n) => (n.clave < a ? n.clave : a), noches[0].clave) : null;
  return (
    <CartaDeSueno titulo={t('sueno.deuda.titulo')} derecha={conNoches ? undefined : <ChipDeEjemplo />}>
      <View style={!conNoches && st.muestra}>
        {d && juicio ? (
          <>
            <View style={st.cifraFila} accessible accessibilityLabel={juicio === 'sinDeuda' ? t('sueno.deuda.juicio.sinDeuda') : `${enHoras(redondeada)}, ${t(`sueno.deuda.juicio.${juicio}`)}`}>
              {/* «Sin deuda», con su tilde verde, como en la galería. */}
              {juicio === 'sinDeuda' && <View style={st.tilde}><Icono nombre="checkmark" tam={13} color="#0b2a26" peso="bold" /></View>}
              <Text style={st.cifra}>{juicio === 'sinDeuda' ? t('sueno.deuda.juicio.sinDeuda') : enHoras(redondeada)}</Text>
              {juicio !== 'sinDeuda' && <Text style={[st.pastilla, st[`pastilla_${juicio}`]]}>{t(`sueno.deuda.juicio.${juicio}`)}</Text>}
            </View>
            {conNoches && clave === hoy && <Text style={st.bajo}>{t('sueno.deuda.bajo')}</Text>}
          </>
        ) : (
          <>
            {/* Con pocas noches: cuántas faltan, en vez de un número que todavía no se puede saber. */}
            <View style={st.faltanFila}>
              <Text style={st.faltan}>{plural('sueno.vacio.faltan', MINIMOS.deuda - seguras)}</Text>
              <Text style={st.paraSaber}>{t('sueno.vacio.paraSaber')}</Text>
            </View>
            <Progreso hay={conNoches ? seguras : 0} minimo={MINIMOS.deuda} texto={t('sueno.vacio.deuda', { minimo: MINIMOS.deuda }) + (conNoches && hay > seguras ? ` ${t('sueno.pocoSegurasNoCuentan')}` : '')} />
          </>
        )}
        {(d || conNoches) && <LaNecesidad duermes={d ? d.duermes : null} necesidad={necesidad} edad={conNoches ? edad : undefined} propuesta={propuesta} />}
        {musculo && <Aparece><Text style={[st.chica, st.musculo]}>{t('sueno.deuda.musculo')}</Text></Aparece>}
      </View>
      {conTelefono && (
        <Aparece>
          <Pressable onPress={() => setAparatos(true)} style={({ pressed }) => [st.telefono, pressed && st.apretado]} hitSlop={6} accessibilityRole="button">
            <Text style={[st.chica, st.telefonoTexto]}>{t('sueno.deuda.conTelefono')}</Text>
            <Icono nombre="chevron.right" tam={11} peso="semibold" color={SN.tenue} />
          </Pressable>
        </Aparece>
      )}
      <Pressable onPress={() => setAbierta((a) => !a)} style={({ pressed }) => [st.ver, pressed && st.apretado]} hitSlop={8} accessibilityRole="button" accessibilityState={{ expanded: abierta }}>
        <Text style={st.verTexto}>{t(abierta ? 'sueno.deudaVer.menos' : 'sueno.deudaVer.mas')}</Text>
        <Animated.View style={flecha}><Icono nombre="chevron.down" tam={12} peso="semibold" /></Animated.View>
      </Pressable>
      {abierta && (
        <Aparece style={st.mas}>
          <View style={!conNoches && st.muestra}>
            <Barras lista={lista} necesidad={necesidad} fin={fin} primera={conNoches ? primera : null} animar={animar} />
          </View>
          {conNoches && <NochePorNoche lista={lista} necesidad={necesidad} fin={fin} />}
          {d && conNoches && <Nota>{`${t('sueno.deudaNoches', { n: d.noches, de: d.de })}.`}</Nota>}
          {conNoches && clave === hoy && <EstaNoche acostarse={acostarse} ahora={ahora} reflujo={reflujo} deAPoco={deAPoco} entrenaste={entrenaste} menor={menor} hoy={hoy} />}
          {d && conNoches && (
            <ComoSeCalcula abierto={como} alTocar={() => setComo((x) => !x)}>
              <ExplicaLaDeuda conTelefono={conTelefono} />
            </ComoSeCalcula>
          )}
        </Aparece>
      )}
      {/* Perfil › Aparatos, sin salir de Sueño: qué llega de un reloj o un anillo. */}
      {aparatos && <Aparatos alCerrar={() => setAparatos(false)} />}
    </CartaDeSueno>
  );
}

/** Las dos semanas que terminan en `clave`. */
function ultimasDe(noches: Noche[], clave: ClaveDia): (Noche | null)[] {
  const porClave = new Map(noches.map((n) => [n.clave, n]));
  return Array.from({ length: DIAS }, (_, i) => porClave.get(sumarDias(clave, i - DIAS + 1)) ?? null);
}

const st = StyleSheet.create({
  muestra: { opacity: 0.84 },
  cifraFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cifra: { flexShrink: 1, flexGrow: 1, fontFamily: letras.numero, fontSize: 34, letterSpacing: -0.5, color: colores.cifra, fontVariant: ['tabular-nums'] },
  bajo: { marginTop: -2, fontFamily: letras.texto, fontSize: 13, lineHeight: 17, color: SN.tenue },
  tilde: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: SN.verdeClaro },
  pastilla: { overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 6.5, borderRadius: 999, fontFamily: letras.textoMedio, fontSize: 12.5, lineHeight: 14, letterSpacing: 0.3 },
  pastilla_baja: { color: '#b9d6fb', backgroundColor: 'rgba(120, 170, 240, 0.18)' },
  pastilla_media: { color: colores.oroClaro, backgroundColor: 'rgba(232, 196, 106, 0.15)' },
  pastilla_alta: { color: '#f3bf9f', backgroundColor: 'rgba(239, 176, 140, 0.16)' },
  faltanFila: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8, rowGap: 2 },
  faltan: { fontFamily: letras.numero, fontSize: 32, letterSpacing: -0.5, color: colores.cifra },
  paraSaber: { fontFamily: letras.texto, fontSize: 13, color: 'rgba(239, 230, 207, 0.58)' },
  linea: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 6 },
  lineaTexto: { fontFamily: letras.texto, fontSize: 14, lineHeight: 20, color: 'rgba(239, 230, 207, 0.86)', fontVariant: ['tabular-nums'] },
  necesitas: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  enlace: { color: colores.oroClaro },
  editor: { gap: 8, marginTop: 8 },
  chica: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: SN.tenue },
  propuesta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, marginTop: 4 },
  musculo: { marginTop: 8 },
  telefono: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  telefonoTexto: { flexShrink: 1 },
  ver: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: 4 },
  verTexto: { fontFamily: letras.texto, fontSize: 13, color: colores.oroClaro },
  apretado: { opacity: 0.6 },
  mas: { gap: 10 },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 4, marginTop: 12 },
  leyendaClave: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  leyendaMarca: { width: 10, height: 10, borderRadius: 3 },
  leyendaLinea: { width: 14, height: 1, backgroundColor: 'rgba(239, 230, 207, 0.72)' },
  leyendaTexto: { fontFamily: letras.texto, fontSize: 11.5, color: SN.texto },
  dd: { flexDirection: 'row', marginTop: 8 },
  ddMeta: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(239, 230, 207, 0.62)' },
  ddCol: { flex: 1, alignItems: 'center', gap: 5 },
  ddZona: { width: '100%', height: 88, alignItems: 'center' },
  ddBarra: { position: 'absolute', width: 13 },
  ddSobra: { backgroundColor: SN.verde, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  ddFalta: { backgroundColor: SN.azul, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  ddNada: { position: 'absolute', width: 6, height: 6, borderRadius: 3, borderWidth: 1, borderColor: 'rgba(196, 212, 246, 0.6)' },
  ddLetra: { fontFamily: letras.texto, fontSize: 9.5, color: SN.tenue },
  ddLetraElegida: { color: colores.pergamino },
  lectura: { minHeight: 18, marginTop: 8, fontFamily: letras.texto, fontSize: 12.5, lineHeight: 17.5, color: colores.pergamino, fontVariant: ['tabular-nums'] },
  porNoche: { gap: 6, marginTop: 4, paddingTop: 12, borderTopWidth: 1, borderColor: SN.linea },
  fila: { flexDirection: 'row', alignItems: 'center' },
  filaDeNoche: { paddingVertical: 5, borderTopWidth: 1, borderColor: 'rgba(150, 178, 240, 0.08)' },
  filaTenue: { opacity: 0.5 },
  filaCab: { fontFamily: letras.texto, fontSize: 10, lineHeight: 12, letterSpacing: 0.3, color: SN.tenue },
  filaDia: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 15, color: SN.texto },
  filaValor: { fontFamily: letras.numero, fontSize: 12.5, lineHeight: 15, color: colores.pergamino, fontVariant: ['tabular-nums'] },
  filaFuente: { fontFamily: letras.texto, fontSize: 10.5, lineHeight: 15, textAlign: 'right', color: SN.tenue },
  fuenteMedida: { color: '#b9d6fb' },
  deMenos: { color: '#a9c0fa' },
  deMas: { color: SN.verdeClaro },
  colPesa: { flex: 1, minWidth: 20 },
  cabPesa: { flex: 1 },
  pesa: { height: 5, borderRadius: 2.5, overflow: 'hidden', backgroundColor: 'rgba(150, 178, 240, 0.12)' },
  pesaLlena: { height: 5, borderRadius: 2.5, backgroundColor: '#a8c8fa' },
  esta: { gap: 10, marginTop: 4, paddingVertical: 13, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(143, 211, 232, 0.14)', backgroundColor: 'rgba(107, 143, 240, 0.08)' },
  h4: { fontFamily: letras.texto, fontSize: 9.5, letterSpacing: 1.5, textTransform: 'uppercase', color: SN.texto },
  estaFila: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  estaIco: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(143, 211, 232, 0.12)' },
  estaTextos: { flex: 1, gap: 3 },
  estaTitulo: { fontFamily: letras.textoMedio, fontSize: 15, lineHeight: 19, color: colores.pergamino },
  estaTexto: { fontFamily: letras.textoLiviano, fontSize: 13, lineHeight: 19, color: 'rgba(239, 230, 207, 0.78)' },
  tuHorario: { marginTop: 2, fontFamily: letras.texto, fontSize: 12.5, color: colores.oroClaro },
  estaFlecha: { alignSelf: 'center' },
  como: { fontFamily: letras.textoLiviano, fontSize: 13.5, lineHeight: 20, color: SN.texto },
  explica: { gap: 10 },
  ejemplo: { overflow: 'hidden', paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(150, 178, 240, 0.07)', color: colores.pergamino },
  explicaTitulo: { marginTop: 6, fontFamily: letras.texto, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: SN.tenue },
  estudio: { gap: 3, minHeight: 44, paddingVertical: 8 },
  estudioConLinea: { borderTopWidth: 1, borderColor: 'rgba(150, 178, 240, 0.09)' },
  estudioDice: { fontFamily: letras.texto, fontSize: 13.5, lineHeight: 19, color: colores.pergamino },
  estudioQuien: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  estudioQuienTexto: { fontFamily: letras.texto, fontSize: 12.5, lineHeight: 16, color: colores.oroClaro },
});

// Las columnas de «Noche por noche»: las de siempre desde 375. Más angosto no entraban (a 320 la fila pedía 292 de 250):
// ahí van justas para «Wed 28», «10 h 30», «on target» y «Not counted», y lo que sobra es para la barra.
const anchas = StyleSheet.create({ fila: { gap: 8 }, dia: { width: 48 }, dormiste: { width: 52 }, diferencia: { width: 62 }, fuente: { width: 68 } });
const angostas = StyleSheet.create({ fila: { gap: 6 }, dia: { width: 46 }, dormiste: { width: 44 }, diferencia: { width: 54 }, fuente: { width: 60 } });
