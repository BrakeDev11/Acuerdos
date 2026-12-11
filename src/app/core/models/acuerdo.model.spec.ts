import { sortBySession } from './acuerdo.model';

describe('sortBySession', () => {
  it('ordena por fecha de sesión y luego por número de orden sin modificar el original', () => {
    const agreements = [
      { id: 'c', sessionDate: '2026-03-04', order: 4 },
      { id: 'a', sessionDate: '2026-02-10', order: 2 },
      { id: 'b', sessionDate: '2026-03-04', order: 1 },
    ];

    expect(sortBySession(agreements).map((a) => a.id)).toEqual(['a', 'b', 'c']);
    expect(agreements.map((a) => a.id)).toEqual(['c', 'a', 'b']);
  });
});
