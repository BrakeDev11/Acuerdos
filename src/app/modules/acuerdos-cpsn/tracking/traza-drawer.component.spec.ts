import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { Observable, of, throwError } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { CpsnAgreement, PointSummary } from '@/app/core/models/acuerdo.model';
import { Route } from '@/app/core/models/catalogos.model';
import { Execution } from '@/app/core/models/ejecucion.model';
import { PointTrace } from '@/app/core/models/traza.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { DocumentosService } from '../data-access/documentos.service';
import { EjecucionesService } from '../data-access/ejecuciones.service';
import { PanelAcuerdosStore } from '../data-access/panel-acuerdos.store';
import { PuntosService } from '../data-access/puntos.service';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import { AcuerdoPlenoFormDialogComponent } from '../plenary-sessions/acuerdo-pleno-form-dialog.component';
import { TrazaDrawerComponent } from './traza-drawer.component';

/** Rutas de prueba: solo importan sus banderas, no sus códigos. */
const RUTAS: Record<string, Partial<Route>> = {
  PLENARY_ACK: { requiresPlenary: true, requiresExecution: false },
  DIRECT_EXECUTION: { requiresPlenary: false, requiresExecution: true },
};

const PUNTO: PointSummary = {
  pointId: 'p7',
  documentId: 'd3',
  documentNumber: 'OFICIO N° 025-2026-DSN/JNJ',
  pointLabel: 'Punto 2 de 2',
  topic: 'Tachas y Exclusiones',
  description: 'Dar cuenta al Pleno.',
  stage: 'CLOSED_ACKNOWLEDGED',
  statusDetail: 'PLENARY_ACKNOWLEDGED',
};

const ACUERDO_CPSN: CpsnAgreement = {
  id: 'a7',
  sessionId: 's2',
  sessionNumber: '002-2026-CPSN/JNJ',
  sessionDate: '2026-03-04',
  order: 4,
  orderText: 'Acuerdo Cuarto',
  outcome: 'APPROVED',
  vote: 'UNANIMOUS',
  voteDetail: null,
  routeCode: 'PLENARY_ACK',
  routeLabel: 'Al Pleno (Solo conocimiento)',
  requiresReferral: true,
  text: 'Elevar al Pleno para toma de conocimiento.',
  points: [PUNTO],
  sgReferral: { id: 'r2', fullNumber: 'OFICIO N° 008-2026-CPSN/JNJ', referralDate: '2026-03-05' },
  createdBy: 'seed',
  createdAt: '2026-12-03T17:23:42-05:00',
  updatedAt: null,
};

