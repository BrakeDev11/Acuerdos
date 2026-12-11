import { HttpClient, HttpEventType } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { filter, map, Observable } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { FileInfo, FileUpload } from '@/app/core/models/archivo.model';

/**
 * PDFs del módulo. Se manejan como flujos binarios (`blob`) sin exponer rutas de disco
 * (estándar OTIGD §5).
 */
@Injectable({ providedIn: 'root' })
export class ArchivosService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);

  /**
   * Sube un PDF (primer paso del registro: luego el formulario envía el `id` recibido).
   * @param archivo PDF ya validado en el cliente.
   * @returns Avance de la subida y, al terminar, los metadatos del archivo.
   */
  subir(archivo: File): Observable<FileUpload> {
    const form = new FormData();
    // Sin Content-Type explícito: el navegador agrega el boundary del multipart.
    form.append('file', archivo);

    return this.http
      .post<FileInfo>(`${this.config.apiUrl}/files`, form, {
        reportProgress: true,
        observe: 'events',
      })
      .pipe(
        filter(
          (evento) =>
            evento.type === HttpEventType.UploadProgress || evento.type === HttpEventType.Response
        ),
        map((evento): FileUpload => {
          if (evento.type === HttpEventType.Response) {
            if (!evento.body) {
              throw new Error('El servidor no devolvió los datos del archivo.');
            }
            return { state: 'done', file: evento.body };
          }
          const total = evento.total ?? archivo.size;
          return {
            state: 'uploading',
            progress: total > 0 ? Math.round((evento.loaded / total) * 100) : 0,
          };
        })
      );
  }

  /**
   * Reemplaza el PDF o corrige su nombre visible (`PUT /files/{id}`, multipart).
   * @param id Identificador del archivo.
   * @param cambios Nuevo PDF y/o nuevo nombre; al menos uno.
   * @param cambios.archivo PDF ya validado que reemplaza al actual (campo `file`).
   * @param cambios.nombre Nombre visible corregido (campo `name`).
   * @returns Metadatos actualizados del archivo.
   */
  actualizar(
    id: string,
    cambios: { archivo?: File | null; nombre?: string | null }
  ): Observable<FileInfo> {
    const form = new FormData();
    if (cambios.archivo) {
      form.append('file', cambios.archivo);
    }
    if (cambios.nombre) {
      form.append('name', cambios.nombre);
    }
    return this.http.put<FileInfo>(`${this.config.apiUrl}/files/${id}`, form);
  }

  /**
   * Descarga el contenido del PDF para el visor. El endpoint exige el token, por eso no se usa
   * la URL directa en un `iframe`.
   * @param id Identificador del archivo.
   * @returns Contenido binario del PDF.
   */
  contenido(id: string): Observable<Blob> {
    return this.http.get(`${this.config.apiUrl}/files/${id}/content`, {
      responseType: 'blob',
    });
  }
}
