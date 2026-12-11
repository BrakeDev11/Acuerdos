import { Execution } from '@/app/core/models/ejecucion.model';
import { armarSolicitudEjecucion, crearEjecucionForm } from './ejecucion.form';

const HOY = new Date(2026, 11, 7);

describe('formulario de ejecución', () => {
  it('nueva: fecha de hoy, Implementado y exige la acción realizada', () => {
    const form = crearEjecucionForm(null, HOY);

    expect(form.controls.executionDate.value).toEqual(new Date(2026, 11, 7));
    expect(form.controls.status.value).toBe('IMPLEMENTED');
    expect(form.valid).toBe(false);
    form.controls.actionTaken.setValue('   ');
    expect(form.valid).toBe(false);
  });

  it('arma el cuerpo: acción directa sin documento ni PDF', () => {
    const form = crearEjecucionForm(null, HOY);
    form.controls.actionTaken.setValue('  Se publicó el cronograma modificado ');

    expect(armarSolicitudEjecucion(form, null)).toEqual({
      executionDate: '2026-12-07',
      issuedDocument: null,
      description: null,
      actionTaken: 'Se publicó el cronograma modificado',
      status: 'IMPLEMENTED',
      issuedFileId: null,
      supportFileId: null,
      updatedAt: null,
    });
  });

  it('edición: conserva los datos y envía los id de los PDF', () => {
    const ejecucion: Execution = {
      id: 'e3',
      pointId: 'p7',
      origin: 'Gestión DSN',
      executionDate: '2026-03-06',
      issuedDocument: 'OFICIO N° 210-2026-DSN/JNJ',
      description: 'Remite cronograma',
      actionTaken: 'Se publicó.',
      status: 'IN_PROGRESS',
      issuedFile: { id: 'f41', originalName: 'oficio.pdf', sizeBytes: 1 },
      supportFile: { id: 'f50', originalName: 'captura.pdf', sizeBytes: 1 },
      createdBy: 'seed',
      createdAt: '2026-12-03T17:23:42-05:00',
      updatedAt: '2026-12-04T10:00:00-05:00',
    };

    expect(armarSolicitudEjecucion(crearEjecucionForm(ejecucion, HOY), ejecucion)).toEqual({
      executionDate: '2026-03-06',
      issuedDocument: 'OFICIO N° 210-2026-DSN/JNJ',
      description: 'Remite cronograma',
      actionTaken: 'Se publicó.',
      status: 'IN_PROGRESS',
      issuedFileId: 'f41',
      supportFileId: 'f50',
      updatedAt: '2026-12-04T10:00:00-05:00',
    });
  });
});
