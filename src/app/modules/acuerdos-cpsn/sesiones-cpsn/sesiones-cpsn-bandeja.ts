import { AcuerdoCpsn } from '@/app/core/models/acuerdo.model';
import { Semaforo } from '@/app/core/models/catalogos.model';
import { SesionCpsn } from '@/app/core/models/sesion-cpsn.model';

/** Situación de la remisión a SG de una sesión. */
export type EstadoRemision = {
  /** `ROJO` si hay acuerdos por remitir, `VERDE` si ya se remitieron todos, `GRIS` si ninguno lo requiere. */
  tono: Semaforo;
  texto: string;
  porRemitir: AcuerdoCpsn[];
};

/**
 * Acuerdos cuya ruta exige remisión a SG y que aún no están en ningún oficio.
 * @param sesion Sesión de la bandeja.
 * @returns Acuerdos pendientes, en orden.
 */
export function acuerdosPorRemitir(sesion: SesionCpsn): AcuerdoCpsn[] {
  return sesion.acuerdos.filter((acuerdo) => acuerdo.requiereRemision && !acuerdo.remision);
}

/**
 * Color y texto del botón "Remisión a SG" (especificación §6.3: rojo pendiente, verde remitido).
 * @param sesion Sesión de la bandeja.
 * @returns Estado de la remisión de la sesión.
 */
export function estadoRemision(sesion: SesionCpsn): EstadoRemision {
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
  return sesion.acuerdos.some((acuerdo) => acuerdo.requiereRemision)
    ? { tono: 'VERDE', texto: 'Remitido a SG', porRemitir }
    : { tono: 'GRIS', texto: 'Sin remisión', porRemitir };
}

/**
 * Color con el que se muestra el sentido de un acuerdo CPSN.
 * @param sentido Código del catálogo `sentidosCpsn`.
 * @returns Verde aprobado, ámbar diferido u observado y gris en otro caso.
 */
export function tonoSentido(sentido: string): Semaforo {
  switch (sentido) {
    case 'APROBADO':
      return 'VERDE';
    case 'DIFERIDO':
    case 'OBSERVADO':
      return 'AMBAR';
    default:
      return 'GRIS';
  }
}
