import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { EMPTY, of } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { CpsnAgreement } from '@/app/core/models/acuerdo.model';
import { CpsnSession } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AcuerdosCpsnService } from '../data-access/acuerdos-cpsn.service';
import { PuntosService } from '../data-access/puntos.service';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import {
  AcuerdoCpsnFormDialogComponent,
  AcuerdoCpsnFormDialogData,
} from './acuerdo-cpsn-form-dialog.component';

const SESION = {
  id: 's2',
  fullNumber: '002-2026-CPSN/JNJ',
  agreements: [{ order: 1 }, { order: 2 }] as CpsnAgreement[],
} as CpsnSession;

const TEXTO_NUEVA = 'Registrar nueva sesión CPSN';

describe('AcuerdoCpsnFormDialogComponent: sesión del acuerdo', () => {
  function crear(data: AcuerdoCpsnFormDialogData) {
    TestBed.configureTestingModule({
      providers: [
        provideNativeDateAdapter(),
        { provide: MAT_DIALOG_DATA, useValue: data },
        {
          provide: MatDialogRef,
          useValue: { close: vi.fn(), backdropClick: () => EMPTY, keydownEvents: () => EMPTY },
        },
        { provide: AcuerdosCpsnService, useValue: {} },
        { provide: SesionesCpsnService, useValue: { listar: () => of([SESION]) } },
        { provide: PuntosService, useValue: { pendientesCpsn: () => of([]) } },
        { provide: CatalogosService, useValue: { catalogos: () => null } },
        { provide: NotificationService, useValue: {} },
        { provide: ConfirmService, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(AcuerdoCpsnFormDialogComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function casilla(el: HTMLElement): HTMLInputElement | null {
    return el.querySelector<HTMLInputElement>('mat-checkbox input[type="checkbox"]');
  }

  it('desde una sesión no ofrece crear otra y muestra la sesión elegida', () => {
    const el = crear({ sesion: SESION, acuerdo: null });

    expect(el.textContent).not.toContain(TEXTO_NUEVA);
    expect(casilla(el)).toBeNull();
    expect(el.textContent).toContain('002-2026-CPSN/JNJ');
    expect(el.textContent).toContain('2 acuerdos registrados');
  });

  it('desde el panel del punto ofrece crear la sesión y la deja marcada', () => {
    const el = crear({ sesion: null, acuerdo: null, puntoId: 'p7' });

    expect(el.textContent).toContain(
      'Registrar nueva sesión CPSN (se agregará automáticamente en SESIONES CPSN)'
    );
    expect(casilla(el)?.checked).toBe(true);
  });

  it('desde "Registrar Acuerdo" también ofrece crear la sesión y la deja marcada', () => {
    const el = crear({ sesion: null, acuerdo: null });

    expect(el.textContent).toContain(TEXTO_NUEVA);
    expect(casilla(el)?.checked).toBe(true);
  });
});
