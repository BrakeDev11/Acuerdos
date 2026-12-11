import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { Observable, of, throwError } from 'rxjs';
import { ArchivosService } from '@/app/core/files/archivos.service';
import { ApiError } from '@/app/core/models/api-error.model';
import { PdfViewerData, PdfViewerDialogComponent } from './pdf-viewer-dialog.component';

const DATOS: PdfViewerData = {
  archivoId: 'f40',
  referencia: 'INFORME N° 004-2026-DSN/JNJ',
  nombreArchivo: 'informe-004.pdf',
};

describe('PdfViewerDialogComponent', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: () => 'blob:prueba',
      revokeObjectURL: vi.fn(),
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function crear(respuesta: Observable<Blob>): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        importProvidersFrom(MatIconTestingModule),
        { provide: MAT_DIALOG_DATA, useValue: DATOS },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: ArchivosService, useValue: { contenido: () => respuesta } },
      ],
    });
    const fixture = TestBed.createComponent(PdfViewerDialogComponent);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra el archivo, su documento y "Verificado" cuando el PDF cargó', async () => {
    const texto = (await crear(of(new Blob(['%PDF-1.7'])))).textContent ?? '';

    expect(texto).toContain('Vista Previa de Documento PDF');
    expect(texto).toContain('informe-004.pdf');
    expect(texto).toContain('INFORME N° 004-2026-DSN/JNJ');
    expect(texto).toContain('Verificado');
    expect(texto).toContain('Cerrar Vista Previa');
  });

  it('sin PDF muestra "No se pudo abrir el documento." con la causa y sin "Verificado"', async () => {
    const error: ApiError = {
      status: 404,
      code: 'NOT_FOUND',
      userMessage: 'El registro no existe o fue eliminado.',
      traceId: null,
      errors: [],
    };
    const el = await crear(throwError(() => error));
    const alerta = el.querySelector('[role="alert"]')?.textContent ?? '';

    expect(alerta).toContain('No se pudo abrir el documento.');
    expect(alerta).toContain('El registro no existe o fue eliminado.');
    expect(el.textContent).not.toContain('Verificado');
  });
});
