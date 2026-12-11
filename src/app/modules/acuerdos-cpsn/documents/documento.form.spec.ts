import { DocumentDetail, Point } from '@/app/core/models/documento.model';
import { nombreCampo } from './documento-form-dialog.component';
import {
  armarSolicitud,
  crearDocumentoForm,
  crearPuntoForm,
  etiquetaPunto,
  prefijoNumero,
  puntoRetirable,
} from './documento.form';

function punto(cambios: Partial<Point>): Point {
  return {
    id: 'p1',
    documentId: 'd3',
    order: 1,
    pointLabel: 'Punto 1 de 2',
    topicId: 't7',
    topic: 'Recursos de Reconsideración',
    description: 'Resolver recurso.',
    observations: null,
    stage: 'PENDING_CPSN',
    statusDetail: 'PENDING_CPSN',
    createdBy: 'seed',
    createdAt: '2026-12-03T17:23:42-05:00',
    updatedAt: null,
    ...cambios,
  };
}

const DOCUMENTO: DocumentDetail = {
  id: 'd3',
  documentType: 'OFFICIAL_LETTER',
  number: '025-2026-DSN/JNJ',
  fullNumber: 'OFICIO N° 025-2026-DSN/JNJ',
  issueDate: '2026-02-25',
  period: 2026,
  call: 'Convocatoria N° 001-2026-SN/JNJ',
  reference: null,
  subject: 'Elevación de recursos',
  file: null,
  points: [
    punto({
      id: 'p7',
      order: 2,
      topicId: 't8',
      description: 'Dar cuenta al Pleno.',
      updatedAt: '2026-12-04T09:00:00-05:00',
    }),
    punto({ id: 'p6', order: 1 }),
  ],
  createdBy: 'seed',
  createdAt: '2026-12-03T17:23:42-05:00',
  updatedBy: null,
  updatedAt: '2026-12-04T10:00:00-05:00',
};

describe('formulario de documento', () => {
  it('al registrar empieza con la fecha de hoy, Informe y un punto vacío inválido', () => {
    const form = crearDocumentoForm(null, new Date(2026, 11, 4, 15, 30));

    expect(form.controls.documentType.value).toBe('REPORT');
    expect(form.controls.issueDate.value).toEqual(new Date(2026, 11, 4));
    expect(form.controls.points.length).toBe(1);
    expect(form.valid).toBe(false);
  });

  it('al editar carga los datos y ordena los puntos por orden', () => {
    const form = crearDocumentoForm(DOCUMENTO);

    expect(form.controls.number.value).toBe('025-2026-DSN/JNJ');
    expect(form.controls.issueDate.value).toEqual(new Date(2026, 1, 25));
    expect(form.controls.points.controls.map((p) => p.controls.id.value)).toEqual(['p6', 'p7']);
    expect(form.valid).toBe(true);
  });

  it('rechaza un asunto con solo espacios', () => {
    const form = crearDocumentoForm(DOCUMENTO);
    form.controls.subject.setValue('   ');

    expect(form.controls.subject.hasError('required')).toBe(true);
  });

  it('arma la solicitud: recorta textos, opcionales vacíos en null y envía updatedAt', () => {
    const form = crearDocumentoForm(DOCUMENTO);
    form.controls.number.setValue('  025-2026-DSN/JNJ ');
    form.controls.reference.setValue('   ');
    const nuevo = crearPuntoForm();
    nuevo.patchValue({ topicId: 't9', description: ' Nuevo punto ' });
    form.controls.points.push(nuevo);

    expect(armarSolicitud(form, DOCUMENTO)).toEqual({
      documentType: 'OFFICIAL_LETTER',
      number: '025-2026-DSN/JNJ',
      issueDate: '2026-02-25',
      call: 'Convocatoria N° 001-2026-SN/JNJ',
      reference: null,
      subject: 'Elevación de recursos',
      fileId: null,
      points: [
        {
          id: 'p6',
          topicId: 't7',
          description: 'Resolver recurso.',
          observations: null,
          updatedAt: null,
        },
        {
          id: 'p7',
          topicId: 't8',
          description: 'Dar cuenta al Pleno.',
          observations: null,
          updatedAt: '2026-12-04T09:00:00-05:00',
        },
        {
          id: null,
          topicId: 't9',
          description: 'Nuevo punto',
          observations: null,
          updatedAt: null,
        },
      ],
      updatedAt: '2026-12-04T10:00:00-05:00',
    });
  });

  it('envía el id del PDF adjunto', () => {
    const form = crearDocumentoForm(DOCUMENTO);
    form.controls.file.setValue({ id: 'f40', originalName: 'oficio.pdf', sizeBytes: 100 });

    expect(armarSolicitud(form, null).fileId).toBe('f40');
  });

  it('numera los puntos y muestra el prefijo del tipo', () => {
    expect(etiquetaPunto(0, 1)).toBe('Punto Único');
    expect(etiquetaPunto(1, 3)).toBe('Punto 2 de 3');
    expect(prefijoNumero('REPORT')).toBe('INFORME N°');
    expect(prefijoNumero('OFFICIAL_LETTER')).toBe('OFICIO N°');
    expect(prefijoNumero('OTHER')).toBe('');
  });

  it('solo deja retirar puntos nuevos o sin acuerdos de la CPSN', () => {
    expect(puntoRetirable(undefined)).toBe(true);
    expect(puntoRetirable(punto({ statusDetail: 'PENDING_CPSN' }))).toBe(true);
    expect(puntoRetirable(punto({ statusDetail: 'OBSERVED_CPSN' }))).toBe(false);
  });

  it('traduce los campos de error de la API', () => {
    expect(nombreCampo('number')).toBe('Número');
    expect(nombreCampo('points[1].description')).toBe('Punto 2, descripción');
    expect(nombreCampo('otro')).toBe('otro');
  });
});
