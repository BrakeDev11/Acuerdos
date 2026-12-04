import type { AcuerdoCpsn } from './acuerdo.model';
import { Archivo } from './archivo.model';

/** Oficio o informe con el que la CPSN remite acuerdos a Secretaría General. */
export type RemisionSg = {
  id: number;
  sesionCpsnId: number;
  tipoDocumento: string;
  /** Sin prefijo, p. ej. "008-2026-CPSN/JNJ". */
  numero: string;
  /** Con prefijo, p. ej. "OFICIO N° 008-2026-CPSN/JNJ". */
  numeroCompleto: string;
  fecha: string;
  descripcion: string | null;
  archivo: Archivo | null;
  /** Acuerdos de la sesión que incluye el oficio. */
  acuerdoIds: number[];
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
};

/**
 * Cuerpo de `POST /sesiones-cpsn/{id}/remisiones` y `PUT /remisiones-sg/{id}` (Word v1.2, §4.4).
 *
 * Supuesto: el PDF va como `archivoId`, igual que en el ejemplo del Word (la sesión usa
 * `actaArchivo: {id}`); confirmar con el backend.
 */
export type RemisionSgRequest = {
  tipoDocumento: string;
  /** Sin prefijo, p. ej. "003-2026-CPSN/JNJ". */
  numero: string;
  fecha: string;
  descripcion: string | null;
  archivoId: number | null;
  acuerdoIds: number[];
  modificadoEn?: string;
};

/** Sesión de la CPSN con sus acuerdos y remisiones (`GET /sesiones-cpsn`). */
export type SesionCpsn = {
  id: number;
  periodo: number;
  /** Solo dígitos, p. ej. "002". */
  correlativo: string;
  /** P. ej. "002-2026-CPSN/JNJ". */
  numeroCompleto: string;
  fecha: string;
  /** Código del catálogo `tiposSesion`. */
  tipo: string;
  actaFirmada: boolean;
  fechaFirmaActa: string | null;
  actaRecibida: boolean;
  fechaRecepcionActa: string | null;
  actaArchivo: Archivo | null;
  acuerdos: AcuerdoCpsn[];
  remisiones: RemisionSg[];
  creadoPor: string;
  creadoEn: string;
  modificadoEn: string | null;
};

/**
 * Cuerpo de `POST /sesiones-cpsn` y `PUT /sesiones-cpsn/{id}`.
 *
 * Supuesto: mismos nombres que la respuesta; el backend arma `numeroCompleto`.
 */
export type SesionCpsnRequest = {
  periodo: number;
  correlativo: string;
  fecha: string;
  tipo: string;
  actaFirmada: boolean;
  fechaFirmaActa?: string;
  actaRecibida: boolean;
  fechaRecepcionActa?: string;
  /** `ArchivoDto` en el backend: basta el `id` devuelto por `POST /archivos`; `null` sin PDF. */
  actaArchivo: { id: number } | null;
  modificadoEn?: string;
};
