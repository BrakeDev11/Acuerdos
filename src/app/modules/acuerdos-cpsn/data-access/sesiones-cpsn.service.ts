import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { SesionCpsn, SesionCpsnRequest } from '@/app/core/models/sesion-cpsn.model';

/** Sesiones de la CPSN, sus acuerdos y remisiones (`/sesiones-cpsn`). */
@Injectable({ providedIn: 'root' })
export class SesionesCpsnService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/sesiones-cpsn`;

  /**
   * Sesiones con sus acuerdos, puntos vinculados y remisiones.
   * @param periodo Año de la sesión; `null` trae todos.
   * @returns Sesiones de la más reciente a la más antigua (orden del backend).
   */
  listar(periodo: number | null): Observable<SesionCpsn[]> {
    const params = periodo === null ? new HttpParams() : new HttpParams().set('periodo', periodo);
    return this.http.get<SesionCpsn[]>(this.base, { params });
  }

  /**
   * Registra una sesión; el backend arma el número con el sufijo `-AAAA-CPSN/JNJ`.
   * @param solicitud Datos de la sesión y del acta.
   * @returns Sesión creada.
   */
  crear(solicitud: SesionCpsnRequest): Observable<SesionCpsn> {
    return this.http.post<SesionCpsn>(this.base, solicitud);
  }

  /**
   * Edita los datos de la sesión y del acta.
   * @param id Identificador de la sesión.
   * @param solicitud Datos completos, con `modificadoEn` para el control de concurrencia.
   * @returns Sesión actualizada.
   */
  actualizar(id: number, solicitud: SesionCpsnRequest): Observable<SesionCpsn> {
    return this.http.put<SesionCpsn>(`${this.base}/${id}`, solicitud);
  }

  /**
   * Eliminación lógica de la sesión.
   * @param id Identificador de la sesión.
   * @param forzar `true` para eliminarla aunque tenga acuerdos (solo ADMIN; el backend lo valida).
   */
  eliminar(id: number, forzar = false): Observable<void> {
    const params = forzar ? new HttpParams().set('forzar', true) : new HttpParams();
    return this.http.delete<void>(`${this.base}/${id}`, { params });
  }
}
