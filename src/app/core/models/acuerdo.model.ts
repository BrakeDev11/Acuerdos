import { FileInfo } from './archivo.model';
import { Stage } from './seguimiento.model';

/** Punto de un documento DSN tal como aparece dentro de un acuerdo (`PointSummaryDto`). */
export type PointSummary = {
  pointId: string;
  documentId: string;
  documentNumber: string;
  pointLabel: string;
  topic: string;
  description: string;
  stage: Stage;
  statusDetail: string;
};

/** Oficio de remisión a SG de un acuerdo CPSN (`SgReferralSummaryDto`). */
export type SgReferralSummary = {
  id: string;
  fullNumber: string;
  referralDate: string;
};

/** Acuerdo adoptado en una sesión de la CPSN (`CpsnAgreementDto`). */
export type CpsnAgreement = {
  id: string;
  sessionId: string;
  sessionNumber: string;
  sessionDate: string;
  order: number;
  /** P. ej. "Acuerdo Cuarto". */
  orderText: string;
  /** Código del catálogo `cpsnOutcomes`. */
  outcome: string;
  /** Código del catálogo `cpsnVotes`. */
  vote: string | null;
  voteDetail: string | null;
  routeCode: string | null;
  routeLabel: string | null;
  requiresReferral: boolean;
  text: string;
  points: PointSummary[];
  sgReferral: SgReferralSummary | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};

/**
 * Cuerpo de `POST /cpsn-sessions/{id}/agreements` y `PUT /cpsn-agreements/{id}`
 * (`CpsnAgreementRequestDto`). Si `outcome` es DEFERRED u OBSERVED, `vote` y `routeCode` van en
 * `null`; si `orderText` va en `null`, el backend lo sugiere según `order`.
 */
export type CpsnAgreementRequest = {
  order: number;
  orderText: string | null;
  outcome: string;
  vote: string | null;
  voteDetail: string | null;
  routeCode: string | null;
  text: string;
  pointIds: string[];
  updatedAt: string | null;
};

/** Datos de la sesión al crearla junto con un acuerdo (`CpsnSessionRequestDto`). */
export type CpsnSessionRequest = {
  period: number;
  sequence: string;
  sessionDate: string;
  sessionType: string;
  minutesSigned: boolean;
  minutesSignedDate: string | null;
  minutesReceived: boolean;
  minutesReceivedDate: string | null;
  /** `id` devuelto por `POST /files` para el PDF del acta; `null` sin PDF. */
  minutesFileId: string | null;
  updatedAt: string | null;
};

/** Cuerpo de `POST /cpsn-agreements/with-new-session`: crea la sesión y el acuerdo juntos. */
export type AgreementWithNewSessionRequest = {
  session: CpsnSessionRequest;
  agreement: CpsnAgreementRequest;
};

/** Acuerdo adoptado en una sesión del Pleno (`PlenaryAgreementDto`). */
export type PlenaryAgreement = {
  id: string;
  sessionId: string;
  sessionNumber: string;
  sessionDate: string;
  order: number;
  orderText: string;
  /** Código del catálogo `plenaryOutcomes`. */
  outcome: string;
  /** Código del catálogo `plenaryVotes`. */
  vote: string | null;
  text: string;
  points: PointSummary[];
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
  /** Avisos que no bloquean el registro (p. ej. un acuerdo CPSN sin remisión a SG). */
  warnings: string[] | null;
};

/** Memorando de Secretaría General que comunica los acuerdos de una sesión del Pleno (`SgMemoDto`). */
export type SgMemo = {
  id: string;
  sessionId: string;
  number: string;
  memoDate: string;
  description: string | null;
  file: FileInfo | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};

/** Acuerdo del Pleno en la traza: el acuerdo, el acta de la sesión y sus memorandos. */
export type PlenaryAgreementTrace = {
  agreement: PlenaryAgreement;
  minutesFile: FileInfo | null;
  memos: SgMemo[];
};

/**
 * Ordena acuerdos del más antiguo al más reciente, por fecha de sesión y luego por número de orden.
 * @param agreements Acuerdos a ordenar; no se modifica.
 * @returns Copia ordenada.
 */
export function sortBySession<T extends { sessionDate: string; order: number }>(
  agreements: readonly T[]
): T[] {
  return [...agreements].sort(
    (a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.order - b.order
  );
}
