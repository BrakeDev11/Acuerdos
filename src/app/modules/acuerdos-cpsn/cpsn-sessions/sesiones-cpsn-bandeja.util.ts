import { CpsnAgreement } from '@/app/core/models/acuerdo.model';
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';

/** Color de una cápsula de la bandeja (atributo `data-tono` de `.jnj-chip`). */
export type TonoBandeja = 'VERDE' | 'AMBAR' | 'ROJO' | 'GRIS';

/** Situación de la remisión a SG de una sesión. */
export type EstadoRemision = {
  /** `ROJO` si hay acuerdos por remitir, `VERDE` si ya se remitieron todos, `GRIS` si ninguno lo requiere. */
  tono: TonoBandeja;
  texto: string;
  porRemitir: CpsnAgreement[];
};

/**
 * Acuerdos cuya ruta exige remisión a SG y que aún no están en ningún oficio.
 * @param sesion Sesión de la bandeja.
 * @returns Acuerdos pendientes, en orden.
 */
export function acuerdosPorRemitir(sesion: CpsnSession): CpsnAgreement[] {
  return sesion.agreements.filter((acuerdo) => acuerdo.requiresReferral && !acuerdo.sgReferral);
}

/**
 * Color y texto del botón "Remisión a SG" (especificación §6.3: rojo pendiente, verde remitido).
 * @param sesion Sesión de la bandeja.
 * @returns Estado de la remisión de la sesión.
 */
export function estadoRemision(sesion: CpsnSession): EstadoRemision {
  const porRemitir = acuerdosPorRemitir(sesion);
  if (porRemitir.length) {
    return {
      tono: 'ROJO',
      texto:
        porRemitir.length === 1
          ? '1 acuerdo por remitir'
          : `${porRemitir.length} acuerdos por remitir`,
      porRemitir,
    };
  }
  return sesion.agreements.some((acuerdo) => acuerdo.requiresReferral)
    ? { tono: 'VERDE', texto: 'Remitido a SG', porRemitir }
    : { tono: 'GRIS', texto: 'Sin remisión', porRemitir };
}

/** Acuerdo de la CPSN que espera pronunciamiento del Pleno (aviso ámbar del prototipo). */
export type AcuerdoPendientePleno = { sesion: CpsnSession; acuerdo: CpsnAgreement };

/**
 * Acuerdos con algún punto en la etapa "Pendiente Pleno", en el orden de las sesiones.
 * @param sesiones Sesiones de la bandeja.
 * @returns Pares sesión-acuerdo pendientes del Pleno.
 */
export function acuerdosPendientesPleno(sesiones: readonly CpsnSession[]): AcuerdoPendientePleno[] {
  return sesiones.flatMap((sesion) =>
    sesion.agreements
      .filter((acuerdo) => acuerdo.points.some((punto) => punto.stage === 'PENDING_PLENARY'))
      .map((acuerdo) => ({ sesion, acuerdo }))
  );
}

/**
 * Color con el que se muestra el sentido de un acuerdo CPSN.
 * @param sentido Código del catálogo `cpsnOutcomes`.
 * @returns Verde aprobado, ámbar diferido u observado y gris en otro caso.
 */
export function tonoSentido(sentido: string): TonoBandeja {
  switch (sentido) {
    case 'APPROVED':
      return 'VERDE';
    case 'DEFERRED':
    case 'OBSERVED':
      return 'AMBAR';
    default:
      return 'GRIS';
  }
}
