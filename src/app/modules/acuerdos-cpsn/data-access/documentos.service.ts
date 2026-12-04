import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  DocumentoBandeja,
  DocumentoDetalle,
  DocumentoRequest,
  DocumentosFiltros,
} from '@/app/core/models/documento.model';

/** Documentos DSN y sus puntos (`/documentos`). */
@Injectable({ providedIn: 'root' })
export class DocumentosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/documentos`;

  /**
   * Bandeja de documentos con su avance y sus puntos.
   * @param filtros Período, avance y búsqueda libre.
   * @returns Documentos del más reciente al más antiguo (orden del backend).
   */
  listar(filtros: DocumentosFiltros): Observable<DocumentoBandeja[]> {
    let params = new HttpParams();
    if (filtros.periodo !== null) {
      params = params.set('periodo', filtros.periodo);
    }
    if (filtros.avance !== 'TODOS') {
      params = params.set('avance', filtros.avance);
    }
    if (filtros.q.trim()) {
      params = params.set('q', filtros.q.trim());
    }
    return this.http.get<DocumentoBandeja[]>(this.base, { params });
  }

  /**
   * Documento con sus puntos.
   * @param id Identificador del documento.
   * @returns Detalle del documento.
   */
  obtener(id: number): Observable<DocumentoDetalle> {
    return this.http.get<DocumentoDetalle>(`${this.base}/${id}`);
  }

  /**
   * Crea el documento con sus puntos en una sola transacción.
   * @param solicitud Datos del documento y al menos un punto.
   * @returns Documento creado.
   */
  crear(solicitud: DocumentoRequest): Observable<DocumentoDetalle> {
    return this.http.post<DocumentoDetalle>(this.base, solicitud);
  }

  /**
   * Edita el documento y sus puntos (agrega, modifica y retira).
   * @param id Identificador del documento.
   * @param solicitud Datos completos, con `modificadoEn` para el control de concurrencia.
   * @returns Documento actualizado.
   */
  actualizar(id: number, solicitud: DocumentoRequest): Observable<DocumentoDetalle> {
    return this.http.put<DocumentoDetalle>(`${this.base}/${id}`, solicitud);
  }

  /**
   * Eliminación lógica del documento.
   * @param id Identificador del documento.
   * @param forzar `true` para eliminarlo aunque tenga acuerdos (solo ADMIN; el backend lo valida).
   */
  eliminar(id: number, forzar = false): Observable<void> {
    const params = forzar ? new HttpParams().set('forzar', true) : new HttpParams();
    return this.http.delete<void>(`${this.base}/${id}`, { params });
  }
}
