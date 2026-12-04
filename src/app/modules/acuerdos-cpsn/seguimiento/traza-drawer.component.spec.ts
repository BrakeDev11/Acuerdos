import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { Observable, of, throwError } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { AcuerdoCpsn, PuntoVinculado } from '@/app/core/models/acuerdo.model';
import { Ejecucion } from '@/app/core/models/ejecucion.model';
import { TrazaPunto } from '@/app/core/models/traza.model';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { PuntosService } from '../data-access/puntos.service';
import { TrazaDrawerComponent } from './traza-drawer.component';

const PUNTO: PuntoVinculado = {
  puntoId: 7,
  documentoId: 3,
  documentoNumero: 'OFICIO N° 025-2026-DSN/JNJ',
  etiquetaPunto: 'Punto 2 de 2',
  materia: 'Tachas y Exclusiones',
  descripcion: 'Dar cuenta al Pleno.',
  estadoEtapa: 'CIERRE_CONOCIMIENTO',
  estadoDetalle: 'CONOCIMIENTO_PLENO',
};

const ACUERDO_CPSN: AcuerdoCpsn = {
  id: 7,
  sesionCpsnId: 2,
  sesionNumero: '002-2026-CPSN/JNJ',
  sesionFecha: '2026-03-04',
  nroOrden: 4,
  ordenTexto: 'Acuerdo Cuarto',
  sentido: 'APROBADO',
  votacion: 'UNANIMIDAD',
  detalleVoto: null,
  rutaCodigo: 'PLENO_CONOCIMIENTO',
  rutaEtiqueta: 'Al Pleno (Solo conocimiento)',
  requiereRemision: true,
  texto: 'Elevar al Pleno para toma de conocimiento.',
  puntos: [PUNTO],
  remision: { id: 2, numeroCompleto: 'OFICIO N° 008-2026-CPSN/JNJ', fecha: '2026-03-05' },
  creadoPor: 'seed',
  creadoEn: '2026-12-03T17:23:42-05:00',
  modificadoEn: null,
};

/** Traza basada en la respuesta real del punto 7 (OFICIO 025, Tachas y Exclusiones). */
function trazaTachas(cambios: Partial<TrazaPunto> = {}): TrazaPunto {
  return {
    resumen: {
      puntoId: 7,
      documentoId: 3,
      documentoNumero: 'OFICIO N° 025-2026-DSN/JNJ',
      documentoFecha: '2026-02-25',
      documentoAsunto: 'Elevación de recursos',
      periodo: 2026,
      convocatoria: 'Convocatoria N° 001-2026-SN/JNJ',
      etiquetaPunto: 'Punto 2 de 2',
      materia: 'Tachas y Exclusiones',
      descripcion: 'Dar cuenta al Pleno.',
      observaciones: null,
      estadoEtapa: 'CIERRE_CONOCIMIENTO',
      estadoDetalle: 'CONOCIMIENTO_PLENO',
      cpsnAcuerdoId: 7,
      cpsnSesionId: 2,
      cpsnSesionNumero: '002-2026-CPSN/JNJ',
      cpsnSesionFecha: '2026-03-04',
      cpsnAcuerdoOrden: 'Acuerdo Cuarto',
      cpsnSentido: 'APROBADO',
      cpsnVotacion: 'UNANIMIDAD',
      rutaCodigo: 'PLENO_CONOCIMIENTO',
      rutaEtiqueta: 'Al Pleno (Solo conocimiento)',
      remisionSgNumero: 'OFICIO N° 008-2026-CPSN/JNJ',
      remisionSgFecha: '2026-03-05',
      plenoAcuerdoId: 2,
      plenoAcuerdoOrden: 'Toma de conocimiento',
      plenoSesionId: 1,
      plenoSesionNumero: '004-2026-P/JNJ',
      plenoSesionFecha: '2026-03-12',
      plenoSentido: 'TOMA_CONOCIMIENTO',
      plenoVotacion: 'SOLO_CONOCIMIENTO',
      memorandoNumero: 'MEMORANDO N° 015-2026-SG/JNJ',
      ejecucionesTotal: 0,
      ultimaAccion: null,
    },
    documento: {
      id: 3,
      tipoDocumento: 'OFICIO',
      numero: '025-2026-DSN/JNJ',
      numeroCompleto: 'OFICIO N° 025-2026-DSN/JNJ',
      fechaEmision: '2026-02-25',
      periodo: 2026,
      convocatoria: 'Convocatoria N° 001-2026-SN/JNJ',
      referencia: null,
      asunto: 'Elevación de recursos',
      archivo: { id: 40, nombreOriginal: 'oficio-025.pdf', tamanoBytes: 1000 },
      puntos: [],
      creadoPor: 'seed',
      creadoEn: '2026-12-03T17:23:42-05:00',
      modificadoPor: null,
      modificadoEn: null,
    },
    acuerdosCpsn: [ACUERDO_CPSN],
    acuerdosPleno: [
      {
        acuerdo: {
          id: 2,
          sesionPlenoId: 1,
          sesionNumero: '004-2026-P/JNJ',
          sesionFecha: '2026-03-12',
          nroOrden: 2,
          ordenTexto: 'Toma de conocimiento',
          sentido: 'TOMA_CONOCIMIENTO',
          votacion: 'SOLO_CONOCIMIENTO',
          texto: 'El Pleno toma conocimiento del reporte.',
          puntos: [PUNTO],
          creadoPor: 'seed',
          creadoEn: '2026-12-03T17:23:42-05:00',
          modificadoEn: null,
          advertencias: [],
        },
        actaArchivo: null,
        memorandos: [
          {
            id: 1,
            sesionPlenoId: 1,
            numero: 'MEMORANDO N° 015-2026-SG/JNJ',
            fecha: '2026-03-13',
            descripcion: 'Comunica acuerdos.',
            archivo: { id: 41, nombreOriginal: 'memo-015.pdf', tamanoBytes: 900 },
            creadoPor: 'seed',
            creadoEn: '2026-12-03T17:23:42-05:00',
            modificadoEn: null,
          },
        ],
      },
    ],
    ejecuciones: [],
    ...cambios,
  };
}

