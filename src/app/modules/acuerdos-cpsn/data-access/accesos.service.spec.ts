import { HttpTestingController } from '@angular/common/http/testing';
import { AccessUser } from '@/app/core/models/acceso.model';
import { esperar, prepararHttp } from '@/testing/http-testing.util';
import { AccesosService } from './accesos.service';

const PAGINA = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 };

describe('AccesosService', () => {
  let service: AccesosService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(AccesosService)));
  afterEach(() => http.verify());

  it('sin texto lista a quienes tienen acceso y con texto busca en Keycloak', () => {
    service.listar(null, 0, 20).subscribe();
    esperar(http, '/api/admin/users?page=0&size=20', 'GET', undefined, PAGINA);

    service.listar('perez', 1, 20).subscribe();
    esperar(http, '/api/admin/users?page=1&size=20&q=perez', 'GET', undefined, PAGINA);
  });

  it('envía los roles exactos y lleva los de la respuesta a mayúsculas', () => {
    const recibidos: AccessUser[] = [];
    service.asignarRoles('u1', ['ACUERDOS_LECTOR']).subscribe((u) => recibidos.push(u));
    esperar(
      http,
      '/api/admin/users/u1/roles',
      'PUT',
      { roles: ['ACUERDOS_LECTOR'] },
      { id: 'u1', roles: ['acuerdos_lector'] }
    );

    expect(recibidos[0].roles).toEqual(['ACUERDOS_LECTOR']);
  });
});
