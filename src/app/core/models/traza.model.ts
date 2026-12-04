import { AcuerdoCpsn, TrazaAcuerdoPleno } from './acuerdo.model';
import { DocumentoDetalle } from './documento.model';
import { Ejecucion } from './ejecucion.model';
import { TrazaPuntoFila } from './seguimiento.model';

/** Resumen del punto: la fila de la matriz más los identificadores y datos del Pleno. */
export type TrazaResumen = TrazaPuntoFila & {
  documentoAsunto: string;
  cpsnAcuerdoId: number | null;
  cpsnSesionId: number | null;
  plenoAcuerdoId: number | null;
  plenoAcuerdoOrden: string | null;
  plenoSesionId: number | null;
  plenoSesionFecha: string | null;
  plenoVotacion: string | null;
};

/** Respuesta de `GET /puntos/{id}/traza`. */
export type TrazaPunto = {
  resumen: TrazaResumen;
  documento: DocumentoDetalle;
  /** Todos los acuerdos CPSN del punto (diferidos, observados y el vigente). */
  acuerdosCpsn: AcuerdoCpsn[];
  acuerdosPleno: TrazaAcuerdoPleno[];
  ejecuciones: Ejecucion[];
};
