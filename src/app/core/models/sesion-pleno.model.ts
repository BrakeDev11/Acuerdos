import type { PlenaryAgreement, SgMemo } from './acuerdo.model';
import { FileInfo } from './archivo.model';

/** Sesión del Pleno de la JNJ con sus acuerdos y memorandos SG (`PlenarySessionDto`). */
export type PlenarySession = {
  id: string;
  period: number;
  /** Solo dígitos, p. ej. "004". */
  sequence: string;
  /** P. ej. "004-2026-P/JNJ". */
  fullNumber: string;
  sessionDate: string;
  /** Código del catálogo `sessionTypes`. */
  sessionType: string;
  minutesFile: FileInfo | null;
  memos: SgMemo[];
  agreements: PlenaryAgreement[];
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};

/** Cuerpo de `POST /plenary-sessions/{id}/memos` y `PUT …/memos/{memoId}` (`SgMemoRequestDto`). */
export type SgMemoRequest = {
  /** Número completo, p. ej. "MEMORANDO N° 015-2026-SG/JNJ". */
  number: string;
  memoDate: string;
  description: string | null;
  fileId: string | null;
  updatedAt: string | null;
};

/**
 * Cuerpo de `POST /plenary-sessions` y `PUT /plenary-sessions/{id}` (`PlenarySessionRequestDto`).
 * Al registrar, `memo` permite crear también el memorando SG.
 */
export type PlenarySessionRequest = {
  period: number;
  sequence: string;
  sessionDate: string;
  sessionType: string;
  /** `id` devuelto por `POST /files` para el PDF del acta; `null` sin PDF. */
  minutesFileId: string | null;
  memo: SgMemoRequest | null;
  updatedAt: string | null;
};

/**
 * Cuerpo de `POST /plenary-sessions/{id}/agreements` y `PUT /plenary-agreements/{id}`
 * (`PlenaryAgreementRequestDto`). Un solo acuerdo abarca todos los puntos marcados.
 */
export type PlenaryAgreementRequest = {
  order: number;
  orderText: string | null;
  /** Código del catálogo `plenaryOutcomes`. */
  outcome: string;
  /** Código del catálogo `plenaryVotes`. */
  vote: string | null;
  text: string;
  pointIds: string[];
  updatedAt: string | null;
};
