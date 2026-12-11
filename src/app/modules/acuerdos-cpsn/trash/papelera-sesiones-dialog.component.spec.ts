import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { of, throwError } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { DeletedSession } from '@/app/core/models/papelera.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { PanelAcuerdosStore } from '../data-access/panel-acuerdos.store';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import { SesionesPlenoService } from '../data-access/sesiones-pleno.service';
import {
  PapeleraSesionesDialogComponent,
  PapeleraSesionesDialogData,
} from './papelera-sesiones-dialog.component';

const ELIMINADA: DeletedSession = {
  id: 's6',
  period: 2026,
  sequence: '006',
  fullNumber: '006-2026-CPSN/JNJ',
  sessionDate: '2026-10-10',
  sessionType: 'ORDINARY',
  deletedBy: 'jperez',
  deletedAt: '2026-12-10T17:30:00-05:00',
};

describe('PapeleraSesionesDialogComponent', () => {
  const cpsn = { papelera: vi.fn(), restaurar: vi.fn() };
  const pleno = { papelera: vi.fn(), restaurar: vi.fn() };
  const refrescar = vi.fn();
  const success = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    cpsn.papelera.mockReturnValue(of([ELIMINADA]));
    pleno.papelera.mockReturnValue(of([]));
  });

  async function crear(data: PapeleraSesionesDialogData) {
    TestBed.configureTestingModule({
      providers: [
        importProvidersFrom(MatIconTestingModule),
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: MatDialogRef, useValue: {} },
        { provide: SesionesCpsnService, useValue: cpsn },
        { provide: SesionesPlenoService, useValue: pleno },
        { provide: PanelAcuerdosStore, useValue: { refrescar } },
        { provide: NotificationService, useValue: { success } },
        { provide: CatalogosService, useValue: { etiqueta: () => 'Ordinaria' } },
      ],
    });
    const fixture = TestBed.createComponent(PapeleraSesionesDialogComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      restaurar: async () => {
        el.querySelector<HTMLButtonElement>('[aria-label^="Restaurar"]')?.click();
        fixture.detectChanges();
        await fixture.whenStable();
      },
    };
  }

  it('lista las sesiones eliminadas del período', async () => {
    const { el } = await crear({ tipo: 'CPSN', periodo: 2026 });

    expect(cpsn.papelera).toHaveBeenCalledWith(2026);
    const fila = el.querySelector('tbody')?.textContent;
    expect(fila).toContain('006-2026-CPSN/JNJ');
    expect(fila).toContain('Ordinaria');
    expect(fila).toContain('10/12/2026 17:30');
  });

  it('usa la papelera del Pleno y avisa si está vacía', async () => {
    const { el } = await crear({ tipo: 'PLENO', periodo: null });

    expect(pleno.papelera).toHaveBeenCalledWith(null);
    expect(cpsn.papelera).not.toHaveBeenCalled();
    expect(el.textContent).toContain('La papelera está vacía.');
  });

  it('restaura, avisa y refresca la papelera y las sesiones', async () => {
    cpsn.restaurar.mockReturnValue(of({}));
    const { restaurar } = await crear({ tipo: 'CPSN', periodo: null });

    await restaurar();

    expect(cpsn.restaurar).toHaveBeenCalledWith('s6');
    expect(success).toHaveBeenCalledWith('Sesión restaurada');
    expect(refrescar).toHaveBeenCalled();
    expect(cpsn.papelera).toHaveBeenCalledTimes(2);
  });

  it('recarga la papelera si otro usuario ya la restauró, pero no si el número está en uso', async () => {
    cpsn.restaurar.mockReturnValueOnce(throwError(() => ({ status: 409, userMessage: 'Dup' })));
    cpsn.restaurar.mockReturnValueOnce(throwError(() => ({ status: 404, userMessage: 'No' })));
    const { restaurar } = await crear({ tipo: 'CPSN', periodo: null });

    await restaurar();
    expect(cpsn.papelera).toHaveBeenCalledTimes(1);

    await restaurar();
    expect(cpsn.papelera).toHaveBeenCalledTimes(2);
    expect(refrescar).not.toHaveBeenCalled();
  });
});
