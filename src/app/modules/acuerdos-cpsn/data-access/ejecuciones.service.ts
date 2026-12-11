import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { Execution, ExecutionRequest } from '@/app/core/models/ejecucion.model';

/** Acciones de ejecución de la DSN sobre un punto (`/points/{id}/executions`, `/executions`). */
@Injectable({ providedIn: 'root' })
export class EjecucionesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  /**
   * Historial de acciones de ejecución de un punto.
   * @param puntoId Identificador del punto.
   * @returns Ejecuciones en el orden del backend.
   */
  listar(puntoId: string): Observable<Execution[]> {
    return this.http.get<Execution[]>(`${this.apiUrl}/points/${puntoId}/executions`);
  }

  /**
   * Registra una acción de ejecución; el backend arma el `origin`.
   * @param puntoId Identificador del punto.
   * @param solicitud Datos de la acción.
   * @returns Ejecución creada.
   */
  registrar(puntoId: string, solicitud: ExecutionRequest): Observable<Execution> {
    return this.http.post<Execution>(`${this.apiUrl}/points/${puntoId}/executions`, solicitud);
  }

  /**
   * Edita una acción de ejecución.
   * @param id Identificador de la ejecución.
   * @param solicitud Datos completos, con `updatedAt`.
   * @returns Ejecución actualizada.
   */
  actualizar(id: string, solicitud: ExecutionRequest): Observable<Execution> {
    return this.http.put<Execution>(`${this.apiUrl}/executions/${id}`, solicitud);
  }

  /**
   * Elimina una acción de ejecución.
   * @param id Identificador de la ejecución.
   */
  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/executions/${id}`);
  }
}
