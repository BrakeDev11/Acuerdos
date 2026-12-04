import { DocumentoDetalle, PuntoDetalle } from '@/app/core/models/documento.model';
import {
  armarSolicitud,
  crearDocumentoForm,
  crearPuntoForm,
  etiquetaPunto,
  prefijoNumero,
  puntoRetirable,
} from './documento-form';
import { nombreCampo } from './documento-form-dialog.component';

function punto(cambios: Partial<PuntoDetalle>): PuntoDetalle {
  return {
    id: 1,
    documentoId: 3,
    nroOrden: 1,
    etiquetaPunto: 'Punto 1 de 2',
    materiaId: 7,
    materia: 'Recursos de Reconsideración',
    descripcion: 'Resolver recurso.',
    observaciones: null,
    estadoEtapa: 'PENDIENTE_CPSN',
    estadoDetalle: 'PENDIENTE_CPSN',
    creadoPor: 'seed',
    creadoEn: '2026-12-03T17:23:42-05:00',
    modificadoEn: null,
    ...cambios,
  };
}

const DOCUMENTO: DocumentoDetalle = {
  id: 3,
  tipoDocumento: 'OFICIO',
  numero: '025-2026-DSN/JNJ',
  numeroCompleto: 'OFICIO N° 025-2026-DSN/JNJ',
  fechaEmision: '2026-02-25',
  periodo: 2026,
  convocatoria: 'Convocatoria N° 001-2026-SN/JNJ',
  referencia: null,
  asunto: 'Elevación de recursos',
  archivo: null,
  puntos: [
    punto({ id: 7, nroOrden: 2, materiaId: 8, descripcion: 'Dar cuenta al Pleno.' }),
    punto({ id: 6, nroOrden: 1 }),
  ],
  creadoPor: 'seed',
  creadoEn: '2026-12-03T17:23:42-05:00',
  modificadoPor: null,
  modificadoEn: '2026-12-04T10:00:00-05:00',
};

describe('formulario de documento', () => {
  it('al registrar empieza con la fecha de hoy, INFORME y un punto vacío inválido', () => {
    const form = crearDocumentoForm(null, new Date(2026, 11, 4, 15, 30));

    expect(form.controls.tipoDocumento.value).toBe('INFORME');
    expect(form.controls.fechaEmision.value).toEqual(new Date(2026, 11, 4));
    expect(form.controls.puntos.length).toBe(1);
    expect(form.valid).toBe(false);
  });

  it('al editar carga los datos y ordena los puntos por nroOrden', () => {
    const form = crearDocumentoForm(DOCUMENTO);

    expect(form.controls.numero.value).toBe('025-2026-DSN/JNJ');
    expect(form.controls.fechaEmision.value).toEqual(new Date(2026, 1, 25));
    expect(form.controls.puntos.controls.map((p) => p.controls.id.value)).toEqual([6, 7]);
    expect(form.valid).toBe(true);
  });

  it('rechaza un asunto con solo espacios', () => {
    const form = crearDocumentoForm(DOCUMENTO);
    form.controls.asunto.setValue('   ');

    expect(form.controls.asunto.hasError('required')).toBe(true);
  });

  it('arma la solicitud: recorta textos, omite opcionales vacíos y envía modificadoEn', () => {
    const form = crearDocumentoForm(DOCUMENTO);
    form.controls.numero.setValue('  025-2026-DSN/JNJ ');
    form.controls.referencia.setValue('   ');
    const nuevo = crearPuntoForm();
    nuevo.setValue({ id: null, materiaId: 9, descripcion: ' Nuevo punto ' });
    form.controls.puntos.push(nuevo);

    expect(armarSolicitud(form, DOCUMENTO)).toEqual({
      tipoDocumento: 'OFICIO',
      numero: '025-2026-DSN/JNJ',
      fechaEmision: '2026-02-25',
      convocatoria: 'Convocatoria N° 001-2026-SN/JNJ',
      referencia: undefined,
      asunto: 'Elevación de recursos',
      archivoId: undefined,
      puntos: [
        { id: 6, materiaId: 7, descripcion: 'Resolver recurso.' },
        { id: 7, materiaId: 8, descripcion: 'Dar cuenta al Pleno.' },
        { id: undefined, materiaId: 9, descripcion: 'Nuevo punto' },
      ],
      modificadoEn: '2026-12-04T10:00:00-05:00',
    });
  });

  it('envía el id del PDF adjunto', () => {
    const form = crearDocumentoForm(DOCUMENTO);
    form.controls.archivo.setValue({ id: 40, nombreOriginal: 'oficio.pdf', tamanoBytes: 100 });

    expect(armarSolicitud(form, null).archivoId).toBe(40);
  });

  it('numera los puntos y muestra el prefijo del tipo', () => {
    expect(etiquetaPunto(0, 1)).toBe('Punto Único');
    expect(etiquetaPunto(1, 3)).toBe('Punto 2 de 3');
    expect(prefijoNumero('INFORME')).toBe('INFORME N°');
    expect(prefijoNumero('OTROS')).toBe('');
  });

  it('solo deja retirar puntos nuevos o sin acuerdos de la CPSN', () => {
    expect(puntoRetirable(undefined)).toBe(true);
    expect(puntoRetirable(punto({ estadoDetalle: 'PENDIENTE_CPSN' }))).toBe(true);
    expect(puntoRetirable(punto({ estadoDetalle: 'OBSERVADO_CPSN' }))).toBe(false);
  });

  it('traduce los campos de error de la API', () => {
    expect(nombreCampo('numero')).toBe('Número');
    expect(nombreCampo('puntos[1].descripcion')).toBe('Punto 2, descripción');
    expect(nombreCampo('otro')).toBe('otro');
  });
});
