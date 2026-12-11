import { HttpTestingController } from '@angular/common/http/testing';
import { DocumentRequest } from '@/app/core/models/documento.model';
import { esperar, prepararHttp } from '@/testing/http-testing.util';
import { DocumentosService } from './documentos.service';

const SOLICITUD: DocumentRequest = {
  documentType: 'REPORT',
  number: '026-2026-DSN/JNJ',
  issueDate: '2026-11-28',
  call: null,
  reference: null,
  subject: 'Prueba',
  fileId: null,
  points: [{ id: null, topicId: 't1', description: 'Punto', observations: null }],
  updatedAt: null,
};

describe('DocumentosService', () => {
  let service: DocumentosService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(DocumentosService)));
  afterEach(() => http.verify());

  it('lista sin parámetros cuando no hay filtros', () => {
    service.listar({ period: null, progress: 'ALL', q: '  ' }).subscribe();
    esperar(http, '/api/documents', 'GET', undefined, []);
  });

  it('envía período, avance y búsqueda', () => {
    service.listar({ period: 2026, progress: 'PENDING', q: ' 026 ' }).subscribe();
    esperar(http, '/api/documents?period=2026&progress=PENDING&q=026', 'GET', undefined, []);
  });

  it('obtiene, crea, edita y elimina con el método correcto', () => {
    service.obtener('d7').subscribe();
    esperar(http, '/api/documents/d7', 'GET');

    service.crear(SOLICITUD).subscribe();
    esperar(http, '/api/documents', 'POST', SOLICITUD);

    service.actualizar('d7', SOLICITUD).subscribe();
    esperar(http, '/api/documents/d7', 'PUT', SOLICITUD);

    service.eliminar('d7').subscribe();
    esperar(http, '/api/documents/d7', 'DELETE');
  });

  it('el ADMIN fuerza la edición o eliminación con dependencias enviando force=true', () => {
    service.actualizar('d7', SOLICITUD, true).subscribe();
    esperar(http, '/api/documents/d7?force=true', 'PUT', SOLICITUD);

    service.eliminar('d7', true).subscribe();
    esperar(http, '/api/documents/d7?force=true', 'DELETE');
  });

  it('agrega un punto a un documento existente', () => {
    const punto = SOLICITUD.points[0]!;
    service.agregarPunto('d7', punto).subscribe();
    esperar(http, '/api/documents/d7/points', 'POST', punto);
  });
});
