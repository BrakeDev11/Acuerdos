import { mapearKpis } from './seguimiento-kpis.mapper';

describe('mapearKpis', () => {
  it('indexa la respuesta del backend por etapa', () => {
    const kpis = mapearKpis({
      closed: 2,
      inExecution: 1,
      implemented: 2,
      pendingCpsn: 3,
      pendingPlenary: 3,
      period: null,
      totalDocuments: 6,
      totalPoints: 11,
    });

    expect(kpis).toEqual({
      totalDocuments: 6,
      totalPoints: 11,
      byStage: {
        PENDING_CPSN: 3,
        PENDING_PLENARY: 3,
        PENDING_EXECUTION: 1,
        IMPLEMENTED: 2,
        CLOSED_ACKNOWLEDGED: 2,
      },
    });
  });
});
