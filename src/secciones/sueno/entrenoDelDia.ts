// Lo que gastaste entrenando un día, con lo del almacén: los entrenamientos de Salud, las sesiones de Ascent y el
// horario de Perfil › Entrenamiento (kcalDeEntrenar en src/dominio/energia.ts). Lo usan tu energía (datosDeEnergia.ts)
// y «Entrenamiento intenso» (inicio/consejos.ts).

import type { Estado } from '@/almacen/almacen';
import { kcalDelDia as kcalDelDiaDicho, MET_DEL_DEPORTE } from '@/dominio/cuestionario';
import { kcalDeEntrenar } from '@/dominio/energia';
import { MET_DE_LA_SESION, MET_EN_REPOSO } from '@/dominio/entrenamiento';
import { diaDeLaSemana, type ClaveDia } from '@/dominio/fechas';
import { cuentaComoEntrenar, entrenosDelDia } from '@/salud/convertir';

/**
 * Lo que suma entrenar ese día según Perfil › Entrenamiento: con los deportes del cuestionario, cada sesión con su MET
 * (kcalDelDia en cuestionario.ts); con el horario de antes, el MET menos el de reposo, y la sesión mixta como la de pesas:
 * el Compendio no tiene un MET para la mezcla, y quedarse corto no inventa energía baja. `sinPesas`: sin las de pesas.
 */
function delHorario(entreno: Estado['entreno'], dia: ClaveDia, pesoKg: number, sinPesas = false): number {
  if (!entreno || !(pesoKg > 0)) return 0;
  const semana = diaDeLaSemana(dia);
  if (entreno.sesiones?.length) return kcalDelDiaDicho({ sesiones: entreno.sesiones.filter((s) => !sinPesas || s.tipo !== 'fuerza') }, semana, pesoKg);
  if (!entreno.dias.includes(semana) || (sinPesas && entreno.tipo !== 'resistencia')) return 0;
  return (metDeLoDemas(entreno) - MET_EN_REPOSO) * pesoKg * (entreno.minutos / 60);
}
const metDeLoDemas = (entreno: Estado['entreno']) => (entreno?.tipo === 'resistencia' ? MET_DEL_DEPORTE.resistencia : MET_DE_LA_SESION);

/**
 * Lo de entrenar de un día (kcalDeEntrenar en energia.ts): los entrenamientos de Salud, las pesas con la cuenta de Moss;
 * las sesiones de Ascent, siempre; sin entrenamientos en Salud estas semanas (sin reloj, o sin pedirlos todavía), lo de
 * Perfil › Entrenamiento.
 */
export function entrenoDelDia(e: Estado, dia: ClaveDia, pesoKg: number): number {
  const ascent = e.gimnasio ? e.gimnasio.sesiones.filter((s) => s.fecha === dia).flatMap((s) => (s.porSesion?.length ? s.porSesion.map((x) => x.minutos) : [s.minutos])) : null;
  return kcalDeEntrenar({
    pesoKg, ascent, salud: entrenosDelDia(e.salud?.entrenamientos, dia), conReloj: (e.salud?.entrenamientos ?? []).some(cuentaComoEntrenar),
    metDeLoDemas: metDeLoDemas(e.entreno), minutosDeSiempre: e.entreno?.minutos ?? 60,
    horario: delHorario(e.entreno, dia, pesoKg), horarioSinPesas: delHorario(e.entreno, dia, pesoKg, true),
  });
}
