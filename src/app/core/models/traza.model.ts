import { CpsnAgreement, PlenaryAgreementTrace } from './acuerdo.model';
import { DocumentDetail } from './documento.model';
import { Execution } from './ejecucion.model';
import { TracePoint } from './seguimiento.model';

/** Respuesta de `GET /points/{id}/trace` (`PointTraceDto`). */
export type PointTrace = {
  summary: TracePoint;
  document: DocumentDetail;
  /** Todos los acuerdos CPSN del punto (diferidos, observados y el vigente). */
  cpsnAgreements: CpsnAgreement[];
  plenaryAgreements: PlenaryAgreementTrace[];
  executions: Execution[];
};
