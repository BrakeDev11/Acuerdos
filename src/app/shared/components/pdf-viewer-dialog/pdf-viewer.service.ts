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
   * @param titulo Título del visor (normalmente el nombre del documento).
   */
  abrir(archivoId: number, titulo: string): void {
    this.dialog.open<PdfViewerDialogComponent, PdfViewerData>(PdfViewerDialogComponent, {
      data: { archivoId, titulo },
      width: '1100px',
      maxWidth: '96vw',
      height: '92vh',
      panelClass: 'jnj-dialogo-visor',
    });
  }
}
