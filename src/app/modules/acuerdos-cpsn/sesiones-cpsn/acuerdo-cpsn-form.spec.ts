import { Subscription } from 'rxjs';
import { AcuerdoCpsn, PuntoPendiente } from '@/app/core/models/acuerdo.model';
import { SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import {
  agruparPorDocumento,
  armarSolicitudAcuerdo,
  armarSolicitudConSesionNueva,
  crearAcuerdoCpsnForm,
  ordenSugerido,
  ordenTexto,
  puntosSeleccionables,
  vincularAcuerdoCpsn,
} from './acuerdo-cpsn-form';

const HOY = new Date(2026, 11, 4, 15, 30);

function punto(puntoId: number, documentoId: number): PuntoPendiente {
  return {
    puntoId,
    documentoId,
    documentoNumero: `INFORME N° 00${documentoId}-2026-DSN/JNJ`,
    etiquetaPunto: 'Punto Único',
    materia: 'Bases y Cronogramas',
    descripcion: '…',
    estadoEtapa: 'PENDIENTE_CPSN',
    estadoDetalle: 'PENDIENTE_CPSN',
  };
}

const SESION = {
  id: 7,
  numeroCompleto: '007-2026-CPSN/JNJ',
  acuerdos: [{ nroOrden: 1 }, { nroOrden: 3 }],
} as SesionCpsn;

describe('formulario de acuerdo CPSN', () => {
  let sub: Subscription | undefined;
  afterEach(() => sub?.unsubscribe());

  it('escribe el orden como en las actas', () => {
    expect(ordenTexto(1)).toBe('Acuerdo Primero');
    expect(ordenTexto(4)).toBe('Acuerdo Cuarto');
    expect(ordenTexto(10)).toBe('Acuerdo Décimo');
    expect(ordenTexto(11)).toBe('Acuerdo Décimo Primero');
    expect(ordenTexto(22)).toBe('Acuerdo Vigésimo Segundo');
    expect(ordenTexto(120)).toBe('Acuerdo N° 120');
  });

  it('sugiere el siguiente orden de la sesión', () => {
    expect(ordenSugerido(SESION)).toBe(4);
    expect(ordenSugerido({ acuerdos: [] })).toBe(1);
    expect(ordenSugerido(null)).toBe(1);
  });

  it('nuevo acuerdo: sesión preseleccionada y orden sugerido', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);

    expect(form.controls.sesionId.value).toBe(7);
    expect(form.controls.nroOrden.value).toBe(4);
  });

  it('diferido u observado deshabilita y limpia votación, detalle y ruta', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.sentido.setValue('APROBADO');
    c.votacion.setValue('UNANIMIDAD');
    c.rutaCodigo.setValue('PLENO_VOTACION');

    c.sentido.setValue('DIFERIDO');

    expect(c.votacion.disabled).toBe(true);
    expect(c.rutaCodigo.disabled).toBe(true);
    expect(c.votacion.value).toBeNull();
    c.sentido.setValue('APROBADO');
    expect(c.votacion.enabled).toBe(true);
  });

  it('exige votación y ruta solo si el sentido las lleva, y al menos un punto', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.sentido.setValue('APROBADO');
    c.texto.setValue('Aprobar el informe');
    c.puntoIds.setValue([9]);

    expect(form.valid).toBe(false);
    c.sentido.setValue('OBSERVADO');
    expect(form.valid).toBe(true);
    c.puntoIds.setValue([]);
    expect(form.valid).toBe(false);
  });

  it('"Crear nueva sesión" cambia el selector por los datos de la sesión', () => {
    const form = crearAcuerdoCpsnForm(null, null, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;

    expect(c.sesion.disabled).toBe(true);
    c.nuevaSesion.setValue(true);
    expect(c.sesionId.disabled).toBe(true);
    expect(c.sesion.enabled).toBe(true);
    expect(c.nroOrden.value).toBe(1);
  });

  it('arma la solicitud con votación y ruta nulas para un diferido', () => {
    const form = crearAcuerdoCpsnForm(null, SESION, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.sentido.setValue('DIFERIDO');
    c.texto.setValue('  Diferir el punto  ');
    c.puntoIds.setValue([9]);

    expect(armarSolicitudAcuerdo(form, null)).toEqual({
      nroOrden: 4,
      ordenTexto: 'Acuerdo Cuarto',
      sentido: 'DIFERIDO',
      votacion: null,
      detalleVoto: null,
      rutaCodigo: null,
      texto: 'Diferir el punto',
      puntoIds: [9],
      modificadoEn: undefined,
    });
  });

  it('al editar conserva los datos y envía modificadoEn', () => {
    const acuerdo = {
      id: 11,
      sesionCpsnId: 7,
      nroOrden: 2,
      sentido: 'DESAPROBADO',
      votacion: 'MAYORIA',
      detalleVoto: '2 votos a favor, 1 en contra',
      rutaCodigo: 'CIERRE_ACTA',
      texto: 'Desaprobar los informes 002 y 003',
      puntos: [punto(2, 2), punto(3, 3)],
      modificadoEn: '2026-12-03T10:00:00-05:00',
    } as AcuerdoCpsn;
    const form = crearAcuerdoCpsnForm(acuerdo, null, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();

    expect(armarSolicitudAcuerdo(form, acuerdo)).toEqual({
      nroOrden: 2,
      ordenTexto: 'Acuerdo Segundo',
      sentido: 'DESAPROBADO',
      votacion: 'MAYORIA',
      detalleVoto: '2 votos a favor, 1 en contra',
      rutaCodigo: 'CIERRE_ACTA',
      texto: 'Desaprobar los informes 002 y 003',
      puntoIds: [2, 3],
      modificadoEn: '2026-12-03T10:00:00-05:00',
    });
  });

  it('arma la solicitud con sesión nueva (correlativo con ceros)', () => {
    const form = crearAcuerdoCpsnForm(null, null, HOY);
    sub = vincularAcuerdoCpsn(form).subscribe();
    const c = form.controls;
    c.nuevaSesion.setValue(true);
    c.sesion.controls.correlativo.setValue('7');
    c.sentido.setValue('OBSERVADO');
    c.texto.setValue('Observar');
    c.puntoIds.setValue([9]);

    const solicitud = armarSolicitudConSesionNueva(form);

    expect(solicitud.sesion).toEqual({
      periodo: 2026,
      correlativo: '007',
      fecha: '2026-12-04',
      tipo: 'ORDINARIA',
    });
    expect(solicitud.acuerdo.ordenTexto).toBe('Acuerdo Primero');
  });

  it('agrupa los puntos por documento y, al editar, suma los del acuerdo', () => {
    const pendientes = [punto(1, 1), punto(5, 2), punto(2, 1)];
    const acuerdo = { puntos: [punto(9, 3)] } as AcuerdoCpsn;

    const grupos = agruparPorDocumento(puntosSeleccionables(pendientes, acuerdo));

    expect(grupos.map((g) => g.documentoId)).toEqual([3, 1, 2]);
    expect(grupos[1].puntos.map((p) => p.puntoId)).toEqual([1, 2]);
    expect(puntosSeleccionables([punto(9, 3)], acuerdo)).toHaveLength(1);
  });
});
