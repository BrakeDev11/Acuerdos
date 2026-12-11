import { HttpTestingController } from '@angular/common/http/testing';
import { PointRequest } from '@/app/core/models/documento.model';
import { ExecutionRequest } from '@/app/core/models/ejecucion.model';
import { ArchiveDocument } from '@/app/core/models/repositorio.model';
import { esperar, prepararHttp } from '@/testing/http-testing.util';
import { EjecucionesService } from './ejecuciones.service';
import { PuntosService } from './puntos.service';
import { RepositorioService } from './repositorio.service';

describe('EjecucionesService', () => {
  let service: EjecucionesService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(EjecucionesService)));
  afterEach(() => http.verify());

  it('lista, registra, edita y elimina las acciones de un punto', () => {
    const cuerpo = { status: 'IMPLEMENTED' } as unknown as ExecutionRequest;

    service.listar('p7').subscribe();
    esperar(http, '/api/points/p7/executions', 'GET');

    service.registrar('p7', cuerpo).subscribe();
    esperar(http, '/api/points/p7/executions', 'POST', cuerpo);

    service.actualizar('e3', cuerpo).subscribe();
    esperar(http, '/api/executions/e3', 'PUT', cuerpo);

    service.eliminar('e3').subscribe();
    esperar(http, '/api/executions/e3', 'DELETE');
  });
});

describe('PuntosService', () => {
  let service: PuntosService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(PuntosService)));
  afterEach(() => http.verify());

  it('consulta la traza y los pendientes de CPSN y de Pleno', () => {
    service.traza('p7').subscribe();
    esperar(http, '/api/points/p7/trace', 'GET');

    service.pendientesCpsn().subscribe();
    esperar(http, '/api/points/pending-cpsn', 'GET');

    service.pendientesPleno().subscribe();
    esperar(http, '/api/points/pending-plenary', 'GET');
  });

  it('edita un punto', () => {
    const cuerpo = { id: 'p7', topicId: 't1', description: 'x' } as PointRequest;
    service.actualizar('p7', cuerpo).subscribe();
    esperar(http, '/api/points/p7', 'PUT', cuerpo);
  });
});

describe('RepositorioService', () => {
  let service: RepositorioService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(RepositorioService)));
  afterEach(() => http.verify());

  it('omite los filtros vacíos', () => {
    service.listar({ type: null, q: '  ', documentId: null }).subscribe();
    esperar(http, '/api/document-archive', 'GET', undefined, []);
  });

  it('envía tipo, búsqueda y documento, y normaliza la respuesta', () => {
    let recibido: ArchiveDocument[] = [];
    service
      .listar({ type: 'CPSN_MINUTES', q: ' 008 ', documentId: 'd3' })
      .subscribe((expedientes) => (recibido = expedientes));

    esperar(
      http,
      '/api/document-archive?type=CPSN_MINUTES&q=008&documentId=d3',
      'GET',
      undefined,
      []
    );
    expect(recibido).toEqual([]);
  });
});
