import { mapearKpis } from './seguimiento-kpis.mapper';

describe('mapearKpis', () => {
  it('indexa la respuesta real del backend por etapa', () => {
    const kpis = mapearKpis({
      cierres: 2,
      enEjecucion: 1,
      implementados: 2,
      pendientesCpsn: 3,
      pendientesPleno: 3,
      periodo: null,
      totalDocumentos: 6,
      totalPuntos: 11,
    });

    expect(kpis).toEqual({
      totalDocumentos: 6,
      totalPuntos: 11,
      porEstado: {
        PENDIENTE_CPSN: 3,
        PENDIENTE_PLENO: 3,
        PENDIENTE_EJECUCION: 1,
        IMPLEMENTADO: 2,
        CIERRE_CONOCIMIENTO: 2,
      },
    });
  });
});
