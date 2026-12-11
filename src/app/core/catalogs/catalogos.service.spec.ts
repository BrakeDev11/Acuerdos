import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { Catalogs } from '@/app/core/models/catalogos.model';
import { CatalogosService } from './catalogos.service';

const URL_CATALOGOS = '/api/catalogs';

const CATALOGOS_PRUEBA: Catalogs = {
  topics: [
    { id: 't2', name: 'Pagos e Inscripción', order: 2, active: true },
    { id: 't1', name: 'Bases y Cronogramas', order: 1, active: true },
    { id: 't3', name: 'Materia retirada', order: 3, active: false },
  ],
  routes: [
    {
      id: 'r1',
      code: 'PLENARY_VOTE',
      label: 'Al Pleno (Evaluación y votación)',
      shortLabel: 'Pleno (Votación)',
      requiresPlenary: true,
      requiresExecution: true,
      requiresReferral: true,
      order: 1,
      active: true,
    },
  ],
  documentTypes: [{ code: 'REPORT', label: 'Informe' }],
  sessionTypes: [{ code: 'ORDINARY', label: 'Ordinaria' }],
  cpsnOutcomes: [{ code: 'APPROVED', label: 'Aprobado' }],
  cpsnVotes: [{ code: 'UNANIMOUS', label: 'Unanimidad' }],
  plenaryOutcomes: [{ code: 'ACKNOWLEDGED', label: 'Toma conocimiento' }],
  plenaryVotes: [{ code: 'ACKNOWLEDGEMENT_ONLY', label: 'Solo conocimiento' }],
  executionStatuses: [{ code: 'IN_PROGRESS', label: 'En proceso' }],
  stages: [{ code: 'PENDING_PLENARY', label: 'Pendiente Pleno' }],
  statusDetails: [
    { code: 'PENDING_SG_REFERRAL', label: 'Pendiente remitir a SG', trafficLight: 'RED' },
    { code: 'IMPLEMENTED', label: 'Implementado', trafficLight: 'AMBER' },
  ],
};

describe('CatalogosService', () => {
  let service: CatalogosService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: APP_CONFIG, useValue: { apiUrl: '/api' } },
      ],
    });
    service = TestBed.inject(CatalogosService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide los catálogos una sola vez', async () => {
    const primera = service.cargar();
    const segunda = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(CATALOGOS_PRUEBA);

    expect(await primera).toBe(await segunda);
    expect(service.materias()).toHaveLength(3);
    expect(service.materiasActivas().map((m) => m.name)).toEqual([
      'Bases y Cronogramas',
      'Pagos e Inscripción',
    ]);
    expect(service.rutasActivas()[0]?.requiresPlenary).toBe(true);
  });

  it('busca una ruta por su código', async () => {
    const carga = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(CATALOGOS_PRUEBA);
    await carga;

    expect(service.ruta('PLENARY_VOTE')?.shortLabel).toBe('Pleno (Votación)');
    expect(service.ruta('OTRA')).toBeUndefined();
    expect(service.ruta(null)).toBeUndefined();
  });

  it('reintenta si la carga falló', async () => {
    const fallida = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(null, { status: 500, statusText: 'Error' });
    await expect(fallida).rejects.toBeTruthy();

    const reintento = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(CATALOGOS_PRUEBA);
    await expect(reintento).resolves.toEqual(CATALOGOS_PRUEBA);
  });

  it('traduce códigos a etiquetas', async () => {
    const carga = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(CATALOGOS_PRUEBA);
    await carga;

    expect(service.etiqueta('cpsnOutcomes', 'APPROVED')).toBe('Aprobado');
    expect(service.etiqueta('cpsnOutcomes', 'NEW_CODE')).toBe('NEW_CODE');
    expect(service.etiqueta('cpsnOutcomes', null)).toBe('—');
  });

  it('usa el semáforo del backend y, si falta, el de la especificación', async () => {
    expect(service.semaforo('PENDING_PLENARY')).toBe('RED');
    expect(service.semaforo('MINUTES_CLOSURE')).toBe('GREY');

    const carga = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(CATALOGOS_PRUEBA);
    await carga;

    // El catálogo manda aunque difiera de la tabla de respaldo.
    expect(service.semaforo('IMPLEMENTED')).toBe('AMBER');
    expect(service.semaforo('UNKNOWN_STATUS')).toBe('GREY');
    expect(service.semaforo(null)).toBe('GREY');
  });
});
