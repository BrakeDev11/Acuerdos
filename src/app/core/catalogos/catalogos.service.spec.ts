import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import { Catalogos } from '@/app/core/models/catalogos.model';
import { CatalogosService } from './catalogos.service';

const URL_CATALOGOS = '/api/catalogos';

const CATALOGOS_PRUEBA: Catalogos = {
  materias: [
    { id: 2, nombre: 'Pagos e Inscripción', orden: 2, activo: true },
    { id: 1, nombre: 'Bases y Cronogramas', orden: 1, activo: true },
    { id: 3, nombre: 'Materia retirada', orden: 3, activo: false },
  ],
  rutas: [
    {
      codigo: 'PLENO_VOTACION',
      etiqueta: 'Al Pleno (Evaluación y votación)',
      etiquetaCorta: 'Pleno (Votación)',
      requierePleno: true,
      requiereEjecucion: true,
      requiereRemision: true,
      orden: 1,
      activo: true,
    },
  ],
  tiposDocumento: [{ codigo: 'INFORME', etiqueta: 'Informe' }],
  tiposSesion: [{ codigo: 'ORDINARIA', etiqueta: 'Ordinaria' }],
  sentidosCpsn: [{ codigo: 'APROBADO', etiqueta: 'Aprobado' }],
  votaciones: [{ codigo: 'UNANIMIDAD', etiqueta: 'Unanimidad' }],
  sentidosPleno: [{ codigo: 'TOMA_CONOCIMIENTO', etiqueta: 'Toma conocimiento' }],
  votacionesPleno: [{ codigo: 'SOLO_CONOCIMIENTO', etiqueta: 'Solo conocimiento' }],
  estadosEjecucion: [{ codigo: 'EN_PROCESO', etiqueta: 'En proceso' }],
  estadosEtapa: [{ codigo: 'PENDIENTE_PLENO', etiqueta: 'Pendiente Pleno' }],
  estadosDetalle: [
    { codigo: 'PENDIENTE_REMITIR_SG', etiqueta: 'Pendiente remitir a SG', semaforo: 'ROJO' },
    { codigo: 'IMPLEMENTADO', etiqueta: 'Implementado', semaforo: 'AMBAR' },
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
    expect(service.materiasActivas().map((m) => m.nombre)).toEqual([
      'Bases y Cronogramas',
      'Pagos e Inscripción',
    ]);
    expect(service.rutasActivas()[0]?.requierePleno).toBe(true);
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

    expect(service.etiqueta('sentidosCpsn', 'APROBADO')).toBe('Aprobado');
    expect(service.etiqueta('sentidosCpsn', 'NUEVO_CODIGO')).toBe('NUEVO_CODIGO');
    expect(service.etiqueta('sentidosCpsn', null)).toBe('—');
  });

  it('usa el semáforo del backend y, si falta, el de la especificación', async () => {
    expect(service.semaforo('PENDIENTE_PLENO')).toBe('ROJO');
    expect(service.semaforo('CIERRE_ACTA')).toBe('GRIS');

    const carga = service.cargar();
    http.expectOne(URL_CATALOGOS).flush(CATALOGOS_PRUEBA);
    await carga;

    // El catálogo manda aunque difiera de la tabla de respaldo.
    expect(service.semaforo('IMPLEMENTADO')).toBe('AMBAR');
    expect(service.semaforo('ESTADO_DESCONOCIDO')).toBe('GRIS');
    expect(service.semaforo(null)).toBe('GRIS');
  });
});
