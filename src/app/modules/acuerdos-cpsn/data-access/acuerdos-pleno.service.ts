import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { PlenaryAgreement } from '@/app/core/models/acuerdo.model';
import { PlenaryAgreementRequest } from '@/app/core/models/sesion-pleno.model';

/** Acuerdos del Pleno (`/plenary-sessions/{id}/agreements` y `/plenary-agreements`). */
@Injectable({ providedIn: 'root' })
export class AcuerdosPlenoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /**
   * Registra un acuerdo del Pleno sobre uno o varios puntos.
   * @param sesionId Identificador de la sesión del Pleno.
   * @param solicitud Datos del acuerdo con los puntos que resuelve.
   * @returns Acuerdo creado; puede traer `warnings[]` que no bloquean.
   */
  registrar(sesionId: string, solicitud: PlenaryAgreementRequest): Observable<PlenaryAgreement> {
    return this.http.post<PlenaryAgreement>(
      `${this.apiUrl}/plenary-sessions/${sesionId}/agreements`,
      solicitud
    );
  }

  /**
   * Edita un acuerdo del Pleno.
   * @param id Identificador del acuerdo.
   * @param solicitud Datos completos, con `updatedAt`.
   * @returns Acuerdo actualizado.
   */
  actualizar(id: string, solicitud: PlenaryAgreementRequest): Observable<PlenaryAgreement> {
    return this.http.put<PlenaryAgreement>(`${this.apiUrl}/plenary-agreements/${id}`, solicitud);
  }

  /**
   * Elimina un acuerdo del Pleno; sus puntos vuelven a "Pendiente Pleno".
   * @param id Identificador del acuerdo.
   */
  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/plenary-agreements/${id}`);
  }
}
