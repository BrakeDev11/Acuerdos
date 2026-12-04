import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { AuthService, EstadoSesion } from './auth.service';
import { moduleAccessGuard } from './module-access.guard';

function ejecutarGuard(estado: EstadoSesion): Promise<unknown> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { cargarSesion: async () => estado } },
    ],
  });
  return TestBed.runInInjectionContext(() =>
    moduleAccessGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
  ) as Promise<unknown>;
}

describe('moduleAccessGuard', () => {
  it('deja pasar con sesión activa', async () => {
    expect(await ejecutarGuard('activa')).toBe(true);
  });

  it('envía a sin-acceso con motivo rol cuando no hay rol del módulo', async () => {
    const resultado = (await ejecutarGuard('sin-acceso')) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/sin-acceso?motivo=rol');
  });

  it('envía a sin-acceso con motivo servicio cuando la API no responde', async () => {
    const resultado = (await ejecutarGuard('error')) as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(resultado)).toBe('/sin-acceso?motivo=servicio');
  });
});
