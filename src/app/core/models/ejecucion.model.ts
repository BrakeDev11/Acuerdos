import { FileInfo } from './archivo.model';

/** Acción de ejecución registrada por la DSN sobre un punto (`ExecutionDto`). */
export type Execution = {
  id: string;
  pointId: string;
  /** Texto de origen, p. ej. "Gestión DSN (002-2026-CPSN/JNJ - Acuerdo Quinto)". */
  origin: string;
  executionDate: string;
  /** Número del documento emitido en la ejecución, si lo hubo. */
  issuedDocument: string | null;
  description: string | null;
  actionTaken: string;
  /** Código del catálogo `executionStatuses`. */
  status: string;
  issuedFile: FileInfo | null;
  supportFile: FileInfo | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};

/**
 * Cuerpo de `POST /points/{id}/executions` y `PUT /executions/{id}` (`ExecutionRequestDto`).
 * El `origin` no se envía: lo arma el backend.
 */
export type ExecutionRequest = {
  executionDate: string;
  /** Vacío (`null`) = acción directa, sin documento emitido. */
  issuedDocument: string | null;
  description: string | null;
  actionTaken: string;
  /** Código del catálogo `executionStatuses`. */
  status: string;
  issuedFileId: string | null;
  supportFileId: string | null;
  updatedAt: string | null;
};
