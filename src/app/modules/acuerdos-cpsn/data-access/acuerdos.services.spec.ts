import { HttpTestingController } from '@angular/common/http/testing';
import { CpsnAgreementRequest } from '@/app/core/models/acuerdo.model';
import { SgReferralRequest } from '@/app/core/models/sesion-cpsn.model';
import { PlenaryAgreementRequest } from '@/app/core/models/sesion-pleno.model';
import { esperar, prepararHttp } from '@/testing/http-testing.util';
import { AcuerdosCpsnService } from './acuerdos-cpsn.service';
import { AcuerdosPlenoService } from './acuerdos-pleno.service';
import { RemisionesSgService } from './remisiones-sg.service';

/** Los cuerpos solo viajan: el servicio no los transforma. */
const CUERPO = { text: 'Prueba' } as unknown;

describe('AcuerdosCpsnService', () => {
  let service: AcuerdosCpsnService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(AcuerdosCpsnService)));
  afterEach(() => http.verify());

  it('registra en una sesión o junto con una sesión nueva', () => {
    service.registrar('s3', CUERPO as CpsnAgreementRequest).subscribe();
    esperar(http, '/api/cpsn-sessions/s3/agreements', 'POST', CUERPO);

    service.registrarConSesionNueva(CUERPO as never).subscribe();
    esperar(http, '/api/cpsn-agreements/with-new-session', 'POST', CUERPO);
  });

  it('edita, elimina y lista los pendientes de remisión', () => {
    service.actualizar('a8', CUERPO as CpsnAgreementRequest).subscribe();
    esperar(http, '/api/cpsn-agreements/a8', 'PUT', CUERPO);

    service.eliminar('a8').subscribe();
    esperar(http, '/api/cpsn-agreements/a8', 'DELETE');

    service.pendientesRemision().subscribe();
    esperar(http, '/api/cpsn-agreements/pending-referral', 'GET');
  });
});

describe('AcuerdosPlenoService', () => {
  let service: AcuerdosPlenoService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(AcuerdosPlenoService)));
  afterEach(() => http.verify());

  it('registra, edita y elimina', () => {
    service.registrar('p2', CUERPO as PlenaryAgreementRequest).subscribe();
    esperar(http, '/api/plenary-sessions/p2/agreements', 'POST', CUERPO);

    service.actualizar('a5', CUERPO as PlenaryAgreementRequest).subscribe();
    esperar(http, '/api/plenary-agreements/a5', 'PUT', CUERPO);

    service.eliminar('a5').subscribe();
    esperar(http, '/api/plenary-agreements/a5', 'DELETE');
  });
});

describe('RemisionesSgService', () => {
  let service: RemisionesSgService;
  let http: HttpTestingController;

  beforeEach(() => ({ service, http } = prepararHttp(RemisionesSgService)));
  afterEach(() => http.verify());

  it('registra, edita y anula', () => {
    service.registrar('s4', CUERPO as SgReferralRequest).subscribe();
    esperar(http, '/api/cpsn-sessions/s4/sg-referrals', 'POST', CUERPO);

    service.actualizar('r9', CUERPO as SgReferralRequest).subscribe();
    esperar(http, '/api/sg-referrals/r9', 'PUT', CUERPO);

    service.anular('r9').subscribe();
    esperar(http, '/api/sg-referrals/r9', 'DELETE');
  });
});
