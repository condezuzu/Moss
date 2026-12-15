// El editor de un hábito (spec/plan.md, etapa 9): sin listas, se abre manteniendo apretada su
// estrella o con el «+» de Hábitos. El nombre, el ícono, los días y cómo se cumple: a mano, solo con
// Salud (pasos, sueño, agua, atención plena), solo con la comida o, vinculada, solo con Ascent. Un día que
// cambia de cantidad pasa a otra constelación.

import * as Haptics from 'expo-haptics';
import type { SFSymbol } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type AccessibilityActionEvent } from 'react-native';

import { elAlmacen } from '@/almacen';
import { useAscent } from '@/almacen/ascent';
import type { AvisoDeHabito, Cuando, Evento } from '@/dominio/avisos';
import { ML_POR_ONZA_LIQUIDA } from '@/dominio/cantidades';
import { pedirPermisoDeAvisos } from '@/recordatorios/programar';
import type { DiaSemana } from '@/dominio/fechas';
import { cantidadesPorDia, fuenteDeComida, metaDeComida, metaEscrita, metaParaEscribir, type DatoDeSalud, type Fuente, type Habito, type MetaDeComida } from '@/dominio/habitos';
import { catalogo } from '@/datos/catalogo';
import { CON_ASCENT } from '@/lib/banderas';
import { idioma, t } from '@/textos';
import { colores, letras } from '@/tema';
import { decimal } from '@/comida/porciones';
import { anunciar } from '../anuncio';
import { Boton, Icono, Pastilla } from '../comida/comunes';
import { numero, sistemaDe, useEstado } from '../comida/datos';
import { avisar } from '../comida/registro';
import { HojaModal } from '../HojaModal';
import { BotonDePaso } from '../paso';
import { Aparece, Dias, EtiquetaDeGrupo, Parrafo, Segmento } from '../tarjetas';
import { tecladoDeNumeros } from '../teclado';

export const ICONOS = [
  'star', 'figure.walk', 'figure.run', 'dumbbell', 'bicycle', 'figure.mind.and.body', 'moon', 'bed.double', 'book', 'pencil', 'drop', 'cup.and.saucer',
  'fork.knife', 'leaf', 'heart', 'brain.head.profile', 'pills', 'sun.max', 'music.note', 'paintbrush', 'graduationcap', 'phone.down', 'pawprint', 'house',
] as const satisfies readonly SFSymbol[];
/** Cómo se llama cada ícono para VoiceOver: el nombre del símbolo es en inglés («figure.walk»). */
const NOMBRE_DEL_ICONO = {
  star: 'estrella', 'figure.walk': 'caminar', 'figure.run': 'correr', dumbbell: 'pesas', bicycle: 'bicicleta', 'figure.mind.and.body': 'meditar',
  moon: 'luna', 'bed.double': 'cama', book: 'libro', pencil: 'lapiz', drop: 'agua', 'cup.and.saucer': 'taza',
  'fork.knife': 'comida', leaf: 'hoja', heart: 'corazon', 'brain.head.profile': 'mente', pills: 'pastillas', 'sun.max': 'sol',
  'music.note': 'musica', paintbrush: 'pincel', graduationcap: 'estudio', 'phone.down': 'sinTelefono', pawprint: 'mascota', house: 'casa',
} as const satisfies Record<(typeof ICONOS)[number], string>;

