import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmDialogComponent } from './confirm-dialog/confirm-dialog.component';
import { ConfirmService } from './confirm-dialog/confirm.service';
import { PdfViewerDialogComponent } from './pdf-viewer-dialog/pdf-viewer-dialog.component';
import { PdfViewerService } from './pdf-viewer-dialog/pdf-viewer.service';

describe('servicios de diálogos y avisos', () => {
  let open: ReturnType<typeof vi.fn>;
  let snack: ReturnType<typeof vi.fn>;

  function preparar(resultado: unknown = undefined): void {
    open = vi.fn(() => ({ afterClosed: () => of(resultado) }));
    snack = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        { provide: MatDialog, useValue: { open } },
        { provide: MatSnackBar, useValue: { open: snack } },
      ],
    });
  }

  it('ConfirmService devuelve true solo si el usuario confirmó', async () => {
    preparar(true);
    const confirm = TestBed.inject(ConfirmService);
    const data = { titulo: 'Eliminar', mensaje: '¿Seguro?' };

    expect(await confirm.confirmar(data)).toBe(true);
    expect(open).toHaveBeenCalledWith(
      ConfirmDialogComponent,
      expect.objectContaining({ data, role: 'alertdialog' })
    );
  });

  it('ConfirmService trata el cierre sin respuesta como cancelación', async () => {
    preparar(undefined);

    expect(await TestBed.inject(ConfirmService).confirmar({ titulo: 'X', mensaje: 'Y' })).toBe(
      false
    );
  });

  it('PdfViewerService abre el visor con el archivo, su documento y su nombre', () => {
    preparar();
    const visor = TestBed.inject(PdfViewerService);
    visor.abrir('f40', 'OFICIO N° 008-2026-CPSN/JNJ', 'oficio.pdf');
    visor.abrir('f41', 'INFORME N° 004-2026-DSN/JNJ');

    expect(open).toHaveBeenCalledWith(
      PdfViewerDialogComponent,
      expect.objectContaining({
        data: {
          archivoId: 'f40',
          referencia: 'OFICIO N° 008-2026-CPSN/JNJ',
          nombreArchivo: 'oficio.pdf',
        },
      })
    );
    expect(open).toHaveBeenCalledWith(
      PdfViewerDialogComponent,
      expect.objectContaining({
        data: { archivoId: 'f41', referencia: 'INFORME N° 004-2026-DSN/JNJ', nombreArchivo: null },
      })
    );
  });

  it('NotificationService cierra todos los avisos a los 3,6 s y usa un estilo por tipo', () => {
    preparar();
    const avisos = TestBed.inject(NotificationService);

    avisos.success('Guardado');
    avisos.info('Dato');
    avisos.error('Falló');

    expect(snack.mock.calls.map(([mensaje, , opciones]) => [mensaje, opciones.duration])).toEqual([
      ['Guardado', 3600],
      ['Dato', 3600],
      ['Falló', 3600],
    ]);
    expect(snack.mock.calls[2][2]).toEqual(
      expect.objectContaining({
        panelClass: ['jnj-aviso', 'jnj-aviso-error'],
        politeness: 'assertive',
      })
    );
  });
});
