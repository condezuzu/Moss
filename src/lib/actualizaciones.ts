import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { elAlmacen } from '@/almacen';
import { esMasVieja } from '@/dominio/version';
import { PEDIR_VERSION } from '@/lib/banderas';
import { hayHojasAbiertas } from '@/secciones/HojaModal';
import { pagoALaVista } from '@/secciones/premium/Premium';
import { colores } from '@/tema';

/** Al volver a Moss, no se pregunta de nuevo antes de esto. */
const CADA = 10 * 60_000;
/** Recién abierta, recargarse todavía parece parte del arranque. */
const ARRANQUE = 6_000;
/** De fábrica, la recarga es blanca con una ruedita azul: con el fondo de Moss, sin ruedita y yéndose con un fundido. */
const PANTALLA_DE_RECARGA = { reloadScreenOptions: { backgroundColor: colores.noche0, spinner: { enabled: false }, fade: true } };

// Lo que abrió un widget o una acción rápida: recargarse al arrancar lo cerraría, y la acción rápida se entrega una sola vez.
let seAbrioAlgo = false;
export const algoSeAbrio = () => {
  seAbrioAlgo = true;
};

/**
 * «Hay una versión nueva de Moss» (src/secciones/Actualizar.tsx): con una actualización por aire, la versión es la del
 * app.json de la rama que la publicó. Sin saberla, no bloquea.
 */
export function hayQueActualizar(): boolean {
  const version = Constants.expoConfig?.version;
  return PEDIR_VERSION !== null && !!version && esMasVieja(version, PEDIR_VERSION);
}

/**
 * Si recargar al irse al fondo no corta nada: no en la entrada (el cuestionario, la cuenta y el pago del final), ni con
 * la pantalla de pago o una hoja abierta. Lo bajado espera a la próxima vez que Moss se vaya al fondo. Con «Hay una
 * versión nueva» puesta, siempre: no hay nada que cortar (el almacén ni arranca) y lo bajado puede ser lo que la saca.
 */
export function sePuedeRecargar(): boolean {
  if (hayQueActualizar()) return true;
  const e = elAlmacen().estado();
  return !!e.perfil && e.entradaHecha && !pagoALaVista() && !hayHojasAbiertas();
}

/**
 * Las actualizaciones por aire, sin esperar. De fábrica, expo-updates baja la nueva al abrir y la muestra
 * recién en el próximo arranque desde cero, y iOS deja a Moss abierta de fondo durante días: se seguía viendo
 * lo viejo (17/11/2026). Acá se busca al abrir y al volver, y lo bajado entra cuando Moss se va al fondo, sin
 * cortar lo que se está haciendo (sePuedeRecargar), o enseguida si recién abre: así quien instala recibe los arreglos
 * antes de empezar la entrada, que corre con el código de la build.
 */
export function useActualizaciones() {
  useEffect(() => {
    if (!Updates.isEnabled) return;
    const abierta = Date.now();
    let mirada = 0;
    let lista = false;
    let buscando = false;

    const buscar = async () => {
      if (buscando || lista || (mirada && Date.now() - mirada < CADA)) return;
      buscando = true;
      mirada = Date.now();
      try {
        const hay = await Updates.checkForUpdateAsync();
        if (hay.isAvailable) {
          lista = (await Updates.fetchUpdateAsync()).isNew;
          if (lista && Date.now() - abierta < ARRANQUE && !seAbrioAlgo) await Updates.reloadAsync(PANTALLA_DE_RECARGA);
        }
      } catch {
        // Sin conexión o con el servidor caído: se prueba la próxima vez.
      } finally {
        buscando = false;
      }
    };

    buscar();
    const escucha = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') buscar();
      else if (estado === 'background' && lista && sePuedeRecargar()) Updates.reloadAsync(PANTALLA_DE_RECARGA).catch(() => {});
    });
    return () => escucha.remove();
  }, []);
}