/** Traza del punto 7 (OFICIO 025, Tachas y Exclusiones). */
function trazaTachas(cambios: Partial<PointTrace> = {}): PointTrace {
  return {
    summary: {
      pointId: 'p7',
      documentId: 'd3',
      documentNumber: 'OFICIO N° 025-2026-DSN/JNJ',
      documentDate: '2026-02-25',
      documentSubject: 'Elevación de recursos',
      period: 2026,
      pointOrder: 2,
      call: 'Convocatoria N° 001-2026-SN/JNJ',
      pointLabel: 'Punto 2 de 2',
      topic: 'Tachas y Exclusiones',
      description: 'Dar cuenta al Pleno.',
      observations: null,
      stage: 'CLOSED_ACKNOWLEDGED',
      statusDetail: 'PLENARY_ACKNOWLEDGED',
      cpsnAgreementId: 'a7',
      cpsnSessionId: 's2',
      cpsnSessionNumber: '002-2026-CPSN/JNJ',
      cpsnSessionDate: '2026-03-04',
      cpsnAgreementOrder: 'Acuerdo Cuarto',
      cpsnOutcome: 'APPROVED',
      cpsnVote: 'UNANIMOUS',
      routeCode: 'PLENARY_ACK',
      routeLabel: 'Al Pleno (Solo conocimiento)',
      sgReferralNumber: 'OFICIO N° 008-2026-CPSN/JNJ',
      sgReferralDate: '2026-03-05',
      plenaryAgreementId: 'pa2',
      plenaryAgreementOrder: 'Toma de conocimiento',
      plenarySessionId: 'ps1',
      plenarySessionNumber: '004-2026-P/JNJ',
      plenarySessionDate: '2026-03-12',
      plenaryOutcome: 'ACKNOWLEDGED',
      plenaryVote: 'ACKNOWLEDGEMENT_ONLY',
      memoNumber: 'MEMORANDO N° 015-2026-SG/JNJ',
      executionCount: 0,
      lastAction: null,
    },
    document: {
      id: 'd3',
      documentType: 'OFFICIAL_LETTER',
      number: '025-2026-DSN/JNJ',
      fullNumber: 'OFICIO N° 025-2026-DSN/JNJ',
      issueDate: '2026-02-25',
      period: 2026,
      call: 'Convocatoria N° 001-2026-SN/JNJ',
      reference: null,
      subject: 'Elevación de recursos',
      file: { id: 'f40', originalName: 'oficio-025.pdf', sizeBytes: 1000 },
      points: [],
      createdBy: 'seed',
      createdAt: '2026-12-03T17:23:42-05:00',
      updatedBy: null,
      updatedAt: null,
    },
    cpsnAgreements: [ACUERDO_CPSN],
    plenaryAgreements: [
      {
        agreement: {
          id: 'pa2',
          sessionId: 'ps1',
          sessionNumber: '004-2026-P/JNJ',
          sessionDate: '2026-03-12',
          order: 2,
          orderText: 'Toma de conocimiento',
          outcome: 'ACKNOWLEDGED',
          vote: 'ACKNOWLEDGEMENT_ONLY',
          text: 'El Pleno toma conocimiento del reporte.',
          points: [PUNTO],
          createdBy: 'seed',
          createdAt: '2026-12-03T17:23:42-05:00',
          updatedAt: null,
          warnings: [],
        },
        minutesFile: null,
        memos: [
          {
            id: 'm1',
            sessionId: 'ps1',
            number: 'MEMORANDO N° 015-2026-SG/JNJ',
            memoDate: '2026-03-13',
            description: 'Comunica acuerdos.',
            file: { id: 'f41', originalName: 'memo-015.pdf', sizeBytes: 900 },
            createdBy: 'seed',
            createdAt: '2026-12-03T17:23:42-05:00',
            updatedAt: null,
          },
        ],
      },
    ],
    executions: [],
    ...cambios,
  };
}

