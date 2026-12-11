import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { SgMemo } from '@/app/core/models/acuerdo.model';
import { DeletedSession } from '@/app/core/models/papelera.model';
import {
  PlenarySession,
  PlenarySessionRequest,
  SgMemoRequest,
} from '@/app/core/models/sesion-pleno.model';

/** Sesiones del Pleno y sus memorandos SG (`/plenary-sessions`). */
@Injectable({ providedIn: 'root' })
export class SesionesPlenoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/plenary-sessions`;

  /**
   * Sesiones con sus acuerdos, puntos y memorandos.
   * @param periodo Año de la sesión; `null` trae todos.
   * @returns Sesiones en el orden del backend.
   */
  listar(periodo: number | null): Observable<PlenarySession[]> {
    const params = periodo === null ? new HttpParams() : new HttpParams().set('period', periodo);
    return this.http.get<PlenarySession[]>(this.base, { params });
  }

  /**
   * Registra una sesión; el backend arma el número con el sufijo `-AAAA-P/JNJ`.
   * @param solicitud Datos de la sesión, del acta y, opcionalmente, del memorando.
   * @returns Sesión creada.
   */
  crear(solicitud: PlenarySessionRequest): Observable<PlenarySession> {
    return this.http.post<PlenarySession>(this.base, solicitud);
  }

  /**
   * Edita los datos de la sesión y del acta.
   * @param id Identificador de la sesión.
   * @param solicitud Datos completos, con `updatedAt` para el control de concurrencia.
   * @returns Sesión actualizada.
   */
  actualizar(id: string, solicitud: PlenarySessionRequest): Observable<PlenarySession> {
    return this.http.put<PlenarySession>(`${this.base}/${id}`, solicitud);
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
  restaurar(id: string): Observable<PlenarySession> {
    return this.http.post<PlenarySession>(`${this.base}/${id}/restore`, null);
  }

  /**
   * Agrega un memorando SG a la sesión.
   * @param sesionId Identificador de la sesión.
   * @param solicitud Datos del memorando.
   * @returns Memorando creado.
   */
  crearMemorando(sesionId: string, solicitud: SgMemoRequest): Observable<SgMemo> {
    return this.http.post<SgMemo>(`${this.base}/${sesionId}/memos`, solicitud);
  }

  /**
   * Edita un memorando SG.
   * @param sesionId Identificador de la sesión.
   * @param memoId Identificador del memorando.
   * @param solicitud Datos completos, con `updatedAt`.
   * @returns Memorando actualizado.
   */
  actualizarMemorando(
    sesionId: string,
    memoId: string,
    solicitud: SgMemoRequest
  ): Observable<SgMemo> {
    return this.http.put<SgMemo>(`${this.base}/${sesionId}/memos/${memoId}`, solicitud);
  }

  /**
   * Elimina un memorando SG.
   * @param sesionId Identificador de la sesión.
   * @param memoId Identificador del memorando.
   */
  eliminarMemorando(sesionId: string, memoId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${sesionId}/memos/${memoId}`);
  }
}
