import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { RemisionSg, RemisionSgRequest } from '@/app/core/models/sesion-cpsn.model';

/** Oficios o informes de remisión a Secretaría General (`/remisiones-sg`). */
@Injectable({ providedIn: 'root' })
export class RemisionesSgService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /**
   * Registra la remisión de uno o varios acuerdos de una sesión.
   * @param sesionId Identificador de la sesión CPSN.
   * @param solicitud Datos del oficio y acuerdos que incluye.
   * @returns Remisión creada.
   */
  registrar(sesionId: number, solicitud: RemisionSgRequest): Observable<RemisionSg> {
    return this.http.post<RemisionSg>(
      `${this.apiUrl}/sesiones-cpsn/${sesionId}/remisiones`,
      solicitud
    );
  }

  /**
   * Edita una remisión.
   * @param id Identificador de la remisión.
   * @param solicitud Datos completos, con `modificadoEn` para el control de concurrencia.
   * @returns Remisión actualizada.
   */
  actualizar(id: number, solicitud: RemisionSgRequest): Observable<RemisionSg> {
    return this.http.put<RemisionSg>(`${this.apiUrl}/remisiones-sg/${id}`, solicitud);
  }

  /**
   * Anula una remisión; sus acuerdos vuelven a "Pendiente remitir a SG".
   * @param id Identificador de la remisión.
   */
  anular(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/remisiones-sg/${id}`);
  }
}