/** Las metas que se ofrecen de cada dato de Salud: pasos, minutos de sueño, ml de agua y minutos de atención plena. */
export const METAS: Record<Exclude<DatoDeSalud, 'acostarse'>, readonly number[]> = {
  pasos: [4000, 6000, 8000, 10000, 12000],
  sueno: [360, 420, 480],
  agua: [1500, 2000, 2500, 3000],
  mindfulness: [5, 10, 15, 20],
};
/** Cada cuánto de la meta es una unidad de la que se escribe: el sueño en horas y el agua en litros, como se muestran. */
const ESCRITA_EN: Record<keyof typeof METAS, number> = { pasos: 1, sueno: 60, agua: 1000, mindfulness: 1 };
/** Cómo se escribe otra meta: con el sistema imperial, el agua en fl oz enteras, como las opciones (64 eran 64 L). */
function escritaEn(dato: keyof typeof METAS, imperial: boolean) {
  const onzas = dato === 'agua' && imperial;
  return { cada: onzas ? ML_POR_ONZA_LIQUIDA : ESCRITA_EN[dato], entera: onzas || ESCRITA_EN[dato] === 1 };
}
/** La meta de lo escrito en «Otra meta», o null si no es un número. Vacío vuelve a la del medio: si no, quedaba lo último que se borró («1 pasos»). */
export function metaDeLoEscrito(texto: string, dato: keyof typeof METAS, imperial: boolean): number | null {
  if (!texto.trim()) return METAS[dato][Math.floor(METAS[dato].length / 2)];
  const { cada, entera } = escritaEn(dato, imperial);
  const n = metaEscrita(texto, idioma(), entera);
  return n !== null && n > 0 ? Math.max(1, Math.round(n * cada)) : null;
}
/** Una meta en «Otra meta»; las de las opciones, vacío. Sin separar los miles: «9.000» se volvía a leer como 9 (metaParaEscribir). */
export function loEscritoDe(meta: number, dato: keyof typeof METAS, imperial: boolean): string {
  if (METAS[dato].includes(meta)) return '';
  const { cada, entera } = escritaEn(dato, imperial);
  return metaParaEscribir(entera ? Math.round(meta / cada) : meta / cada, idioma());
}
const ICONO_DE_SALUD: Record<keyof typeof METAS, SFSymbol> = { pasos: 'figure.walk', sueno: 'moon', agua: 'drop', mindfulness: 'figure.mind.and.body' };
const ICONO_DE_COMIDA = { proteina: 'fork.knife', macros: 'chart.pie', registrar: 'list.bullet', calorias: 'flame' } as const satisfies Record<MetaDeComida, SFSymbol>;
/** Los de comida que se ofrecen. «Registrar todas las comidas» volvió el 2/12/2026. */
const DE_COMIDA: readonly MetaDeComida[] = ['proteina', 'macros', 'registrar', 'calorias'];
const TODOS: DiaSemana[] = [0, 1, 2, 3, 4, 5, 6];
export const MAS_ESTRELLAS = Math.max(...catalogo.map((c) => c.estrellas.length));

/** Lo que dice la meta de un dato de Salud: «8.000 pasos», «Dormir 7 h», «Agua 2 L» (con el sistema imperial, «Agua 68 fl oz»). */
export function textoDeMeta(dato: keyof typeof METAS, meta: number, imperial = sistemaDe(elAlmacen().estado()) === 'imperial'): string {
  if (dato === 'pasos') return t('habitos.metas.pasos', { n: numero(meta) });
  if (dato === 'sueno') return t('habitos.metas.sueno', { n: decimal(meta / 60, idioma()) });
  if (dato === 'agua' && imperial) return t('habitos.metas.aguaOnzas', { n: numero(Math.round(meta / ML_POR_ONZA_LIQUIDA)) });
  if (dato === 'agua') return t('habitos.metas.agua', { n: decimal(meta / 1000, idioma()) });
  return t('habitos.metas.mindfulness', { n: meta });
}

/** El nombre que se propone para un hábito automático; a mano, ninguno. */
export function nombreDe(f: Fuente): string | null {
  if (f.tipo === 'salud' && f.dato !== 'acostarse') return textoDeMeta(f.dato, f.meta);
  if (f.tipo === 'comida') return t(`habitos.comidas.${metaDeComida(f)}`);
  if (f.tipo === 'ascent') return t('habitos.entrenar');
  return null;
}
/** Si es el nombre propuesto, el que sigue a la meta. El del agua, en litros o en fl oz: hasta el 14/12/2026 se llamaba en litros también con el sistema imperial. */
export function esElPropuesto(nombre: string, f: Fuente): boolean {
  if (f.tipo === 'salud' && f.dato === 'agua') return nombre === textoDeMeta('agua', f.meta, false) || nombre === textoDeMeta('agua', f.meta, true);
  return nombre === nombreDe(f);
}

type Como = 'manual' | 'salud' | 'comida' | 'ascent';

