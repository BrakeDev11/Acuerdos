import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  AgreementWithNewSessionRequest,
  CpsnAgreement,
  CpsnAgreementRequest,
} from '@/app/core/models/acuerdo.model';

/** Acuerdos de la CPSN (`/cpsn-sessions/{id}/agreements` y `/cpsn-agreements`). */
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
  registrar(sesionId: string, solicitud: CpsnAgreementRequest): Observable<CpsnAgreement> {
    return this.http.post<CpsnAgreement>(
      `${this.apiUrl}/cpsn-sessions/${sesionId}/agreements`,
      solicitud
    );
  }

  /**
   * Crea la sesión y el acuerdo en una sola transacción (casilla "Registrar nueva sesión CPSN").
   * @param solicitud Datos de la sesión y del acuerdo.
   * @returns Acuerdo creado (trae el número de la sesión nueva).
   */
  registrarConSesionNueva(solicitud: AgreementWithNewSessionRequest): Observable<CpsnAgreement> {
    return this.http.post<CpsnAgreement>(
      `${this.apiUrl}/cpsn-agreements/with-new-session`,
      solicitud
    );
  }

  /**
   * Edita un acuerdo.
   * @param id Identificador del acuerdo.
   * @param solicitud Datos completos, con `updatedAt` para el control de concurrencia.
   * @returns Acuerdo actualizado.
   */
  actualizar(id: string, solicitud: CpsnAgreementRequest): Observable<CpsnAgreement> {
    return this.http.put<CpsnAgreement>(`${this.apiUrl}/cpsn-agreements/${id}`, solicitud);
  }

  /**
   * Elimina un acuerdo; sus puntos vuelven a "Pendiente CPSN".
   * @param id Identificador del acuerdo.
   */
  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/cpsn-agreements/${id}`);
  }

  /**
   * Acuerdos CPSN que aún no se remitieron a Secretaría General.
   * @returns Acuerdos pendientes de remisión.
   */
  pendientesRemision(): Observable<CpsnAgreement[]> {
    return this.http.get<CpsnAgreement[]>(`${this.apiUrl}/cpsn-agreements/pending-referral`);
  }
}
