import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  AcuerdoConSesionNuevaRequest,
  AcuerdoCpsn,
  AcuerdoCpsnRequest,
} from '@/app/core/models/acuerdo.model';

/** Acuerdos de la CPSN (`/sesiones-cpsn/{id}/acuerdos` y `/acuerdos-cpsn`). */
@Injectable({ providedIn: 'root' })
export class AcuerdosCpsnService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /**
   * Registra un acuerdo en una sesión existente.
   * @param sesionId Identificador de la sesión CPSN.
   * @param solicitud Datos del acuerdo con los puntos que resuelve.
   * @returns Acuerdo creado.
   */
  registrar(sesionId: number, solicitud: AcuerdoCpsnRequest): Observable<AcuerdoCpsn> {
    return this.http.post<AcuerdoCpsn>(
      `${this.apiUrl}/sesiones-cpsn/${sesionId}/acuerdos`,
      solicitud
    );
  }

  /**
   * Crea la sesión y el acuerdo en una sola transacción (opción "Crear nueva sesión").
   * @param solicitud Datos de la sesión y del acuerdo.
   * @returns Acuerdo creado (trae el número de la sesión nueva).
   */
  registrarConSesionNueva(solicitud: AcuerdoConSesionNuevaRequest): Observable<AcuerdoCpsn> {
    return this.http.post<AcuerdoCpsn>(`${this.apiUrl}/acuerdos-cpsn/con-sesion-nueva`, solicitud);
  }

  /**
   * Edita un acuerdo.
   * @param id Identificador del acuerdo.
   * @param solicitud Datos completos, con `modificadoEn` para el control de concurrencia.
   * @returns Acuerdo actualizado.
   */
  actualizar(id: number, solicitud: AcuerdoCpsnRequest): Observable<AcuerdoCpsn> {
    return this.http.put<AcuerdoCpsn>(`${this.apiUrl}/acuerdos-cpsn/${id}`, solicitud);
  }

  /**
   * Elimina un acuerdo; sus puntos vuelven a "Pendiente CPSN".
   * @param id Identificador del acuerdo.
   */
  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/acuerdos-cpsn/${id}`);
  }
}
