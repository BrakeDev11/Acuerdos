import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import Keycloak from 'keycloak-js';
import { AppConfig } from '@/app/core/config/app-config.model';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { apiErrorInterceptor } from '@/app/core/http/api-error.interceptor';
import { CurrentUser } from '@/app/core/models/usuario-sesion.model';
import { AuthService } from './auth.service';

const CONFIG: AppConfig = {
  apiUrl: '/acuerdos-cpsn-api/api/v1',
  keycloak: { url: 'http://keycloak.local/auth', realm: 'jnj-sn', clientId: 'sn-frontend' },
  pkce: true,
  sessionTimeoutMinutes: 30,
  maxPdfSizeBytes: 2097152,
};

const REGISTRADOR: CurrentUser = {
  username: 'ehuanca',
  name: 'HUANCA TORRES, EDY ELIAS',
  area: 'Dirección de Selección y Nombramiento (DSN)',
  roles: ['ACUERDOS_REGISTRADOR'],
  permissions: { canRegister: true, canForceDelete: false, canAdminister: false },
};

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  const keycloak = { logout: vi.fn(async () => undefined) };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        // Con el interceptor real: cambia la forma de los errores que recibe el servicio.
        provideHttpClient(withInterceptors([apiErrorInterceptor])),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: CONFIG },
        { provide: Keycloak, useValue: keycloak },
      ],
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('carga el perfil y expone permisos e iniciales', async () => {
    const carga = service.cargarSesion();
    http.expectOne('/acuerdos-cpsn-api/api/v1/me').flush(REGISTRADOR);

    expect(await carga).toBe('activa');
    expect(service.usuario()?.name).toBe('HUANCA TORRES, EDY ELIAS');
    expect(service.iniciales()).toBe('HT');
    expect(service.tienePermiso('canRegister')).toBe(true);
    expect(service.tienePermiso('canAdminister')).toBe(false);
  });

  it('consulta /me una sola vez aunque se llame varias veces', async () => {
    const primera = service.cargarSesion();
    const segunda = service.cargarSesion();
    http.expectOne('/acuerdos-cpsn-api/api/v1/me').flush(REGISTRADOR);

    expect(await primera).toBe('activa');
    expect(await segunda).toBe('activa');
  });

  it('devuelve sin-acceso cuando la API responde 403', async () => {
    const carga = service.cargarSesion();
    http
      .expectOne('/acuerdos-cpsn-api/api/v1/me')
      .flush(null, { status: 403, statusText: 'Forbidden' });

    expect(await carga).toBe('sin-acceso');
    expect(service.tienePermiso('canRegister')).toBe(false);
  });

  it('reintenta en la siguiente llamada si el servicio falló', async () => {
    const fallida = service.cargarSesion();
    http
      .expectOne('/acuerdos-cpsn-api/api/v1/me')
      .flush(null, { status: 503, statusText: 'Unavailable' });
    expect(await fallida).toBe('error');

    const reintento = service.cargarSesion();
    http.expectOne('/acuerdos-cpsn-api/api/v1/me').flush(REGISTRADOR);
    expect(await reintento).toBe('activa');
  });

  it('arma el enlace de cambio de contraseña de Keycloak', () => {
    expect(service.urlCambiarContrasena).toBe(
      'http://keycloak.local/auth/realms/jnj-sn/account/#/security/signingin'
    );
  });

  it('cierra la sesión en Keycloak', async () => {
    await service.cerrarSesion();
    expect(keycloak.logout).toHaveBeenCalledWith({ redirectUri: document.baseURI });
  });
});
