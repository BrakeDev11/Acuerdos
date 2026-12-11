import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { SgReferral, SgReferralRequest } from '@/app/core/models/sesion-cpsn.model';

/** Oficios o informes de remisión a Secretaría General (`/sg-referrals`). */
@Injectable({ providedIn: 'root' })
export class RemisionesSgService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /**
   * Registra la remisión de los acuerdos de una sesión.
   * @param sesionId Identificador de la sesión CPSN.
   * @param solicitud Datos del oficio y acuerdos que incluye.
   * @returns Remisión creada.
   */
  registrar(sesionId: string, solicitud: SgReferralRequest): Observable<SgReferral> {
    return this.http.post<SgReferral>(
      `${this.apiUrl}/cpsn-sessions/${sesionId}/sg-referrals`,
      solicitud
    );
  }

  /**
   * Edita una remisión.
   * @param id Identificador de la remisión.
   * @param solicitud Datos completos, con `updatedAt` para el control de concurrencia.
   * @returns Remisión actualizada.
   */
  actualizar(id: string, solicitud: SgReferralRequest): Observable<SgReferral> {
    return this.http.put<SgReferral>(`${this.apiUrl}/sg-referrals/${id}`, solicitud);
  }

  /**
   * Anula una remisión; sus acuerdos vuelven a "Pendiente remitir a SG".
   * @param id Identificador de la remisión.
   */
  anular(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/sg-referrals/${id}`);
  }
}
