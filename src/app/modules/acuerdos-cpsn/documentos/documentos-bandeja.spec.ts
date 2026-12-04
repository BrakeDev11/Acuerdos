import { DocumentoBandeja } from '@/app/core/models/documento.model';
import { TrazaResumen } from '@/app/core/models/traza.model';
import { avanceCpsn, avancePleno, tieneAcuerdos } from './documentos-bandeja';

function documento(cambios: Partial<DocumentoBandeja>): DocumentoBandeja {
  return {
    documentoId: 1,
    tipoDocumento: 'INFORME',
    documentoNumero: 'INFORME N° 010-2026-DSN/JNJ',
    documentoFecha: '2026-02-10',
    periodo: 2026,
    convocatoria: null,
    asunto: 'Asunto',
    archivoId: null,
    cerrado: false,
    conPuntosPendientes: true,
    totalPuntos: 3,
    puntosVotadosCpsn: 2,
    puntosRequierenPleno: 2,
    puntosVistosPleno: 2,
    puntos: [],
    ...cambios,
  };
}

describe('bandeja de documentos', () => {
  it('calcula el avance CPSN y del Pleno (caso INFORME 010: CPSN 2/3, Pleno 2/2)', () => {
    const doc = documento({});

    expect(avanceCpsn(doc)).toEqual({ hechos: 2, total: 3, completo: false });
    expect(avancePleno(doc)).toEqual({ hechos: 2, total: 2, completo: true });
  });

  it('no muestra avance del Pleno si ningún punto lo requiere', () => {
    expect(avancePleno(documento({ puntosRequierenPleno: 0, puntosVistosPleno: 0 }))).toBeNull();
  });

  it('detecta acuerdos CPSN, incluidos los observados o diferidos', () => {
    const sinAcuerdo = { cpsnAcuerdoId: null } as TrazaResumen;
    const observado = { cpsnAcuerdoId: 6 } as TrazaResumen;

    expect(tieneAcuerdos(documento({ puntos: [sinAcuerdo] }))).toBe(false);
    expect(tieneAcuerdos(documento({ puntos: [sinAcuerdo, observado] }))).toBe(true);
  });
});
