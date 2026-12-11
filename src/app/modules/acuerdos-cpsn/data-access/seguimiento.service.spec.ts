import { HttpTestingController } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { TrackingFilters } from '@/app/core/models/seguimiento.model';
import { prepararHttp } from '@/testing/http-testing.util';
import { parametrosDeFiltros, SeguimientoService } from './seguimiento.service';

const SIN_FILTROS: TrackingFilters = { period: null, stage: null, route: null, q: '' };

describe('parametrosDeFiltros', () => {
  it('omite los filtros en "Todos"', () => {
    expect(parametrosDeFiltros({ ...SIN_FILTROS, q: '   ' }).keys()).toEqual([]);
  });

  it('envía los filtros con valor', () => {
    const params = parametrosDeFiltros({
      period: 2026,
      stage: 'PENDING_PLENARY',
      route: 'PLENARY_VOTE',
      q: ' 004 ',
    });

    expect(params.toString()).toBe('period=2026&stage=PENDING_PLENARY&route=PLENARY_VOTE&q=004');
  });
});

describe('SeguimientoService', () => {
  let service: SeguimientoService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(SeguimientoService)));
  afterEach(() => http.verify());

  it('lista con paginación y orden', () => {
    service
      .listar({ ...SIN_FILTROS, period: 2026 }, { page: 1, size: 20, sort: 'topic,asc' })
      .subscribe();

    const req = http.expectOne((r) => r.url === '/api/tracking');
    expect(req.request.params.toString()).toBe('period=2026&page=1&size=20&sort=topic,asc');
    req.flush({ content: [], page: 1, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('consulta los KPIs del período y los indexa por etapa', async () => {
    const kpis = firstValueFrom(service.kpis(2026));
    const req = http.expectOne((r) => r.url === '/api/tracking/kpis');
    expect(req.request.params.get('period')).toBe('2026');
    req.flush({
      period: 2026,
      totalDocuments: 2,
      totalPoints: 5,
      pendingCpsn: 1,
      pendingPlenary: 2,
      inExecution: 0,
      implemented: 1,
      closed: 1,
    });

    expect((await kpis).byStage.PENDING_PLENARY).toBe(2);
  });

  it('exporta con el nombre indicado por el servidor', async () => {
    const archivo = firstValueFrom(service.exportar('xlsx', SIN_FILTROS));
    const req = http.expectOne((r) => r.url === '/api/tracking/export');
    expect(req.request.params.get('format')).toBe('xlsx');
    req.flush(new Blob(['x']), {
      headers: { 'Content-Disposition': 'attachment; filename="matriz-2026.xlsx"' },
    });

    expect((await archivo).nombre).toBe('matriz-2026.xlsx');
  });
});