describe('TrazaDrawerComponent', () => {
  let abrirPdf: ReturnType<typeof vi.fn>;

  async function crear(respuesta: Observable<TrazaPunto>): Promise<HTMLElement> {
    abrirPdf = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        importProvidersFrom(MatIconTestingModule),
        { provide: MAT_DIALOG_DATA, useValue: { puntoId: 7, fila: null } },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: PuntosService, useValue: { traza: () => respuesta } },
        { provide: PdfViewerService, useValue: { abrir: abrirPdf } },
        {
          provide: CatalogosService,
          useValue: { semaforo: () => 'VERDE', etiqueta: (_c: string, codigo: string) => codigo },
        },
      ],
    });
    const fixture = TestBed.createComponent(TrazaDrawerComponent);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function botones(el: HTMLElement): HTMLButtonElement[] {
    return Array.from(el.querySelectorAll<HTMLButtonElement>('button[matButton]'));
  }

  it('muestra el acuerdo CPSN, la remisión, el Pleno y el memorando', async () => {
    const el = await crear(of(trazaTachas()));
    const texto = el.textContent ?? '';

    expect(texto).toContain('Sesión 002-2026-CPSN/JNJ');
    expect(texto).toContain('Elevar al Pleno para toma de conocimiento.');
    expect(texto).toContain('OFICIO N° 008-2026-CPSN/JNJ');
    expect(texto).toContain('Sesión 004-2026-P/JNJ');
    expect(texto).toContain('MEMORANDO N° 015-2026-SG/JNJ');
    expect(texto).not.toContain('Vigente');
  });

  it('abre en el visor el PDF del documento y el del memorando', async () => {
    const el = await crear(of(trazaTachas()));
    const [pdfDocumento, pdfMemorando] = botones(el);

    pdfDocumento.click();
    pdfMemorando.click();

    expect(abrirPdf).toHaveBeenCalledWith(40, 'oficio-025.pdf');
    expect(abrirPdf).toHaveBeenCalledWith(41, 'memo-015.pdf');
  });

  it('marca el acuerdo vigente y los anteriores, y lista los otros puntos del acuerdo', async () => {
    const diferido: AcuerdoCpsn = {
      ...ACUERDO_CPSN,
      id: 5,
      sesionFecha: '2026-02-27',
      sentido: 'DIFERIDO',
      remision: null,
      puntos: [PUNTO, { ...PUNTO, puntoId: 6, etiquetaPunto: 'Punto 1 de 2' }],
    };
    const el = await crear(of(trazaTachas({ acuerdosCpsn: [ACUERDO_CPSN, diferido] })));
    const acuerdos = el.querySelectorAll('.jnj-acuerdo-marca');

    expect(Array.from(acuerdos).map((a) => a.textContent?.trim())).toEqual(['Anterior', 'Vigente']);
    expect(el.textContent?.replace(/\s+/g, ' ')).toContain(
      'También resuelve: OFICIO N° 025-2026-DSN/JNJ (Punto 1 de 2)'
    );
  });

  it('indica la remisión pendiente cuando el acuerdo vigente la requiere', async () => {
    const el = await crear(
      of(trazaTachas({ acuerdosCpsn: [{ ...ACUERDO_CPSN, remision: null }], acuerdosPleno: [] }))
    );

    expect(el.textContent).toContain('Pendiente de remitir');
    expect(el.textContent).toContain('Sin acuerdo del Pleno');
  });

  it('en ejecución directa muestra la ejecución y marca SG y Pleno como no aplicables', async () => {
    const ejecucion: Ejecucion = {
      id: 3,
      puntoId: 7,
      origen: 'Gestión DSN (002-2026-CPSN/JNJ - Acuerdo Quinto)',
      fecha: '2026-03-06',
      documentoEmitido: null,
      descripcion: null,
      accionRealizada: 'Se publicó la nómina de postulantes aptos.',
      estado: 'IMPLEMENTADO',
      archivoEmitido: null,
      archivoSustento: { id: 50, nombreOriginal: 'captura.pdf', tamanoBytes: 500 },
      creadoPor: 'seed',
      creadoEn: '2026-12-03T17:23:42-05:00',
      modificadoEn: null,
    };
    const directo: AcuerdoCpsn = {
      ...ACUERDO_CPSN,
      rutaCodigo: 'EJECUCION_DIRECTA',
      requiereRemision: false,
      remision: null,
    };
    const el = await crear(
      of(trazaTachas({ acuerdosCpsn: [directo], acuerdosPleno: [], ejecuciones: [ejecucion] }))
    );
    const texto = el.textContent ?? '';

    expect(texto).toContain('No requiere remisión');
    expect(texto).toContain('No aplica: la ruta no pasa por el Pleno');
    expect(texto).toContain('Se publicó la nómina de postulantes aptos.');
    botones(el)
      .find((b) => b.textContent?.includes('Ver sustento'))
      ?.click();
    expect(abrirPdf).toHaveBeenCalledWith(50, 'captura.pdf');
  });

  it('avisa si la traza falla', async () => {
    const el = await crear(throwError(() => new Error('falla')));

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
  });
});
