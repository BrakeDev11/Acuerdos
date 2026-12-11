import { inject, Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { PdfViewerData, PdfViewerDialogComponent } from './pdf-viewer-dialog.component';

/** Abre el visor de PDF desde cualquier pantalla. */
@Injectable({ providedIn: 'root' })
export class PdfViewerService {
  private readonly dialog = inject(MatDialog);

  /**
   * Muestra un PDF del servidor.
   * @param archivoId Identificador del archivo.
   * @param referencia Documento al que pertenece (p. ej. el número del informe o del acta).
   * @param nombreArchivo Nombre del archivo, si se conoce.
   */
  abrir(archivoId: string, referencia: string, nombreArchivo?: string | null): void {
    this.dialog.open<PdfViewerDialogComponent, PdfViewerData>(PdfViewerDialogComponent, {
      data: { archivoId, referencia, nombreArchivo: nombreArchivo ?? null },
      width: '1100px',
      maxWidth: '96vw',
      height: '92vh',
      panelClass: 'jnj-dialogo-visor',
    });
  }
}
