import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { ArchiveDocument, ArchiveFilters } from '@/app/core/models/repositorio.model';
import { ordenarExpedientes } from '../repository/repositorio.util';

/** Expediente documental por documento DSN (`GET /document-archive`). */
@Injectable({ providedIn: 'root' })
export class RepositorioService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/document-archive`;

  /**
   * PDFs agrupados por documento DSN.
   * @param filtros Tipo de archivo, texto y, opcionalmente, un documento.
   * @returns Expedientes con sus archivos en el orden del flujo.
   */
  listar(filtros: ArchiveFilters): Observable<ArchiveDocument[]> {
    let params = new HttpParams();
    if (filtros.type) {
      params = params.set('type', filtros.type);
    }
    if (filtros.q.trim()) {
      params = params.set('q', filtros.q.trim());
    }
    if (filtros.documentId) {
      params = params.set('documentId', filtros.documentId);
    }
    return this.http.get<ArchiveDocument[]>(this.base, { params }).pipe(map(ordenarExpedientes));
  }
}
