import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { Page, PageRequest } from '@/app/core/models/page.model';
import {
  ExportFormat,
  KpiDto,
  Kpis,
  TracePoint,
  TrackingFilters,
} from '@/app/core/models/seguimiento.model';
import { ArchivoDescargado, nombreDesdeContentDisposition } from '@/app/shared/utils/descarga.util';
import { mapearKpis } from './seguimiento-kpis.mapper';

/** Matriz de seguimiento: filas, KPIs y exportación (`/tracking`). */
@Injectable({ providedIn: 'root' })
export class SeguimientoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/tracking`;

  /**
   * Consulta una página de la matriz.
   * @param filtros Período, etapa, ruta y texto.
   * @param pagina Página (desde 0), tamaño y orden.
   * @returns Página de puntos con su traza.
   */
  listar(filtros: TrackingFilters, pagina: PageRequest): Observable<Page<TracePoint>> {
    let params = parametrosDeFiltros(filtros).set('page', pagina.page).set('size', pagina.size);
    if (pagina.sort) {
      params = params.set('sort', pagina.sort);
    }
    return this.http.get<Page<TracePoint>>(this.base, { params });
  }

  /**
   * Totales para las tarjetas KPI.
   * @param periodo Año, o `null` para todos.
   * @returns Totales por etapa.
   */
  kpis(periodo: number | null): Observable<Kpis> {
    const params = periodo === null ? new HttpParams() : new HttpParams().set('period', periodo);
    return this.http.get<KpiDto>(`${this.base}/kpis`, { params }).pipe(map(mapearKpis));
  }

  /**
   * Exporta la matriz con los filtros activos (19 columnas del maquetado).
   * @param formato `xlsx` o `csv`.
   * @param filtros Filtros activos.
   * @returns Archivo con el nombre que indica el servidor.
   */
  exportar(formato: ExportFormat, filtros: TrackingFilters): Observable<ArchivoDescargado> {
    const params = parametrosDeFiltros(filtros).set('format', formato);
    return this.http
      .get(`${this.base}/export`, { params, responseType: 'blob', observe: 'response' })
      .pipe(
        map((respuesta) => ({
          contenido: respuesta.body ?? new Blob(),
          nombre: nombreDesdeContentDisposition(
            respuesta.headers.get('Content-Disposition'),
            `matriz-seguimiento.${formato}`
          ),
        }))
      );
  }
}

/**
 * Convierte los filtros en parámetros de consulta, omitiendo los vacíos ("Todos").
 * @param filtros Filtros de la matriz.
 * @returns Parámetros HTTP.
 */
export function parametrosDeFiltros(filtros: TrackingFilters): HttpParams {
  let params = new HttpParams();
  if (filtros.period !== null) {
    params = params.set('period', filtros.period);
  }
  if (filtros.stage) {
    params = params.set('stage', filtros.stage);
  }
  if (filtros.route) {
    params = params.set('route', filtros.route);
  }
  const q = filtros.q.trim();
  if (q) {
    params = params.set('q', q);
  }
  return params;
}
