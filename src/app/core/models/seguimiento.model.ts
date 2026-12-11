/** Etapa del punto; es el valor del filtro "Estado" y de los KPIs. */
export type Stage =
  | 'PENDING_CPSN'
  | 'PENDING_PLENARY'
  | 'PENDING_EXECUTION'
  | 'IMPLEMENTED'
  | 'CLOSED_ACKNOWLEDGED';

/** Etapas en el orden del flujo. */
export const STAGES: readonly Stage[] = [
  'PENDING_CPSN',
  'PENDING_PLENARY',
  'PENDING_EXECUTION',
  'IMPLEMENTED',
  'CLOSED_ACKNOWLEDGED',
];

/**
 * Fila de la matriz: un punto con su traza (`TracePointDto`). También la devuelven
 * `GET /points/pending-cpsn` y `GET /points/pending-plenary`.
 */
export type TracePoint = {
  pointId: string;
  documentId: string;
  documentNumber: string;
  /** Fecha de negocio `yyyy-MM-dd`. */
  documentDate: string;
  period: number;
  pointOrder: number;
  call: string | null;
  documentSubject: string | null;
  /** "Punto Único" o "Punto i de n". */
  pointLabel: string;
  topic: string;
  description: string;
  observations: string | null;
  cpsnSessionId: string | null;
  cpsnSessionNumber: string | null;
  cpsnSessionDate: string | null;
  cpsnAgreementId: string | null;
  cpsnAgreementOrder: string | null;
  /** Código del catálogo `cpsnOutcomes`. */
  cpsnOutcome: string | null;
  /** Código del catálogo `cpsnVotes`. */
  cpsnVote: string | null;
  routeCode: string | null;
  routeLabel: string | null;
  sgReferralNumber: string | null;
  sgReferralDate: string | null;
  plenarySessionId: string | null;
  plenarySessionNumber: string | null;
  plenarySessionDate: string | null;
  plenaryAgreementId: string | null;
  plenaryAgreementOrder: string | null;
  /** Código del catálogo `plenaryOutcomes`. */
  plenaryOutcome: string | null;
  /** Código del catálogo `plenaryVotes`. */
  plenaryVote: string | null;
  memoNumber: string | null;
  executionCount: number;
  lastAction: string | null;
  stage: Stage;
  /** Código para el texto y color del badge (catálogo `statusDetails`). */
  statusDetail: string;
};

/** Filtros de la matriz. `null` o vacío significa "Todos". */
export type TrackingFilters = {
  period: number | null;
  stage: Stage | null;
  route: string | null;
  q: string;
};

/** Respuesta de `GET /tracking/kpis` (`KpiDto`). */
export type KpiDto = {
  period: number | null;
  totalDocuments: number;
  totalPoints: number;
  pendingCpsn: number;
  pendingPlenary: number;
  inExecution: number;
  implemented: number;
  closed: number;
};

/**
 * Totales para las tarjetas KPI, indexados por etapa. El menú lateral solo usa la suma de
 * PENDING_CPSN y PENDING_PLENARY (documentos pendientes).
 */
export type Kpis = {
  totalDocuments: number;
  totalPoints: number;
  byStage: Record<Stage, number>;
};

/**
 * Formato de exportación de la matriz que acepta el backend. La pantalla de Seguimiento solo
 * ofrece `xlsx`; `csv` se mantiene porque la API lo sigue soportando.
 */
export type ExportFormat = 'xlsx' | 'csv';
