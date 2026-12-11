import { AuditEntry } from '@/app/core/models/admin.model';
import {
  cambiosAuditoria,
  detalleAuditoria,
  etiquetaOperacion,
  etiquetaTabla,
  ipLegible,
  normalizarAuditoria,
  tonoAccion,
  TraductorAuditoria,
} from './auditoria.util';

const ETIQUETAS: Record<string, string> = {
  IN_PROGRESS: 'En proceso',
  IMPLEMENTED: 'Implementado',
  APPROVED: 'Aprobado',
};

const T: TraductorAuditoria = {
  etiqueta: (catalogo, codigo) =>
    `${ETIQUETAS[codigo] ?? codigo}${catalogo.startsWith('plenary') ? ' (Pleno)' : ''}`,
  materia: (id) => (id === 't1' ? 'Bases y Cronogramas' : null),
  ruta: (codigo) => (codigo === 'PLENARY_VOTE' ? 'Al Pleno (votación)' : null),
};

function registro(cambios: Partial<AuditEntry>): AuditEntry {
  return {
    id: 'au1',
    eventAt: '2026-12-07T18:41:00-05:00',
    user: 'prueba_registrador',
    action: 'INSERT',
    table: 'trx_ejecucion',
    recordId: '01a252e2-8234-7063-8e57-0739505c9838',
    sourceIp: null,
    changes: [],
    ...cambios,
  };
}

describe('auditoría: normalización', () => {
  it('deja solo los campos que cambiaron, con sus valores originales', () => {
    expect(
      cambiosAuditoria('{"name":"Medidas Cauterales","order":3}', {
        name: 'Medidas Cautelares',
        order: 3,
      })
    ).toEqual([{ field: 'name', before: 'Medidas Cauterales', after: 'Medidas Cautelares' }]);
    expect(cambiosAuditoria(null, '{"minutes_signed":true}')).toEqual([
      { field: 'minutesSigned', before: undefined, after: true },
    ]);
  });

  it('normaliza una página de AuditEntryDto', () => {
    const pagina = normalizarAuditoria({
      content: [
        {
          id: 'au9',
          table: 'cat_materia',
          recordId: 't4',
          action: 'update',
          user: 'jperez',
          sourceIp: '10.0.0.1',
          eventAt: '2026-12-01T10:00:00-05:00',
          before: '{"active":true}',
          after: '{"active":false}',
        },
      ],
      page: 0,
      size: 20,
      totalElements: 41,
      totalPages: 3,
    });

    expect(pagina.totalElements).toBe(41);
    expect(pagina.content[0]).toMatchObject({
      action: 'UPDATE',
      changes: [{ field: 'active', before: true, after: false }],
    });
  });
});

describe('auditoría: presentación', () => {
  it('muestra la IP de origen tal como la registró el backend', () => {
    expect(ipLegible('10.20.30.40')).toBe('10.20.30.40');
    expect(ipLegible('::ffff:192.168.0.15')).toBe('192.168.0.15');
    expect(ipLegible('fe80::1')).toBe('fe80::1');
    expect(ipLegible('  ')).toBeNull();
    expect(ipLegible(null)).toBeNull();
  });

  it('nombra la operación y la tabla en español', () => {
    expect(etiquetaOperacion('INSERT')).toBe('Registro');
    expect(etiquetaOperacion('UPDATE')).toBe('Modificación');
    expect(etiquetaOperacion('DELETE')).toBe('Eliminación');
    expect(etiquetaOperacion('LOGIN')).toBe('LOGIN');
    expect(etiquetaTabla('trx_ejecucion')).toBe('Acción de ejecución');
    expect(etiquetaTabla('trx_archivo')).toBe('Archivo PDF');
    expect(etiquetaTabla('trx_tabla_nueva')).toBe('Tabla nueva');
    expect(tonoAccion('INSERT')).toBe('VERDE');
    expect(tonoAccion('UPDATE')).toBe('AZUL');
    expect(tonoAccion('DELETE')).toBe('ROJO');
  });

  it('registro de una ejecución: oculta datos técnicos y traduce valores', () => {
    const r = registro({
      changes: cambiosAuditoria(null, {
        id: '01a252e2',
        pointId: '01a252bf',
        createdAt: '2026-12-07T18:41:45-05:00',
        createdBy: 'prueba_registrador',
        executionDate: '2026-12-07',
        issuedDocument: 'OFICIO 002-2026-DSN/JNJ',
        actionTaken: 'Se notificó a los postulantes.',
        status: 'IN_PROGRESS',
        issuedFile: { id: 'f1', originalName: 'oficio.pdf', mimeType: 'application/pdf' },
      }),
    });

    expect(detalleAuditoria(r, T)).toEqual({
      operacion: 'REGISTRO',
      titulo: 'Datos registrados',
      cambios: [
        { campo: 'Fecha de la acción', antes: '', despues: '07/12/2026' },
        { campo: 'Documento emitido', antes: '', despues: 'OFICIO 002-2026-DSN/JNJ' },
        { campo: 'Acción realizada', antes: '', despues: 'Se notificó a los postulantes.' },
        { campo: 'Estado', antes: '', despues: 'En proceso' },
        { campo: 'PDF del documento emitido', antes: '', despues: 'oficio.pdf' },
      ],
    });
  });

  it('modificación: muestra antes y después con las etiquetas del catálogo', () => {
    const r = registro({
      action: 'UPDATE',
      changes: cambiosAuditoria(
        { status: 'IN_PROGRESS', updatedAt: 'x' },
        { status: 'IMPLEMENTED', updatedAt: 'y' }
      ),
    });

    expect(detalleAuditoria(r, T).cambios).toEqual([
      { campo: 'Estado', antes: 'En proceso', despues: 'Implementado' },
    ]);
  });

  it('usa el catálogo del Pleno, la materia, la ruta, los sí/no y los conteos', () => {
    const pleno = registro({
      action: 'UPDATE',
      table: 'trx_acuerdo_pleno',
      changes: cambiosAuditoria({ outcome: null }, { outcome: 'APPROVED' }),
    });
    const punto = registro({
      action: 'DELETE',
      table: 'trx_punto',
      changes: cambiosAuditoria(
        { topic_id: 't1', route_code: 'PLENARY_VOTE', active: true, point_ids: ['a', 'b'] },
        null
      ),
    });

    expect(detalleAuditoria(pleno, T).cambios[0]?.despues).toBe('Aprobado (Pleno)');
    expect(detalleAuditoria(punto, T)).toMatchObject({
      titulo: 'Datos eliminados',
      cambios: [
        { campo: 'Materia', antes: 'Bases y Cronogramas' },
        { campo: 'Ruta / destino', antes: 'Al Pleno (votación)' },
        { campo: 'Activo', antes: 'Sí' },
        { campo: 'Puntos', antes: '2 puntos' },
      ],
    });
  });
});
