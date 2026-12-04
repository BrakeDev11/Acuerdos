import { ordenarPorSesion } from './acuerdo.model';

describe('ordenarPorSesion', () => {
  it('ordena por fecha de sesión y luego por número de orden sin modificar el original', () => {
    const acuerdos = [
      { id: 3, sesionFecha: '2026-03-04', nroOrden: 4 },
      { id: 1, sesionFecha: '2026-02-10', nroOrden: 2 },
      { id: 2, sesionFecha: '2026-03-04', nroOrden: 1 },
    ];

    expect(ordenarPorSesion(acuerdos).map((a) => a.id)).toEqual([1, 2, 3]);
    expect(acuerdos.map((a) => a.id)).toEqual([3, 1, 2]);
  });
});
