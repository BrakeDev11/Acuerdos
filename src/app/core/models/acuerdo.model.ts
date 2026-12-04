import { Archivo } from './archivo.model';
import { EstadoEtapa } from './seguimiento.model';

/** Punto de un documento DSN tal como aparece dentro de un acuerdo. */
export type PuntoVinculado = {
  puntoId: number;
  documentoId: number;
  documentoNumero: string;
  etiquetaPunto: string;
  materia: string;
  descripcion: string;
  estadoEtapa: EstadoEtapa;
  estadoDetalle: string;
};

/** Oficio de remisión a Secretaría General de un acuerdo CPSN. */
export type RemisionSgResumen = {
  id: number;
  numeroCompleto: string;
  fecha: string;
};

/** Acuerdo adoptado en una sesión de la CPSN. */
export type AcuerdoCpsn = {
  id: number;
  sesionCpsnId: number;
  sesionNumero: string;
  sesionFecha: string;
  nroOrden: number;
  /** P. ej. "Acuerdo Cuarto". */
  ordenTexto: string;
  /** Código del catálogo `sentidosCpsn`. */
  sentido: string;
  /** Código del catálogo `votaciones`. */
  votacion: string | null;
  detalleVoto: string | null;
  rutaCodigo: string | null;
  rutaEtiqueta: string | null;
  requiereRemision: boolean;
  texto: string;
  puntos: PuntoVinculado[];
  remision: RemisionSgResumen | null;
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
};

/**
 * Punto que se puede vincular a un acuerdo CPSN (`GET /puntos/pendientes-cpsn`).
 *
 * Supuesto: el Word v1.2 no da el ejemplo de respuesta; se asume la misma forma que
 * `PuntoVinculado`.
 */
export type PuntoPendiente = PuntoVinculado;

/**
 * Cuerpo de `POST /sesiones-cpsn/{id}/acuerdos` y `PUT /acuerdos-cpsn/{id}` (Word v1.2, §4.4).
 *
 * Si el sentido es DIFERIDO u OBSERVADO, `votacion` y `rutaCodigo` van en `null`.
 */
export type AcuerdoCpsnRequest = {
  nroOrden: number;
  ordenTexto: string;
  sentido: string;
  votacion: string | null;
  detalleVoto: string | null;
  rutaCodigo: string | null;
  texto: string;
  puntoIds: number[];
  modificadoEn?: string;
};

/** Cuerpo de `POST /acuerdos-cpsn/con-sesion-nueva`: crea la sesión y el acuerdo juntos. */
export type AcuerdoConSesionNuevaRequest = {
  sesion: { periodo: number; correlativo: string; fecha: string; tipo: string };
  acuerdo: AcuerdoCpsnRequest;
};

/** Acuerdo adoptado en una sesión del Pleno. */
export type AcuerdoPleno = {
  id: number;
  sesionPlenoId: number;
  sesionNumero: string;
  sesionFecha: string;
  nroOrden: number;
  ordenTexto: string;
  /** Código del catálogo `sentidosPleno`. */
  sentido: string;
  /** Código del catálogo `votacionesPleno`. */
  votacion: string | null;
  texto: string;
  puntos: PuntoVinculado[];
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
  /** Forma aún no confirmada con el backend: no se muestra. */
  advertencias: unknown[];
};

/** Memorando de Secretaría General que comunica los acuerdos de una sesión del Pleno. */
export type MemorandoSg = {
  id: number;
  sesionPlenoId: number;
  numero: string;
  fecha: string;
  descripcion: string | null;
  archivo: Archivo | null;
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
};

/** Acuerdo del Pleno en la traza: el acuerdo, el acta de la sesión y sus memorandos. */
export type TrazaAcuerdoPleno = {
  acuerdo: AcuerdoPleno;
  actaArchivo: Archivo | null;
  memorandos: MemorandoSg[];
};

/**
 * Ordena acuerdos del más antiguo al más reciente, por fecha de sesión y luego por número de orden.
 * @param acuerdos Acuerdos a ordenar; no se modifica.
 * @returns Copia ordenada.
 */
export function ordenarPorSesion<T extends { sesionFecha: string; nroOrden: number }>(
  acuerdos: readonly T[]
): T[] {
  return [...acuerdos].sort(
    (a, b) => a.sesionFecha.localeCompare(b.sesionFecha) || a.nroOrden - b.nroOrden
  );
}