describe('TrazaDrawerComponent', () => {
  let abrirPdf: ReturnType<typeof vi.fn>;
  let abrirDialogo: ReturnType<typeof vi.fn>;

  async function crear(
    respuesta: Observable<PointTrace>,
    puedeRegistrar = false
  ): Promise<HTMLElement> {
    abrirPdf = vi.fn();
    abrirDialogo = vi.fn(() => ({ afterClosed: () => of(undefined) }));
    TestBed.configureTestingModule({
      providers: [
        importProvidersFrom(MatIconTestingModule),
        { provide: MAT_DIALOG_DATA, useValue: { puntoId: 'p7', fila: null } },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MatDialog, useValue: { open: abrirDialogo } },
        { provide: PuntosService, useValue: { traza: () => respuesta } },
        { provide: PdfViewerService, useValue: { abrir: abrirPdf } },
        { provide: AuthService, useValue: { tienePermiso: () => puedeRegistrar } },
        { provide: PanelAcuerdosStore, useValue: { refrescar: vi.fn() } },
        { provide: DocumentosService, useValue: { obtener: vi.fn() } },
        { provide: SesionesCpsnService, useValue: { listar: vi.fn() } },
        { provide: EjecucionesService, useValue: { eliminar: vi.fn() } },
        { provide: ConfirmService, useValue: { confirmar: vi.fn() } },
        { provide: NotificationService, useValue: { success: vi.fn(), error: vi.fn() } },
        {
          provide: CatalogosService,
          useValue: {
            semaforo: () => 'GREEN',
            etiqueta: (_c: string, codigo: string) => codigo,
            ruta: (codigo: string | null) => (codigo ? RUTAS[codigo] : undefined),
          },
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

    pdfDocumento?.click();
    pdfMemorando?.click();

    expect(abrirPdf).toHaveBeenCalledWith('f40', 'OFICIO N° 025-2026-DSN/JNJ', 'oficio-025.pdf');
    expect(abrirPdf).toHaveBeenCalledWith('f41', 'OFICIO N° 025-2026-DSN/JNJ', 'memo-015.pdf');
  });

  it('marca el acuerdo vigente y los anteriores, y lista los otros puntos del acuerdo', async () => {
    const diferido: CpsnAgreement = {
      ...ACUERDO_CPSN,
      id: 'a5',
      sessionDate: '2026-02-27',
      outcome: 'DEFERRED',
      sgReferral: null,
      points: [PUNTO, { ...PUNTO, pointId: 'p6', pointLabel: 'Punto 1 de 2' }],
    };
    const el = await crear(of(trazaTachas({ cpsnAgreements: [ACUERDO_CPSN, diferido] })));
    const acuerdos = el.querySelectorAll('.jnj-acuerdo-marca');

    expect(Array.from(acuerdos).map((a) => a.textContent?.trim())).toEqual(['Anterior', 'Vigente']);
    expect(el.textContent?.replace(/\s+/g, ' ')).toContain(
      'También resuelve: OFICIO N° 025-2026-DSN/JNJ (Punto 1 de 2)'
    );
  });

  it('indica la remisión pendiente cuando el acuerdo vigente la requiere', async () => {
    const el = await crear(
      of(
        trazaTachas({
          cpsnAgreements: [{ ...ACUERDO_CPSN, sgReferral: null }],
          plenaryAgreements: [],
        })
      )
    );

    expect(el.textContent).toContain('Pendiente de remitir');
    expect(el.textContent).toContain('Sin acuerdo del Pleno');
  });

  it('en ejecución directa muestra la ejecución y marca SG y Pleno como no aplicables', async () => {
    const ejecucion: Execution = {
      id: 'e3',
      pointId: 'p7',
      origin: 'Gestión DSN (002-2026-CPSN/JNJ - Acuerdo Quinto)',
      executionDate: '2026-03-06',
      issuedDocument: null,
      description: null,
      actionTaken: 'Se publicó la nómina de postulantes aptos.',
      status: 'IMPLEMENTED',
      issuedFile: null,
      supportFile: { id: 'f50', originalName: 'captura.pdf', sizeBytes: 500 },
      createdBy: 'seed',
      createdAt: '2026-12-03T17:23:42-05:00',
      updatedAt: null,
    };
    const directo: CpsnAgreement = {
      ...ACUERDO_CPSN,
      routeCode: 'DIRECT_EXECUTION',
      requiresReferral: false,
      sgReferral: null,
    };
    const el = await crear(
      of(
        trazaTachas({
          cpsnAgreements: [directo],
          plenaryAgreements: [],
          executions: [ejecucion],
        })
      )
    );
    const texto = el.textContent ?? '';

    expect(texto).toContain('No requiere remisión');
    expect(texto).toContain('No aplica: la ruta no pasa por el Pleno');
    expect(texto).toContain('Se publicó la nómina de postulantes aptos.');
    botones(el)
      .find((b) => b.textContent?.includes('Ver sustento'))
      ?.click();
    expect(abrirPdf).toHaveBeenCalledWith('f50', 'OFICIO N° 025-2026-DSN/JNJ', 'captura.pdf');
  });

  it('sin permiso de registro no ofrece acciones', async () => {
    const el = await crear(
      of(
        trazaTachas({
          cpsnAgreements: [{ ...ACUERDO_CPSN, sgReferral: null }],
          plenaryAgreements: [],
        })
      )
    );

    expect(el.textContent).not.toContain('Registrar Oficio SG');
    expect(el.querySelector('.jnj-traza-editar')).toBeNull();
  });

  it('con permiso ofrece registrar la etapa pendiente y abre su formulario', async () => {
    const traza = trazaTachas({ plenaryAgreements: [] });
    const pendientePleno: PointTrace = {
      ...traza,
      summary: { ...traza.summary, stage: 'PENDING_PLENARY', statusDetail: 'PENDING_PLENARY' },
    };
    const el = await crear(of(pendientePleno), true);
    const boton = botones(el).find((b) => b.textContent?.includes('Registrar en Pleno'));

    expect(el.textContent).not.toContain('Registrar Oficio SG');
    expect(el.textContent).not.toContain('Registrar Acción');
    boton?.click();
    expect(abrirDialogo).toHaveBeenCalledWith(
      AcuerdoPlenoFormDialogComponent,
      expect.objectContaining({ data: { sesion: null, acuerdo: null, puntoId: 'p7' } })
    );
  });

  it('avisa si la traza falla', async () => {
    const el = await crear(throwError(() => new Error('falla')));

    expect(el.querySelector('[role="alert"]')?.textContent).toContain('No se pudo cargar');
  });
});
