import { SeguimientoKpis, SeguimientoKpisDto } from '@/app/core/models/seguimiento.model';

/**
 * Indexa los totales de `GET /seguimiento/kpis` por etapa, para que cada tarjeta KPI se
 * relacione directamente con el filtro de estado.
 * @param dto Respuesta del backend.
 * @returns Totales por etapa.
 */
export function mapearKpis(dto: SeguimientoKpisDto): SeguimientoKpis {
  return {
    totalDocumentos: dto.totalDocumentos,
    totalPuntos: dto.totalPuntos,
    porEstado: {
      PENDIENTE_CPSN: dto.pendientesCpsn,
      PENDIENTE_PLENO: dto.pendientesPleno,
      PENDIENTE_EJECUCION: dto.enEjecucion,
      IMPLEMENTADO: dto.implementados,
      CIERRE_CONOCIMIENTO: dto.cierres,
    },
  };
}
