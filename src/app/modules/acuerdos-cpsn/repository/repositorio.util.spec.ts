import { ArchiveItem } from '@/app/core/models/repositorio.model';
import { ordenarArchivos, ordenarExpedientes } from './repositorio.util';

function item(cambios: Partial<ArchiveItem>): ArchiveItem {
  return {
    documentId: 'd3',
    documentNumber: 'OFICIO N° 025-2026-DSN/JNJ',
    typeOrder: 0,
    type: 'DSN_DOCUMENT',
    reference: null,
    date: null,
    fileId: 'f0',
    originalName: 'archivo.pdf',
    sizeBytes: null,
    ...cambios,
  };
}

describe('orden del repositorio', () => {
  it('ordena los archivos por etapa del flujo y luego por fecha', () => {
    const ordenados = ordenarArchivos([
      item({ type: 'SG_MEMO', fileId: 'f41', date: '2026-03-13' }),
      item({ type: 'CPSN_MINUTES', fileId: 'f43', date: '2026-03-10' }),
      item({ type: 'CPSN_MINUTES', fileId: 'f42', date: '2026-03-04' }),
      item({ type: 'DSN_DOCUMENT', fileId: 'f40', date: '2026-02-25' }),
    ]);

    expect(ordenados.map((a) => a.fileId)).toEqual(['f40', 'f42', 'f43', 'f41']);
  });

  it('respeta el orden de etapa que envía el backend', () => {
    const ordenados = ordenarArchivos([
      item({ type: 'DSN_DOCUMENT', typeOrder: 9, fileId: 'tarde' }),
      item({ type: 'EXECUTION', typeOrder: 1, fileId: 'primero' }),
    ]);

    expect(ordenados.map((a) => a.fileId)).toEqual(['primero', 'tarde']);
  });

  it('ordena cada expediente y tolera expedientes sin archivos', () => {
    const expedientes = ordenarExpedientes([
      {
        documentId: 'd1',
        documentNumber: 'INFORME N° 004-2026-DSN/JNJ',
        files: [item({ type: 'CPSN_MINUTES', fileId: 'f7' }), item({ fileId: 'f6' })],
      },
      { documentId: 'd2', documentNumber: 'INFORME N° 005-2026-DSN/JNJ', files: [] },
    ]);

    expect(expedientes[0]?.files.map((a) => a.fileId)).toEqual(['f6', 'f7']);
    expect(expedientes[1]?.files).toEqual([]);
  });
});