export function EditorDeHabito({ id, alCerrar }: { id: string | null; alCerrar: () => void }) {
  const e = useEstado();
  const original = id ? (e.habitos.find((h) => h.id === id) ?? null) : null;
  const [nombre, setNombre] = useState(original?.nombre ?? '');
  const [icono, setIcono] = useState<string>(original?.icono ?? 'star');
  const [dias, setDias] = useState<DiaSemana[]>(original?.dias ?? TODOS);
  const ascent = useAscent();
  // El gimnasio de Ascent sin el vínculo es un hábito más, a mano: el editor ya lo muestra así, y así se guarda.
  const sinAscent = ascent.listo && !ascent.vinculo.vinculada;
  const conAscent = CON_ASCENT && ascent.vinculo.vinculada;
  const [fuente, setFuente] = useState<Fuente>(original ? (original.fuente.tipo === 'ascent' && sinAscent ? { tipo: 'manual' } : original.fuente) : { tipo: 'manual' });
  // Mientras el nombre sea el propuesto, sigue a la meta que se elige.
  const [nombrePropio, setNombrePropio] = useState(!!original && !esElPropuesto(original.nombre, original.fuente));
  const guardado = original ? e.avisos.habitos?.find((a) => a.habito === original.id) : undefined;
  const [aviso, setAviso] = useState<Omit<AvisoDeHabito, 'habito'> | null>(guardado ? { cuando: guardado.cuando, dias: guardado.dias, ...(guardado.mensaje ? { mensaje: guardado.mensaje } : {}) } : null);
  const [sinPermiso, setSinPermiso] = useState(false);
  const como: Como = fuente.tipo;

  const cambiarFuente = (f: Fuente, iconoSugerido?: SFSymbol) => {
    setFuente(f);
    if (!nombrePropio) setNombre(nombreDe(f) ?? '');
    if (iconoSugerido && (!original || icono === 'star')) setIcono(iconoSugerido);
  };
  const elegirComo = (c: Como) => {
    if (c === como) return;
    if (c === 'manual') cambiarFuente({ tipo: 'manual' });
    else if (c === 'salud') cambiarFuente({ tipo: 'salud', dato: 'pasos', meta: 8000 }, 'figure.walk');
    else if (c === 'comida') cambiarFuente({ tipo: 'comida', meta: 'proteina' }, 'fork.knife');
    else {
      cambiarFuente({ tipo: 'ascent' }, 'dumbbell');
      // Con el descanso que cuenta (cuentaComoEntreno), toca todos los días: quien entrena sin días fijos no los elige.
      setDias(TODOS);
    }
  };
  const nombreFinal = nombre.trim() || nombreDe(fuente) || '';
  const valido = nombreFinal.length > 0 && nombreFinal.length <= 80 && dias.length > 0;
  // Con algo cambiado, cerrarla (bajarla, tocar afuera o la cruz) pregunta antes de descartarlo.
  const firma = JSON.stringify([nombre.trim(), icono, [...dias].sort(), fuente, aviso && { ...aviso, dias: [...aviso.dias].sort(), mensaje: aviso.mensaje?.trim() || undefined }]);
  const [inicial] = useState(firma);
  const hayCambios = firma !== inicial;

  const guardar = () => {
    if (!valido) return;
    // Cada hábito del día es una estrella: más que la constelación más grande no tienen dónde ir.
    const otros = cantidadesPorDia(e.habitos.filter((x) => x.id !== original?.id), e.hoy);
    if (dias.some((d) => otros[d] >= MAS_ESTRELLAS && !original?.dias.includes(d))) {
      avisar(t('habitos.demasiados', { n: MAS_ESTRELLAS }));
      return;
    }
    const datos = { nombre: nombreFinal, icono, dias: [...dias].sort(), fuente };
    let habito = original?.id;
    if (original) elAlmacen().ponerHabito({ ...original, ...datos });
    else habito = elAlmacen().crearHabito(datos).id;
    // Los días del aviso que el hábito ya no tiene se van; sin ninguno, son todos los del hábito.
    const diasDelAviso = aviso ? aviso.dias.filter((d) => dias.includes(d)) : [];
    const mensaje = aviso?.mensaje?.trim();
    if (habito && (aviso || guardado)) elAlmacen().ponerAvisoDeHabito(habito, aviso ? { cuando: aviso.cuando, dias: diasDelAviso, ...(mensaje ? { mensaje } : {}) } : null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    avisar(t('habitos.guardado', { habito: nombreFinal }));
    alCerrar();
  };
  const activos = e.habitos.filter((x) => !x.hasta || x.hasta >= e.hoy).length;
  const archivar = () => {
    if (!original) return;
    // Menos de 3 no arman constelación.
    if (activos <= 3) {
      avisar(t('habitos.minimo'));
      return;
    }
    elAlmacen().archivarHabito(original.id);
    // Deshacer lo devuelve como estaba, desde el día en que empezó.
    avisar(t('habitos.archivado', { habito: original.nombre }), () => elAlmacen().ponerHabito(original));
    alCerrar();
  };

  return (
    <HojaModal
      abierta
      titulo={original ? t('habitos.editar') : t('habitos.nuevo')}
      alCerrar={alCerrar}
      sinGuardar={hayCambios}
      pie={(
        <>
          <Boton tipo="principal" texto={t('habitos.guardar')} alTocar={guardar} desactivado={!valido} />
          {original && <Boton tipo="quitar" texto={t('habitos.archivar')} alTocar={archivar} />}
        </>
      )}
    >
      <EtiquetaDeGrupo>{t('habitos.nombre')}</EtiquetaDeGrupo>
      <TextInput
        value={nombre}
        onChangeText={(x) => {
          setNombre(x);
          setNombrePropio(x.trim().length > 0);
        }}
        placeholder={nombreDe(fuente) ?? t('habitos.nombreEjemplo')}
        placeholderTextColor="rgba(239, 230, 207, 0.35)"
        maxLength={80}
        selectionColor={colores.oro}
        style={st.campo}
        returnKeyType="done"
        accessibilityLabel={t('habitos.nombre')}
      />

      <EtiquetaDeGrupo>{t('habitos.como')}</EtiquetaDeGrupo>
      <Segmento<Como>
        opciones={[['manual', t('habitos.aMano')], ['salud', t('habitos.conSalud')], ['comida', t('habitos.conComida')], ...(conAscent || como === 'ascent' ? [['ascent', t('habitos.conAscent')] as const] : [])]}
        elegida={como}
        alElegir={elegirComo}
      />
      <Parrafo chico>{t(`habitos.${como}Texto`)}</Parrafo>
      {fuente.tipo === 'manual' && (
        <Aparece key="manual" style={st.opciones}>
          <Pastilla texto={t('habitos.noche')} elegida={!!fuente.noche} alTocar={() => setFuente(fuente.noche ? { tipo: 'manual' } : { tipo: 'manual', noche: true })} />
          {fuente.noche && <Parrafo chico>{t('habitos.nocheTexto')}</Parrafo>}
        </Aparece>
      )}
      {fuente.tipo === 'salud' && fuente.dato !== 'acostarse' && (
        <Aparece key="salud" style={st.opciones}>
          <View style={st.fila}>
            {(Object.keys(METAS) as (keyof typeof METAS)[]).map((dato) => (
              <Pastilla
                key={dato}
                texto={t(`habitos.datos.${dato}`)}
                elegida={fuente.dato === dato}
                alTocar={() => cambiarFuente({ tipo: 'salud', dato, meta: METAS[dato][Math.floor(METAS[dato].length / 2)] }, ICONO_DE_SALUD[dato])}
              />
            ))}
          </View>
          <View style={st.fila}>
            {METAS[fuente.dato].map((meta) => (
              <Pastilla key={meta} texto={textoDeMeta(fuente.dato as keyof typeof METAS, meta)} elegida={fuente.meta === meta} alTocar={() => cambiarFuente({ ...fuente, meta })} />
            ))}
          </View>
          <MetaPropia key={fuente.dato} dato={fuente.dato} meta={fuente.meta} alCambiar={(meta) => cambiarFuente({ ...fuente, meta })} />
        </Aparece>
      )}
      {fuente.tipo === 'comida' && (
        <Aparece key="comida" style={st.opciones}>
          {DE_COMIDA.map((meta) => (
            <Pastilla key={meta} texto={t(`habitos.comidas.${meta}`)} elegida={metaDeComida(fuente) === meta} alTocar={() => cambiarFuente(fuenteDeComida(meta), ICONO_DE_COMIDA[meta])} />
          ))}
        </Aparece>
      )}

      <EtiquetaDeGrupo>{t('habitos.dias')}</EtiquetaDeGrupo>
      <Dias elegidos={dias} alTocar={(d) => setDias((antes) => (antes.includes(d) ? antes.filter((x) => x !== d) : [...antes, d]))} />
      <Parrafo chico>{t('habitos.cambiaLaConstelacion')}</Parrafo>

      <EditorDeAviso
        aviso={aviso}
        dias={dias}
        nombre={nombreFinal}
        sinPermiso={sinPermiso}
        alCambiar={(nuevo) => {
          // El primer aviso pide permiso; sin permiso queda elegido, y se dice cómo darlo.
          if (nuevo && !aviso) pedirPermisoDeAvisos().then((ok) => setSinPermiso(!ok)).catch(() => setSinPermiso(true));
          setAviso(nuevo);
        }}
      />

      <EtiquetaDeGrupo>{t('habitos.icono')}</EtiquetaDeGrupo>
      <View style={st.iconos} accessibilityRole="radiogroup">
        {ICONOS.map((x) => (
          <Pressable
            key={x}
            onPress={() => {
              if (icono !== x) Haptics.selectionAsync().catch(() => {});
              setIcono(x);
            }}
            style={({ pressed }) => [st.icono, icono === x && st.iconoElegido, pressed && icono !== x && st.apretado]}
            accessibilityRole="radio"
            accessibilityState={{ selected: icono === x }}
            accessibilityLabel={t(`habitos.iconos.${NOMBRE_DEL_ICONO[x]}`)}
          >
            <Icono nombre={x} tam={19} color={icono === x ? colores.oroClaro : 'rgba(239, 230, 207, 0.7)'} />
          </Pressable>
        ))}
      </View>
      {original ? <Parrafo chico>{t('habitos.archivarTexto')}</Parrafo> : <Text style={st.nota}>{t('habitos.mantener')}</Text>}
    </HojaModal>
  );
}

const CUANDO_DE_FABRICA: Record<Cuando['tipo'], Cuando> = {
  hora: { tipo: 'hora', minutos: 9 * 60 },
  despertar: { tipo: 'despertar', despues: 15 },
  dormir: { tipo: 'dormir', antes: 30 },
  evento: { tipo: 'evento', evento: 'almuerzo', despues: 0 },
};
const EVENTOS: readonly Exclude<Evento, 'entrenamiento'>[] = ['desayuno', 'almuerzo', 'merienda', 'cena'];
const SEMANA: readonly DiaSemana[] = [1, 2, 3, 4, 5, 6, 0];
/** Cada cuánto se mueve la hora de un aviso, en minutos. */
const PASO_DE_LA_HORA = 15;
const hhmm = (minutos: number) => `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(minutos % 60).padStart(2, '0')}`;

/**
 * El aviso de un hábito (lo pediste el 22/10): a una hora, al despertar, antes de dormir o después de
 * comer, con los minutos, los días del hábito que elijas y tu mensaje (src/dominio/avisos.ts).
 */
function EditorDeAviso({ aviso, dias, nombre, sinPermiso, alCambiar }: {
  aviso: Omit<AvisoDeHabito, 'habito'> | null; dias: DiaSemana[]; nombre: string; sinPermiso: boolean; alCambiar: (a: Omit<AvisoDeHabito, 'habito'> | null) => void;
}) {
  const tipo = aviso?.cuando.tipo ?? 'no';
  const poner = (cuando: Cuando) => aviso && alCambiar({ ...aviso, cuando });
  const c = aviso?.cuando;
  const enLosDias = aviso && aviso.dias.length ? aviso.dias.filter((d) => dias.includes(d)) : dias;
  // La hora del aviso, de a 15 minutos y dando la vuelta al día. VoiceOver dice la nueva.
  const moverLaHora = (signo: 1 | -1) => {
    if (c?.tipo !== 'hora') return;
    const minutos = (c.minutos + 1440 + PASO_DE_LA_HORA * signo) % 1440;
    poner({ ...c, minutos });
    anunciar(hhmm(minutos));
  };
  const antes = t('habitos.aviso.minutosAntes', { n: PASO_DE_LA_HORA });
  const despues = t('habitos.aviso.minutosDespues', { n: PASO_DE_LA_HORA });
  return (
    <>
      <EtiquetaDeGrupo>{t('habitos.aviso.titulo')}</EtiquetaDeGrupo>
      <View style={st.fila}>
        {(['no', 'hora', 'despertar', 'dormir', 'evento'] as const).map((x) => (
          <Pastilla
            key={x}
            texto={t(`habitos.aviso.${x}`)}
            elegida={tipo === x}
            alTocar={() => alCambiar(x === 'no' ? null : { cuando: { ...CUANDO_DE_FABRICA[x] }, dias: [], ...(aviso?.mensaje ? { mensaje: aviso.mensaje } : {}) })}
          />
        ))}
      </View>
      {aviso && c && (
        <Aparece key={c.tipo} style={st.opciones}>
          {c.tipo === 'hora' && (
            // Para VoiceOver, la hora con sus dos botones es una sola cosa, que se ajusta deslizando para arriba o para abajo.
            <View
              style={st.hora}
              accessible
              accessibilityRole="adjustable"
              accessibilityLabel={t('habitos.aviso.horaDelAviso')}
              accessibilityValue={{ text: hhmm(c.minutos) }}
              accessibilityActions={[{ name: 'increment', label: despues }, { name: 'decrement', label: antes }]}
              onAccessibilityAction={(ev: AccessibilityActionEvent) => {
                if (ev.nativeEvent.actionName === 'increment') moverLaHora(1);
                else if (ev.nativeEvent.actionName === 'decrement') moverLaHora(-1);
              }}
            >
              <BotonDePaso alPaso={() => moverLaHora(-1)} etiqueta={antes} style={st.paso}>
                <Icono nombre="minus" tam={16} peso="semibold" />
              </BotonDePaso>
              <Text style={st.horaTexto} maxFontSizeMultiplier={1.3}>{hhmm(c.minutos)}</Text>
              <BotonDePaso alPaso={() => moverLaHora(1)} etiqueta={despues} style={st.paso}>
                <Icono nombre="plus" tam={16} peso="semibold" />
              </BotonDePaso>
            </View>
          )}
          {c.tipo === 'evento' && (
            <View style={st.fila}>
              {EVENTOS.map((ev) => <Pastilla key={ev} texto={t(`comida.comidas.${ev}`)} elegida={c.evento === ev} alTocar={() => poner({ ...c, evento: ev })} />)}
            </View>
          )}
          {c.tipo === 'dormir' && (
            <View style={st.fila}>
              {[15, 30, 60].map((n) => <Pastilla key={n} texto={t('habitos.aviso.antes', { n })} elegida={c.antes === n} alTocar={() => poner({ ...c, antes: n })} />)}
            </View>
          )}
          {(c.tipo === 'despertar' || c.tipo === 'evento') && (
            <View style={st.fila}>
              {[0, 15, 30, 60].map((n) => (
                <Pastilla key={n} texto={n ? t('habitos.aviso.despues', { n }) : t('habitos.aviso.enElMomento')} elegida={c.despues === n} alTocar={() => poner({ ...c, despues: n })} />
              ))}
            </View>
          )}
          {/* Solo los días del hábito: los otros se ven apagados y no se tocan. */}
          <Dias
            elegidos={enLosDias}
            posibles={dias}
            alTocar={(d) => {
              if (!dias.includes(d)) return;
              const nuevos = enLosDias.includes(d) ? enLosDias.filter((x) => x !== d) : SEMANA.filter((x) => x === d || enLosDias.includes(x));
              // Sin ninguno no queda: el aviso se saca con «Sin aviso».
              if (!nuevos.length) return;
              alCambiar({ ...aviso, dias: nuevos.length === dias.length ? [] : nuevos });
            }}
          />
          <TextInput
            value={aviso.mensaje ?? ''}
            onChangeText={(x) => alCambiar({ ...aviso, mensaje: x.slice(0, 120) })}
            placeholder={t('habitos.aviso.mensajeEjemplo', { habito: nombre || t('habitos.nombreEjemplo') })}
            placeholderTextColor="rgba(239, 230, 207, 0.35)"
            maxLength={120}
            returnKeyType="done"
            selectionColor={colores.oro}
            style={[st.campo, st.mensaje]}
            accessibilityLabel={t('habitos.aviso.mensaje')}
          />
          <Parrafo chico>{t('habitos.aviso.texto')}</Parrafo>
          {sinPermiso && <Parrafo chico>{t('perfil.recordatoriosSinPermiso')}</Parrafo>}
        </Aparece>
      )}
    </>
  );
}

/**
 * La meta propia, escrita: lleva su propio texto. Antes salía de la meta, y escribir una igual a las
 * de arriba («8000», «7» horas) vaciaba el campo a mitad de escribir. Elegir una de arriba sí lo vacía.
 */
function MetaPropia({ dato, meta, alCambiar }: { dato: keyof typeof METAS; meta: number; alCambiar: (meta: number) => void }) {
  const imperial = sistemaDe(useEstado()) === 'imperial';
  // Pasos, minutos y fl oz se escriben con el teclado de solo dígitos; horas y litros, con decimales.
  const { entera } = escritaEn(dato, imperial);
  const deArriba = (m: number) => loEscritoDe(m, dato, imperial);
  const nombre = t(dato === 'agua' && imperial ? 'habitos.metaPropia.aguaOnzas' : `habitos.metaPropia.${dato}`);
  const [texto, setTexto] = useState(() => deArriba(meta));
  // La última meta que salió de lo escrito acá: si llega otra, la eligieron arriba.
  const [escrita, setEscrita] = useState(meta);
  const [antes, setAntes] = useState(meta);
  if (meta !== antes) {
    setAntes(meta);
    if (meta !== escrita) setTexto(deArriba(meta));
  }
  return (
    <TextInput
      value={texto}
      onChangeText={(x) => {
        setTexto(x);
        const nueva = metaDeLoEscrito(x, dato, imperial);
        if (nueva === null) return;
        setEscrita(nueva);
        alCambiar(nueva);
      }}
      placeholder={nombre}
      placeholderTextColor="rgba(239, 230, 207, 0.35)"
      keyboardType={entera ? 'number-pad' : 'decimal-pad'}
      {...tecladoDeNumeros()}
      maxLength={6}
      selectionColor={colores.oro}
      style={[st.campo, st.mensaje]}
      accessibilityLabel={nombre}
    />
  );
}

/** Para los sugeridos y el «+»: un hábito armado con su nombre propuesto. */
export const habitoSugerido = (fuente: Fuente, icono: SFSymbol, nombre?: string, dias: DiaSemana[] = TODOS): Pick<Habito, 'nombre' | 'icono' | 'dias' | 'fuente'> => ({
  nombre: nombre ?? nombreDe(fuente) ?? '', icono, dias, fuente,
});

const st = StyleSheet.create({
  campo: { paddingVertical: 14, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.16)', backgroundColor: 'rgba(6, 10, 22, 0.6)', fontFamily: letras.texto, fontSize: 16, color: colores.pergamino },
  opciones: { marginTop: 10, gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  fila: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  icono: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(239, 230, 207, 0.1)', backgroundColor: 'rgba(6, 10, 22, 0.45)' },
  iconoElegido: { borderColor: 'rgba(232, 196, 106, 0.75)', backgroundColor: 'rgba(232, 196, 106, 0.12)' },
  apretado: { opacity: 0.6 },
  nota: { marginTop: 16, fontFamily: letras.texto, fontSize: 12, lineHeight: 17, color: 'rgba(239, 230, 207, 0.5)' },
  mensaje: { width: '100%', marginTop: 4 },
  hora: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  horaTexto: { minWidth: 70, textAlign: 'center', fontFamily: letras.numeroMedio, fontSize: 22, color: colores.pergamino, fontVariant: ['tabular-nums'] },
  paso: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(232, 196, 106, 0.36)', backgroundColor: 'rgba(232, 196, 106, 0.06)' },
});
