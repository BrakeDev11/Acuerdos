import { DocumentoBandeja } from '@/app/core/models/documento.model';

/** Avance de una etapa: hecho / total y si está completo. */
export type Avance = {
  hechos: number;
  total: number;
  completo: boolean;
};

/**
 * Puntos del documento con acuerdo CPSN que no los deja pendientes (aprobado o desaprobado).
 * @param documento Fila de la bandeja.
 * @returns Puntos con decisión de la CPSN sobre el total del documento.
 */
export function avanceCpsn(documento: DocumentoBandeja): Avance {
  return avance(documento.puntosVotadosCpsn, documento.totalPuntos);
}

/**
 * Puntos ya vistos por el Pleno entre los que deben pasar por él.
 * @param documento Fila de la bandeja.
 * @returns Avance del Pleno, o `null` si ningún punto requiere Pleno.
 */
export function avancePleno(documento: DocumentoBandeja): Avance | null {
  return documento.puntosRequierenPleno > 0
    ? avance(documento.puntosVistosPleno, documento.puntosRequierenPleno)
    : null;
}

/**
 * Indica si algún punto ya tiene un acuerdo de la CPSN (incluidos diferidos u observados):
 * en ese caso solo el ADMIN puede eliminar el documento (especificación §3).
 * @param documento Fila de la bandeja.
 * @returns `true` si el documento tiene dependencias.
 */
export function tieneAcuerdos(documento: DocumentoBandeja): boolean {
  return documento.puntos.some((punto) => punto.cpsnAcuerdoId !== null);
}

function avance(hechos: number, total: number): Avance {
  return { hechos, total, completo: total > 0 && hechos >= total };
}
