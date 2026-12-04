import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { PuntoPendiente } from '@/app/core/models/acuerdo.model';
import { TrazaPunto } from '@/app/core/models/traza.model';

/** Puntos de los documentos DSN (`/puntos`). */
@Injectable({ providedIn: 'root' })
export class PuntosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/puntos`;

  /**
   * Trazabilidad completa de un punto: resumen, documento, acuerdos CPSN y del Pleno y
   * ejecuciones.
   * @param puntoId Identificador del punto.
   * @returns Traza del punto.
   */
  traza(puntoId: number): Observable<TrazaPunto> {
    return this.http.get<TrazaPunto>(`${this.base}/${puntoId}/traza`);
  }

  /**
   * Puntos que aún esperan un acuerdo de la CPSN (selector del formulario de acuerdo).
   * @returns Puntos pendientes, en el orden del backend.
   */
  pendientesCpsn(): Observable<PuntoPendiente[]> {
    return this.http.get<PuntoPendiente[]>(`${this.base}/pendientes-cpsn`);
  }
}
