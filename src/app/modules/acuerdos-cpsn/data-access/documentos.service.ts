import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  DocumentDetail,
  DocumentFilters,
  DocumentProgressRow,
  DocumentRequest,
  Point,
  PointRequest,
} from '@/app/core/models/documento.model';

/** Documentos DSN y sus puntos (`/documents`). */
@Injectable({ providedIn: 'root' })
export class DocumentosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/documents`;

  /**
   * Bandeja de documentos con su avance y sus puntos.
   * @param filtros Período, avance y búsqueda libre.
   * @returns Documentos del más reciente al más antiguo (orden del backend).
   */
  listar(filtros: DocumentFilters): Observable<DocumentProgressRow[]> {
    let params = new HttpParams();
    if (filtros.period !== null) {
      params = params.set('period', filtros.period);
    }
    if (filtros.progress !== 'ALL') {
      params = params.set('progress', filtros.progress);
    }
    if (filtros.q.trim()) {
      params = params.set('q', filtros.q.trim());
    }
    return this.http.get<DocumentProgressRow[]>(this.base, { params });
  }

  /**
   * Documento con sus puntos.
   * @param id Identificador del documento.
   * @returns Detalle del documento.
   */
  obtener(id: string): Observable<DocumentDetail> {
    return this.http.get<DocumentDetail>(`${this.base}/${id}`);
  }

  /**
   * Crea el documento con sus puntos en una sola transacción.
   * @param solicitud Datos del documento y al menos un punto.
   * @returns Documento creado.
   */
  crear(solicitud: DocumentRequest): Observable<DocumentDetail> {
    return this.http.post<DocumentDetail>(this.base, solicitud);
  }

  /**
   * Edita el documento y sus puntos (agrega, modifica y retira).
   * @param id Identificador del documento.
   * @param solicitud Datos completos, con `updatedAt` para el control de concurrencia.
   * @param forzar `true` para retirar puntos que ya tienen acuerdos (solo ADMIN).
   * @returns Documento actualizado.
   */
  actualizar(id: string, solicitud: DocumentRequest, forzar = false): Observable<DocumentDetail> {
    const params = forzar ? new HttpParams().set('force', true) : new HttpParams();
    return this.http.put<DocumentDetail>(`${this.base}/${id}`, solicitud, { params });
  }

  /**
   * Eliminación lógica del documento.
   * @param id Identificador del documento.
   * @param forzar `true` para eliminarlo aunque tenga acuerdos (solo ADMIN; el backend lo valida).
   */
  eliminar(id: string, forzar = false): Observable<void> {
    const params = forzar ? new HttpParams().set('force', true) : new HttpParams();
    return this.http.delete<void>(`${this.base}/${id}`, { params });
  }

  /**
   * Agrega un punto a un documento existente.
   * @param documentoId Identificador del documento.
   * @param solicitud Datos del punto.
   * @returns Punto creado.
   */
  agregarPunto(documentoId: string, solicitud: PointRequest): Observable<Point> {
    return this.http.post<Point>(`${this.base}/${documentoId}/points`, solicitud);
  }
}
