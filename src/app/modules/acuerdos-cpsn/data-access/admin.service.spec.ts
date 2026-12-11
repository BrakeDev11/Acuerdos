import { HttpTestingController } from '@angular/common/http/testing';
import { AuditEntry, RouteRequest, TopicRequest } from '@/app/core/models/admin.model';
import { Page } from '@/app/core/models/page.model';
import { esperar, prepararHttp } from '@/testing/http-testing.util';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(AdminService)));
  afterEach(() => http.verify());

  it('administra el catálogo de materias', () => {
    const materia: TopicRequest = { name: 'Tachas', order: 2, active: true };

    service.listarMaterias().subscribe();
    esperar(http, '/api/admin/topics', 'GET');

    service.crearMateria(materia).subscribe();
    esperar(http, '/api/admin/topics', 'POST', materia);

    service.actualizarMateria('t4', materia).subscribe();
    esperar(http, '/api/admin/topics/t4', 'PUT', materia);
  });

  it('administra las rutas por su código', () => {
    const ruta = { code: 'PLENARY_VOTE' } as RouteRequest;

    service.listarRutas().subscribe();
    esperar(http, '/api/admin/routes', 'GET');

    service.crearRuta(ruta).subscribe();
    esperar(http, '/api/admin/routes', 'POST', ruta);

    service.actualizarRuta('PLENARY_VOTE', ruta).subscribe();
    esperar(http, '/api/admin/routes/PLENARY_VOTE', 'PUT', ruta);
  });

  it('consulta la auditoría paginada enviando solo los filtros con valor', () => {
    let pagina: Page<AuditEntry> | null = null;
    service
      .auditoria(
        { table: 'cat_topic', recordId: null, user: '', from: '2026-12-01', to: null },
        1,
        20
      )
      .subscribe((p) => (pagina = p));

    esperar(
      http,
      '/api/admin/audit?page=1&size=20&table=cat_topic&from=2026-12-01',
      'GET',
      undefined,
      { content: [], page: 1, size: 20, totalElements: 21, totalPages: 2 }
    );
    expect(pagina).toEqual({ content: [], page: 1, size: 20, totalElements: 21, totalPages: 2 });
  });
});
