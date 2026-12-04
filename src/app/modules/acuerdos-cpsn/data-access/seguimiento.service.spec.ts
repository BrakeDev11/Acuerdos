import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { SeguimientoFiltros } from '@/app/core/models/seguimiento.model';
import { parametrosDeFiltros, SeguimientoService } from './seguimiento.service';

const SIN_FILTROS: SeguimientoFiltros = { periodo: null, estado: null, ruta: null, q: '' };

describe('parametrosDeFiltros', () => {
  it('omite los filtros en "Todos"', () => {
    expect(parametrosDeFiltros({ ...SIN_FILTROS, q: '   ' }).keys()).toEqual([]);
  });

  it('envía los filtros con valor', () => {
    const params = parametrosDeFiltros({
      periodo: 2026,
      estado: 'PENDIENTE_PLENO',
      ruta: 'PLENO_VOTACION',
      q: ' 004 ',
    });

    expect(params.toString()).toBe('periodo=2026&estado=PENDIENTE_PLENO&ruta=PLENO_VOTACION&q=004');
  });
});

describe('SeguimientoService', () => {
  let service: SeguimientoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: '/api' } },
      ],
    });
    service = TestBed.inject(SeguimientoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista con paginación y orden', () => {
    service
      .listar({ ...SIN_FILTROS, periodo: 2026 }, { page: 1, size: 20, sort: 'materia,asc' })
      .subscribe();

    const req = http.expectOne((r) => r.url === '/api/seguimiento');
    expect(req.request.params.toString()).toBe('periodo=2026&page=1&size=20&sort=materia,asc');
    req.flush({ content: [], page: 1, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('consulta los KPIs del período y los indexa por etapa', async () => {
    const kpis = firstValueFrom(service.kpis(2026));
    const req = http.expectOne((r) => r.url === '/api/seguimiento/kpis');
    expect(req.request.params.get('periodo')).toBe('2026');
    req.flush({
      periodo: 2026,
      totalDocumentos: 2,
      totalPuntos: 5,
      pendientesCpsn: 1,
      pendientesPleno: 2,
      enEjecucion: 0,
      implementados: 1,
      cierres: 1,
    });

    expect((await kpis).porEstado.PENDIENTE_PLENO).toBe(2);
  });

  it('exporta con el nombre indicado por el servidor', async () => {
    const archivo = firstValueFrom(service.exportar('xlsx', SIN_FILTROS));
    const req = http.expectOne((r) => r.url === '/api/seguimiento/exportar');
    expect(req.request.params.get('formato')).toBe('xlsx');
    req.flush(new Blob(['x']), {
      headers: { 'Content-Disposition': 'attachment; filename="matriz-2026.xlsx"' },
    });

    expect((await archivo).nombre).toBe('matriz-2026.xlsx');
  });
});
