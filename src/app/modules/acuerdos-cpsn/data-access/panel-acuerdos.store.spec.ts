import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { PanelAcuerdosStore, periodosDisponibles } from './panel-acuerdos.store';
import { SeguimientoService } from './seguimiento.service';

describe('PanelAcuerdosStore', () => {
  let kpis: ReturnType<typeof vi.fn>;
  let store: PanelAcuerdosStore;

  beforeEach(() => {
    kpis = vi.fn(() => of({ totalPoints: 12 }));
    TestBed.configureTestingModule({
      providers: [{ provide: SeguimientoService, useValue: { kpis } }],
    });
    store = TestBed.inject(PanelAcuerdosStore);
  });

  it('ofrece el año actual y los cuatro anteriores', () => {
    expect(periodosDisponibles(2026)).toEqual([2026, 2025, 2024, 2023, 2022]);
    expect(periodosDisponibles()).toHaveLength(5);
  });

  it('carga los KPI del período en curso', async () => {
    await TestBed.tick();
    await vi.waitFor(() => expect(store.kpis.hasValue()).toBe(true));

    expect(kpis).toHaveBeenCalledWith(new Date().getFullYear());
    expect(store.kpis.value()).toEqual({ totalPoints: 12 });
  });

  it('vuelve a consultar al refrescar', async () => {
    TestBed.tick();
    const llamadas = kpis.mock.calls.length;

    store.refrescar();
    TestBed.tick();

    expect(store.version()).toBe(1);
    expect(kpis.mock.calls.length).toBe(llamadas + 1);
  });

  it('arma los filtros de la matriz y los limpia', () => {
    store.estado.set('PENDING_PLENARY');
    store.ruta.set('PLENARY_VOTE');

    expect(store.filtros()).toEqual({
      period: new Date().getFullYear(),
      stage: 'PENDING_PLENARY',
      route: 'PLENARY_VOTE',
      q: '',
    });
    expect(store.hayFiltros()).toBe(true);

    store.texto.set('oficio');
    store.limpiarFiltros();

    expect(store.hayFiltros()).toBe(false);
    expect(store.periodo()).toBeNull();
  });
});
