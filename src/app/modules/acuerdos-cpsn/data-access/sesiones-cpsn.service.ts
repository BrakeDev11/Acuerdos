import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { DeletedSession } from '@/app/core/models/papelera.model';
import { CpsnSession, CpsnSessionRequest } from '@/app/core/models/sesion-cpsn.model';

/** Sesiones de la CPSN, sus acuerdos y remisiones (`/cpsn-sessions`). */
@Injectable({ providedIn: 'root' })
export class SesionesCpsnService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/cpsn-sessions`;

  /**
   * Sesiones con sus acuerdos, puntos vinculados y remisiones.
   * @param periodo Año de la sesión; `null` trae todos.
   * @returns Sesiones de la más reciente a la más antigua (orden del backend).
   */
  listar(periodo: number | null): Observable<CpsnSession[]> {
    const params = periodo === null ? new HttpParams() : new HttpParams().set('period', periodo);
    return this.http.get<CpsnSession[]>(this.base, { params });
  }

  /**
   * Registra una sesión; el backend arma el número con el sufijo `-AAAA-CPSN/JNJ`.
   * @param solicitud Datos de la sesión y del acta.
   * @returns Sesión creada.
   */
  crear(solicitud: CpsnSessionRequest): Observable<CpsnSession> {
    return this.http.post<CpsnSession>(this.base, solicitud);
  }

  /**
   * Edita los datos de la sesión y del acta.
   * @param id Identificador de la sesión.
   * @param solicitud Datos completos, con `updatedAt` para el control de concurrencia.
   * @returns Sesión actualizada.
   */
  actualizar(id: string, solicitud: CpsnSessionRequest): Observable<CpsnSession> {
    return this.http.put<CpsnSession>(`${this.base}/${id}`, solicitud);
  }

  /**
   * Envía la sesión a la papelera. El backend responde 409 si tiene registros vinculados.
   * @param id Identificador de la sesión.
   */
  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /**
   * Sesiones de la papelera.
   * @param periodo Año de la sesión; `null` trae todos.
   * @returns Sesiones de la eliminación más reciente a la más antigua (orden del backend).
   */
  papelera(periodo: number | null): Observable<DeletedSession[]> {
    const params = periodo === null ? new HttpParams() : new HttpParams().set('period', periodo);
    return this.http.get<DeletedSession[]>(`${this.base}/trash`, { params });
  }

  /**
   * Restaura una sesión de la papelera.
   * @param id Identificador de la sesión.
   * @returns Sesión restaurada.
   */
  restaurar(id: string): Observable<CpsnSession> {
    return this.http.post<CpsnSession>(`${this.base}/${id}/restore`, null);
  }
}
