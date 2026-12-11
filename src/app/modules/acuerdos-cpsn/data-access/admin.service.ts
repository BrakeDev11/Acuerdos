import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  AuditEntry,
  AuditEntryDto,
  AuditFilters,
  RouteRequest,
  TopicRequest,
} from '@/app/core/models/admin.model';
import { Route, Topic } from '@/app/core/models/catalogos.model';
import { Page } from '@/app/core/models/page.model';
import { normalizarAuditoria } from '../admin/auditoria.util';

/** Administración de catálogos y auditoría (`/admin/**`, solo rol ADMIN). */
@Injectable({ providedIn: 'root' })
export class AdminService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${inject(APP_CONFIG).apiUrl}/admin`;

  /**
   * Todas las materias, incluidas las inactivas.
   * @returns Materias del catálogo.
   */
  listarMaterias(): Observable<Topic[]> {
    return this.http.get<Topic[]>(`${this.apiUrl}/topics`);
  }

  /**
   * Crea una materia.
   * @param solicitud Datos de la materia.
   * @returns Materia creada.
   */
  crearMateria(solicitud: TopicRequest): Observable<Topic> {
    return this.http.post<Topic>(`${this.apiUrl}/topics`, solicitud);
  }

  /**
   * Edita o desactiva una materia.
   * @param id Identificador de la materia.
   * @param solicitud Datos completos.
   * @returns Materia actualizada.
   */
  actualizarMateria(id: string, solicitud: TopicRequest): Observable<Topic> {
    return this.http.put<Topic>(`${this.apiUrl}/topics/${id}`, solicitud);
  }

  /**
   * Todas las rutas o destinos, incluidas las inactivas.
   * @returns Rutas del catálogo.
   */
  listarRutas(): Observable<Route[]> {
    return this.http.get<Route[]>(`${this.apiUrl}/routes`);
  }

  /**
   * Crea una ruta.
   * @param solicitud Datos de la ruta, con su código.
   * @returns Ruta creada.
   */
  crearRuta(solicitud: RouteRequest): Observable<Route> {
    return this.http.post<Route>(`${this.apiUrl}/routes`, solicitud);
  }

  /**
   * Edita o desactiva una ruta.
   * @param codigo Código de la ruta.
   * @param solicitud Datos completos.
   * @returns Ruta actualizada.
   */
  actualizarRuta(codigo: string, solicitud: RouteRequest): Observable<Route> {
    return this.http.put<Route>(`${this.apiUrl}/routes/${encodeURIComponent(codigo)}`, solicitud);
  }

  /**
   * Historial de cambios, paginado y filtrado.
   * @param filtros Tabla, registro, usuario y rango de fechas.
   * @param page Página (desde 0).
   * @param size Registros por página.
   * @returns Página de registros normalizados.
   */
  auditoria(filtros: AuditFilters, page: number, size: number): Observable<Page<AuditEntry>> {
    let params = new HttpParams().set('page', page).set('size', size);
    for (const [clave, valor] of Object.entries(filtros)) {
      if (valor !== null && valor !== '') {
        params = params.set(clave, String(valor));
      }
    }
    return this.http
      .get<Page<AuditEntryDto>>(`${this.apiUrl}/audit`, { params })
      .pipe(map(normalizarAuditoria));
  }
}
