import { HttpTestingController } from '@angular/common/http/testing';
import { CpsnSessionRequest } from '@/app/core/models/sesion-cpsn.model';
import { PlenarySessionRequest, SgMemoRequest } from '@/app/core/models/sesion-pleno.model';
import { esperar, prepararHttp } from '@/testing/http-testing.util';
import { SesionesCpsnService } from './sesiones-cpsn.service';
import { SesionesPlenoService } from './sesiones-pleno.service';

const CUERPO = { sequence: '004' } as unknown;

describe('SesionesCpsnService', () => {
  let service: SesionesCpsnService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(SesionesCpsnService)));
  afterEach(() => http.verify());

  it('lista todas o solo las de un período', () => {
    service.listar(null).subscribe();
    esperar(http, '/api/cpsn-sessions', 'GET');

    service.listar(2026).subscribe();
    esperar(http, '/api/cpsn-sessions?period=2026', 'GET');
  });

  it('crea, edita, elimina y restaura desde la papelera', () => {
    service.crear(CUERPO as CpsnSessionRequest).subscribe();
    esperar(http, '/api/cpsn-sessions', 'POST', CUERPO);

    service.actualizar('s3', CUERPO as CpsnSessionRequest).subscribe();
    esperar(http, '/api/cpsn-sessions/s3', 'PUT', CUERPO);

    service.eliminar('s3').subscribe();
    esperar(http, '/api/cpsn-sessions/s3', 'DELETE');

    service.papelera(null).subscribe();
    esperar(http, '/api/cpsn-sessions/trash', 'GET');

    service.papelera(2026).subscribe();
    esperar(http, '/api/cpsn-sessions/trash?period=2026', 'GET');

    service.restaurar('s3').subscribe();
    esperar(http, '/api/cpsn-sessions/s3/restore', 'POST', null);
  });
});

describe('SesionesPlenoService', () => {
  let service: SesionesPlenoService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(SesionesPlenoService)));
  afterEach(() => http.verify());

  it('lista, crea, edita y elimina sesiones', () => {
    service.listar(null).subscribe();
    esperar(http, '/api/plenary-sessions', 'GET');

    service.listar(2025).subscribe();
    esperar(http, '/api/plenary-sessions?period=2025', 'GET');

    service.crear(CUERPO as PlenarySessionRequest).subscribe();
    esperar(http, '/api/plenary-sessions', 'POST', CUERPO);

    service.actualizar('p1', CUERPO as PlenarySessionRequest).subscribe();
    esperar(http, '/api/plenary-sessions/p1', 'PUT', CUERPO);

    service.eliminar('p1').subscribe();
    esperar(http, '/api/plenary-sessions/p1', 'DELETE');

    service.papelera(null).subscribe();
    esperar(http, '/api/plenary-sessions/trash', 'GET');

    service.papelera(2026).subscribe();
    esperar(http, '/api/plenary-sessions/trash?period=2026', 'GET');

    service.restaurar('p1').subscribe();
    esperar(http, '/api/plenary-sessions/p1/restore', 'POST', null);
  });

  it('gestiona los memorandos de una sesión', () => {
    const memo = { number: '015' } as unknown as SgMemoRequest;

    service.crearMemorando('p1', memo).subscribe();
    esperar(http, '/api/plenary-sessions/p1/memos', 'POST', memo);

    service.actualizarMemorando('p1', 'm6', memo).subscribe();
    esperar(http, '/api/plenary-sessions/p1/memos/m6', 'PUT', memo);

    service.eliminarMemorando('p1', 'm6').subscribe();
    esperar(http, '/api/plenary-sessions/p1/memos/m6', 'DELETE');
  });
});
