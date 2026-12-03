// Las acciones rápidas del ícono (mantener apretado el ícono de Moss): llevan a los mismos enlaces que los widgets
// (enlaces.ts) y Secciones las atiende igual (useEnlaces). iOS las guarda hasta que se cambian.

import * as QuickActions from 'expo-quick-actions';
import { Platform } from 'react-native';

import { t } from '@/textos';
import { enlaceAHoja, enlaceDeAnotar } from './enlaces';

/** `conPeso`: sin «Registrar peso» si un cuidado apaga pesarse (los trastornos de la alimentación). */
export function ponerAccionesRapidas(conPeso: boolean) {
  if (Platform.OS !== 'ios') return;
  QuickActions.setItems([
    { id: 'anotar', title: t('mas.accionAnotar'), icon: 'symbol:fork.knife', params: { href: enlaceDeAnotar() } },
    { id: 'escanear', title: t('mas.accionEscanear'), icon: 'symbol:barcode.viewfinder', params: { href: enlaceDeAnotar({ via: 'codigo' }) } },
    { id: 'agua', title: t('mas.accionAgua'), icon: 'symbol:drop', params: { href: enlaceAHoja('agua') } },
    ...(conPeso ? [{ id: 'peso', title: t('mas.registrarPeso'), icon: 'symbol:scalemass', params: { href: enlaceAHoja('peso') } }] : []),
  ]).catch(() => {});
}

/** El enlace de una acción rápida, o null. */
export const enlaceDeLaAccion = (a: QuickActions.Action | null | undefined) => (typeof a?.params?.href === 'string' ? a.params.href : null);
