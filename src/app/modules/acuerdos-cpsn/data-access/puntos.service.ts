import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { Point, PointRequest } from '@/app/core/models/documento.model';
import { TracePoint } from '@/app/core/models/seguimiento.model';
import { PointTrace } from '@/app/core/models/traza.model';

/** Puntos de los documentos DSN (`/points`). */
@Injectable({ providedIn: 'root' })
export class PuntosService {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(APP_CONFIG).apiUrl}/points`;

  /**
   * Trazabilidad completa de un punto: resumen, documento, acuerdos CPSN y del Pleno y
   * ejecuciones.
   * @param puntoId Identificador del punto.
   * @returns Traza del punto.
   */
  traza(puntoId: string): Observable<PointTrace> {
    return this.http.get<PointTrace>(`${this.base}/${puntoId}/trace`);
  }

  /**
   * Puntos que aún esperan un acuerdo de la CPSN (selector del formulario de acuerdo).
   * @returns Puntos pendientes, en el orden del backend.
   */
  pendientesCpsn(): Observable<TracePoint[]> {
    return this.http.get<TracePoint[]>(`${this.base}/pending-cpsn`);
  }

  /**
   * Puntos con acuerdo CPSN que requiere Pleno y aún no tienen acuerdo del Pleno (selector del
   * formulario de acuerdo del Pleno).
   * @returns Puntos pendientes del Pleno, en el orden del backend.
   */
  pendientesPleno(): Observable<TracePoint[]> {
    return this.http.get<TracePoint[]>(`${this.base}/pending-plenary`);
  }

  /**
   * Edita un punto.
   * @param id Identificador del punto.
   * @param solicitud Datos del punto, con `updatedAt`.
   * @returns Punto actualizado.
   */
  actualizar(id: string, solicitud: PointRequest): Observable<Point> {
    return this.http.put<Point>(`${this.base}/${id}`, solicitud);
  }
}
