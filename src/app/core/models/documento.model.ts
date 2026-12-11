import { FileInfo } from './archivo.model';
import { Stage, TracePoint } from './seguimiento.model';

/** Tipo de documento DSN o de remisión (catálogo `documentTypes`). */
export type DocumentType = 'REPORT' | 'OFFICIAL_LETTER' | 'OTHER';

/** Filtro de avance de la bandeja de documentos (`progress`). */
export type DocumentProgress = 'ALL' | 'PENDING' | 'CLOSED';

/** Parámetros de `GET /documents`; los vacíos no se envían. */
export type DocumentFilters = {
  period: number | null;
  progress: DocumentProgress;
  q: string;
};

/** Fila de la bandeja `GET /documents` (`DocumentProgressDto`) con sus puntos. */
export type DocumentProgressRow = {
  documentId: string;
  documentType: DocumentType;
  /** Número con prefijo, p. ej. "INFORME N° 026-2026-DSN/JNJ". */
  documentNumber: string;
  documentDate: string;
  period: number;
  call: string | null;
  subject: string;
  fileId: string | null;
  totalPoints: number;
  cpsnVotedPoints: number;
  plenaryRequiredPoints: number;
  plenaryReviewedPoints: number;
  /** Todos los puntos llegaron a su etapa final. */
  closed: boolean;
  hasPendingPoints: boolean;
  points: TracePoint[];
};

/** Punto de un documento (`PointDto`). */
export type Point = {
  id: string;
  documentId: string;
  order: number;
  /** "Punto Único" o "Punto i de n". */
  pointLabel: string;
  topicId: string;
  topic: string;
  description: string;
  observations: string | null;
  stage: Stage;
  statusDetail: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};

/** Punto enviado al crear o editar un documento (`PointRequestDto`); sin `id` es nuevo. */
export type PointRequest = {
  id: string | null;
  topicId: string;
  description: string;
  observations: string | null;
  updatedAt?: string | null;
};

/**
 * Cuerpo de `POST /documents` y `PUT /documents/{id}` (`DocumentRequestDto`).
 *
 * En el PUT los puntos que no se envían se retiran y el backend renumera según el orden de la lista.
 */
export type DocumentRequest = {
  documentType: DocumentType;
  /** Sin prefijo, p. ej. "015-2026-DSN/JNJ". */
  number: string;
  issueDate: string;
  call: string | null;
  reference: string | null;
  subject: string;
  fileId: string | null;
  points: PointRequest[];
  /** El `updatedAt` leído (o `null` si nunca se editó), para detectar ediciones simultáneas. */
  updatedAt: string | null;
};

/** Documento DSN con sus puntos (`DocumentDto`: `GET /documents/{id}` y `trace.document`). */
export type DocumentDetail = {
  id: string;
  documentType: DocumentType;
  /** Número sin prefijo, p. ej. "015-2026-DSN/JNJ". */
  number: string;
  /** Número con prefijo, p. ej. "INFORME N° 015-2026-DSN/JNJ". */
  fullNumber: string;
  issueDate: string;
  period: number;
  call: string | null;
  reference: string | null;
  subject: string;
  file: FileInfo | null;
  points: Point[];
  createdBy: string;
  createdAt: string;
  updatedBy: string | null;
  /** Se reenvía en los PUT para el control de concurrencia. */
  updatedAt: string | null;
};
