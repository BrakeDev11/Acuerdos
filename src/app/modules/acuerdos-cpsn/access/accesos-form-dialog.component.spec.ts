import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { EMPTY, of, throwError } from 'rxjs';
import { AccessUser } from '@/app/core/models/acceso.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AccesosService } from '../data-access/accesos.service';
import { AccesosFormDialogComponent, AccesosFormDialogData } from './accesos-form-dialog.component';

const USUARIO: AccessUser = {
  id: 'u1',
  username: 'jperez',
  firstName: 'Juan',
  lastName: 'Pérez',
  email: null,
  enabled: true,
  roles: ['ACUERDOS_LECTOR'],
};

describe('AccesosFormDialogComponent', () => {
  const close = vi.fn();
  const confirmar = vi.fn();
  const asignarRoles = vi.fn();

  beforeEach(() => vi.resetAllMocks());

  function crear(data: AccesosFormDialogData) {
    TestBed.configureTestingModule({
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: data },
        {
          provide: MatDialogRef,
          useValue: { close, backdropClick: () => EMPTY, keydownEvents: () => EMPTY },
        },
        { provide: AccesosService, useValue: { asignarRoles } },
        { provide: NotificationService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: { confirmar } },
      ],
    });
    const fixture = TestBed.createComponent(AccesosFormDialogComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      casillas: () => [...el.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')],
      guardar: async () => {
        fixture.detectChanges();
        [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Guardar'))?.click();
        await fixture.whenStable();
        fixture.detectChanges();
      },
    };
  }

  it('guarda los roles marcados y devuelve el usuario actualizado', async () => {
    const actualizado = { ...USUARIO, roles: ['ACUERDOS_LECTOR', 'ACUERDOS_REGISTRADOR'] };
    asignarRoles.mockReturnValue(of(actualizado));
    const { casillas, guardar } = crear({ usuario: USUARIO, propio: false });

    casillas()[1].click();
    await guardar();

    expect(asignarRoles).toHaveBeenCalledWith('u1', actualizado.roles);
    expect(confirmar).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledWith(actualizado);
  });

  it('quedar sin roles exige confirmación', async () => {
    confirmar.mockResolvedValue(false);
    const { casillas, guardar } = crear({ usuario: USUARIO, propio: false });

    casillas()[0].click();
    await guardar();

    expect(confirmar).toHaveBeenCalled();
    expect(asignarRoles).not.toHaveBeenCalled();
  });

  it('bloquea el propio rol de administrador, pero lo conserva al guardar', async () => {
    const propio: AccessUser = { ...USUARIO, roles: ['ACUERDOS_ADMIN'] };
    asignarRoles.mockReturnValue(of(propio));
    const { casillas, guardar } = crear({ usuario: propio, propio: true });

    expect(casillas()[2].disabled).toBe(true);
    casillas()[0].click();
    await guardar();

    expect(asignarRoles).toHaveBeenCalledWith('u1', ['ACUERDOS_LECTOR', 'ACUERDOS_ADMIN']);
  });

  it('muestra el mensaje del backend y, si el usuario ya no existe, pide recargar', async () => {
    const error = { status: 422, code: 'BUSINESS_RULE', userMessage: 'Regla', errors: [] };
    asignarRoles.mockReturnValueOnce(throwError(() => error));
    asignarRoles.mockReturnValueOnce(throwError(() => ({ ...error, status: 404 })));
    const { el, casillas, guardar } = crear({ usuario: USUARIO, propio: false });

    casillas()[1].click();
    await guardar();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Regla');
    expect(close).not.toHaveBeenCalled();

    await guardar();
    expect(close).toHaveBeenCalledWith('recargar');
  });
});
