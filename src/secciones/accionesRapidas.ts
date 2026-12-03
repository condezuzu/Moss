// Las acciones rápidas del ícono (mantener apretado el ícono de Moss): llevan a los mismos enlaces que los widgets
// (enlaces.ts) y Secciones las atiende igual (useEnlaces). iOS las guarda hasta que se cambian.

import { requireOptionalNativeModule } from 'expo';
import * as QuickActions from 'expo-quick-actions';
import { Platform } from 'react-native';

import { t } from '@/textos';
import { enlaceAHoja, enlaceDeAnotar } from './enlaces';

/**
 * `conPeso`: sin «Registrar peso» si un cuidado apaga pesarse (los trastornos de la alimentación). Con null, ninguna:
 * en la entrada no llevan a nada, y una tocada ahí se haría al terminarla.
 */
export function ponerAccionesRapidas(conPeso: boolean | null) {
  if (Platform.OS !== 'ios') return;
  QuickActions.setItems(conPeso === null ? [] : [
    { id: 'anotar', title: t('mas.accionAnotar'), icon: 'symbol:fork.knife', params: { href: enlaceDeAnotar() } },
    { id: 'escanear', title: t('mas.accionEscanear'), icon: 'symbol:barcode.viewfinder', params: { href: enlaceDeAnotar({ via: 'codigo' }) } },
    { id: 'agua', title: t('mas.accionAgua'), icon: 'symbol:drop', params: { href: enlaceAHoja('agua') } },
    ...(conPeso ? [{ id: 'peso', title: t('mas.registrarPeso'), icon: 'symbol:scalemass', params: { href: enlaceAHoja('peso') } }] : []),
  ]).catch(() => {});
}

/** El enlace de una acción rápida, o null. */
export const enlaceDeLaAccion = (a: QuickActions.Action | null | undefined) => (typeof a?.params?.href === 'string' ? a.params.href : null);

/**
 * La acción tocada mientras Moss no escuchaba: en frío (con escenas, iOS no la da en `initial`) o antes de que hubiera
 * secciones. La guarda el parche de expo-quick-actions (patches/) y se entrega una sola vez.
 */
export async function accionPendiente(): Promise<string | null> {
  const nativo = requireOptionalNativeModule<{ tomarPendiente?: () => Promise<QuickActions.Action | null> }>('ExpoQuickActions');
  return enlaceDeLaAccion(await nativo?.tomarPendiente?.().catch(() => null));
}
