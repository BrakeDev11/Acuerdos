import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { Page, PageRequest } from '@/app/core/models/page.model';
import {
  FormatoExportacion,
  SeguimientoFiltros,
  SeguimientoKpis,
  SeguimientoKpisDto,
  TrazaPuntoFila,
} from '@/app/core/models/seguimiento.model';
import { ArchivoDescargado, nombreDesdeContentDisposition } from '@/app/shared/utils/descarga';
import { mapearKpis } from './seguimiento-kpis.mapper';

/** Matriz de seguimiento: filas, KPIs y exportación (`/seguimiento`). */
@Injectable({ providedIn: 'root' })
export class SeguimientoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/seguimiento`;

  /**
   * Consulta una página de la matriz.
   * @param filtros Período, estado, ruta y texto.
   * @param pagina Página (desde 0), tamaño y orden.
   * @returns Página de puntos con su traza.
   */
  listar(filtros: SeguimientoFiltros, pagina: PageRequest): Observable<Page<TrazaPuntoFila>> {
    let params = parametrosDeFiltros(filtros).set('page', pagina.page).set('size', pagina.size);
    if (pagina.sort) {
      params = params.set('sort', pagina.sort);
    }
    return this.http.get<Page<TrazaPuntoFila>>(this.base, { params });
  }

  /**
   * Totales para las tarjetas KPI.
   * @param periodo Año, o `null` para todos.
   * @returns Totales por etapa.
   */
  kpis(periodo: number | null): Observable<SeguimientoKpis> {
    const params = periodo === null ? new HttpParams() : new HttpParams().set('periodo', periodo);
    return this.http.get<SeguimientoKpisDto>(`${this.base}/kpis`, { params }).pipe(map(mapearKpis));
  }

  /**
   * Exporta la matriz con los filtros activos (19 columnas del maquetado).
   * @param formato `xlsx` o `csv`.
   * @param filtros Filtros activos.
   * @returns Archivo con el nombre que indica el servidor.
   */
  exportar(
    formato: FormatoExportacion,
    filtros: SeguimientoFiltros
  ): Observable<ArchivoDescargado> {
    const params = parametrosDeFiltros(filtros).set('formato', formato);
    return this.http
      .get(`${this.base}/exportar`, { params, responseType: 'blob', observe: 'response' })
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
export function parametrosDeFiltros(filtros: SeguimientoFiltros): HttpParams {
  let params = new HttpParams();
  if (filtros.periodo !== null) {
    params = params.set('periodo', filtros.periodo);
  }
  if (filtros.estado) {
    params = params.set('estado', filtros.estado);
  }
  if (filtros.ruta) {
    params = params.set('ruta', filtros.ruta);
  }
  const q = filtros.q.trim();
  if (q) {
    params = params.set('q', q);
  }
  return params;
}
