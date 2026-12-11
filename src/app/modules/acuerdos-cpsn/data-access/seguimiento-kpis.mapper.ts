import { KpiDto, Kpis } from '@/app/core/models/seguimiento.model';

/**
 * Indexa los totales de `GET /tracking/kpis` por etapa, para que cada tarjeta KPI se relacione
 * directamente con el filtro de estado.
 * @param dto Respuesta del backend.
 * @returns Totales por etapa.
 */
export function mapearKpis(dto: KpiDto): Kpis {
  return {
    totalDocuments: dto.totalDocuments,
    totalPoints: dto.totalPoints,
    byStage: {
      PENDING_CPSN: dto.pendingCpsn,
      PENDING_PLENARY: dto.pendingPlenary,
      PENDING_EXECUTION: dto.inExecution,
      IMPLEMENTED: dto.implemented,
      CLOSED_ACKNOWLEDGED: dto.closed,
    },
  };
}
