import { importProvidersFrom } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatIconTestingModule } from '@angular/material/icon/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { AccessUser } from '@/app/core/models/acceso.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AccesosService } from '../data-access/accesos.service';
import AccesosComponent from './accesos.component';

const USUARIO: AccessUser = {
  id: 'u1',
  username: 'jperez',
  firstName: 'Juan',
  lastName: 'Pérez',
  email: 'jperez@example.test',
  enabled: true,
  roles: ['ACUERDOS_REGISTRADOR'],
};

describe('AccesosComponent', () => {
  const listar = vi.fn();
  const asignarRoles = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    listar.mockReturnValue(
      of({ content: [USUARIO], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    );
  });
  afterEach(() => vi.useRealTimers());

  async function crear() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        importProvidersFrom(MatIconTestingModule),
        { provide: AccesosService, useValue: { listar, asignarRoles } },
        { provide: AuthService, useValue: { usuario: () => ({ username: 'admin' }) } },
        { provide: NotificationService, useValue: { success: vi.fn() } },
        { provide: ConfirmService, useValue: { confirmar: async () => true } },
      ],
    });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AccesosComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, navegar, el: fixture.nativeElement as HTMLElement };
  }

  it('lista a los usuarios con acceso y sus roles', async () => {
    const { el } = await crear();

    expect(listar).toHaveBeenCalledWith(null, 0, 20);
    expect(el.querySelector('tbody')?.textContent).toContain('Juan Pérez');
    expect(el.querySelector('tbody')?.textContent).toContain('Registrador');
  });

  it('busca tras la espera y solo con tres caracteres o más', async () => {
    const { fixture, el } = await crear();
    vi.useFakeTimers();
    const campo = el.querySelector('input') as HTMLInputElement;
    const escribir = async (texto: string): Promise<void> => {
      campo.value = texto;
      campo.dispatchEvent(new Event('input'));
      await vi.advanceTimersByTimeAsync(400);
      fixture.detectChanges();
      await vi.advanceTimersByTimeAsync(0);
    };

    await escribir('pe');
    expect(listar).toHaveBeenCalledTimes(1);
    await escribir('perez');
    expect(listar).toHaveBeenLastCalledWith('perez', 0, 20);
    await escribir('');
    expect(listar).toHaveBeenLastCalledWith(null, 0, 20);
  });

  it('quita el acceso tras confirmar y recarga la lista', async () => {
    asignarRoles.mockReturnValue(of({ ...USUARIO, roles: [] }));
    const { el } = await crear();

    el.querySelector<HTMLButtonElement>('[aria-label="Quitar acceso a jperez"]')?.click();

    await vi.waitFor(() => expect(listar).toHaveBeenCalledTimes(2));
    expect(asignarRoles).toHaveBeenCalledWith('u1', []);
  });

  it('vuelve a la matriz si el backend responde 403', async () => {
    listar.mockReturnValue(throwError(() => ({ status: 403, userMessage: 'No', errors: [] })));
    const { navegar } = await crear();

    expect(navegar).toHaveBeenCalledWith(['/seguimiento']);
  });
});
