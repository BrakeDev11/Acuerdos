import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { DocumentosService } from './documentos.service';

describe('DocumentosService', () => {
  let service: DocumentosService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: '/api' } },
      ],
    });
    service = TestBed.inject(DocumentosService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista sin parámetros cuando no hay filtros', () => {
    service.listar({ periodo: null, avance: 'TODOS', q: '  ' }).subscribe();

    http.expectOne('/api/documentos').flush([]);
  });

  it('envía período, avance y búsqueda', () => {
    service.listar({ periodo: 2026, avance: 'PENDIENTES', q: ' 026 ' }).subscribe();

    http.expectOne('/api/documentos?periodo=2026&avance=PENDIENTES&q=026').flush([]);
  });

  it('crea, edita y elimina con el método correcto', () => {
    const solicitud = {
      tipoDocumento: 'INFORME' as const,
      numero: '026-2026-DSN/JNJ',
      fechaEmision: '2026-11-28',
      asunto: 'Prueba',
      puntos: [{ materiaId: 1, descripcion: 'Punto' }],
    };
    service.crear(solicitud).subscribe();
    service.actualizar(7, solicitud).subscribe();
    service.eliminar(7).subscribe();

    const alta = http.expectOne('/api/documentos');
    const cambios = http.match('/api/documentos/7');

    expect(alta.request.method).toBe('POST');
    expect(alta.request.body).toEqual(solicitud);
    expect(cambios.map((p) => p.request.method)).toEqual(['PUT', 'DELETE']);
    [alta, ...cambios].forEach((p) => p.flush(null));
  });

  it('el ADMIN elimina con dependencias enviando forzar=true', () => {
    service.eliminar(7, true).subscribe();

    const peticion = http.expectOne('/api/documentos/7?forzar=true');
    expect(peticion.request.method).toBe('DELETE');
    peticion.flush(null);
  });
});
