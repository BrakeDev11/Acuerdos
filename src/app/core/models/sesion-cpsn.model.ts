import type { CpsnAgreement } from './acuerdo.model';
import { FileInfo } from './archivo.model';
import { DocumentType } from './documento.model';

export type { CpsnSessionRequest } from './acuerdo.model';

/** Oficio o informe con el que la CPSN remite acuerdos a Secretaría General (`SgReferralDto`). */
export type SgReferral = {
  id: string;
  sessionId: string;
  documentType: DocumentType;
  /** Sin prefijo, p. ej. "008-2026-CPSN/JNJ". */
  number: string;
  /** Con prefijo, p. ej. "OFICIO N° 008-2026-CPSN/JNJ". */
  fullNumber: string;
  referralDate: string;
  description: string | null;
  file: FileInfo | null;
  /** Acuerdos de la sesión que incluye el oficio. */
  agreementIds: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};

/** Cuerpo de `POST /cpsn-sessions/{id}/sg-referrals` y `PUT /sg-referrals/{id}`. */
export type SgReferralRequest = {
  documentType: DocumentType;
  /** Sin prefijo, p. ej. "003-2026-CPSN/JNJ". */
  number: string;
  referralDate: string;
  description: string;
  fileId: string | null;
  agreementIds: string[];
  updatedAt: string | null;
};

/** Sesión de la CPSN con sus acuerdos y remisiones (`CpsnSessionDto`). */
export type CpsnSession = {
  id: string;
  period: number;
  /** Solo dígitos, p. ej. "002". */
  sequence: string;
  /** P. ej. "002-2026-CPSN/JNJ". */
  fullNumber: string;
  sessionDate: string;
  /** Código del catálogo `sessionTypes`. */
  sessionType: string;
  minutesSigned: boolean;
  minutesSignedDate: string | null;
  minutesReceived: boolean;
  minutesReceivedDate: string | null;
  minutesFile: FileInfo | null;
  agreements: CpsnAgreement[];
  sgReferrals: SgReferral[];
  createdBy: string;
  createdAt: string;
  updatedAt: string | null;
};
