import { computed, inject, Injectable, signal } from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { Stage, TrackingFilters } from '@/app/core/models/seguimiento.model';
import { SeguimientoService } from './seguimiento.service';

/** Años que se ofrecen en los filtros de período (el actual y los cuatro anteriores). */
export function periodosDisponibles(anioActual: number = new Date().getFullYear()): number[] {
  return Array.from({ length: 5 }, (_, i) => anioActual - i);
}

/**
 * Estado compartido del módulo (prototipo aprobado): los filtros de la matriz, los KPI de la
 * banda superior, que también dan el contador de pendientes del menú lateral.
 *
 * Los KPI filtran la matriz y "Exportar matriz" usa los mismos filtros, por eso viven aquí y no
 * en cada pantalla. Las pantallas que registran o eliminan datos llaman a `refrescar()` para
 * que los KPI se actualicen.
 */
@Injectable({ providedIn: 'root' })
export class PanelAcuerdosStore {
  private readonly seguimiento = inject(SeguimientoService);

  /** Filtro de período; por defecto el año en curso, como el prototipo. */
  readonly periodo = signal<number | null>(new Date().getFullYear());
  readonly estado = signal<Stage | null>(null);
  readonly ruta = signal<string | null>(null);
  /** Texto tal como se escribe; la búsqueda usa la versión con *debounce* de 300 ms. */
  readonly texto = signal('');
  private readonly q = toSignal(
    toObservable(this.texto).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' }
  );

  readonly filtros = computed<TrackingFilters>(() => ({
    period: this.periodo(),
    stage: this.estado(),
    route: this.ruta(),
    q: this.q(),
  }));

  readonly hayFiltros = computed(
    () =>
      this.periodo() !== null || this.estado() !== null || this.ruta() !== null || !!this.texto()
  );

  /** Cambia cada vez que una pantalla modifica datos; las consultas lo usan para recargarse. */
  private readonly versionInterna = signal(0);
  readonly version = this.versionInterna.asReadonly();

  readonly kpis = rxResource({
    params: () => ({ periodo: this.periodo(), version: this.versionInterna() }),
    stream: ({ params }) => this.seguimiento.kpis(params.periodo),
  });

  /** Vuelve a consultar los KPI y la matriz tras un registro o una eliminación. */
  refrescar(): void {
    this.versionInterna.update((v) => v + 1);
  }

  /** Quita todos los filtros de la matriz (período incluido: "Todos"). */
  limpiarFiltros(): void {
    this.periodo.set(null);
    this.estado.set(null);
    this.ruta.set(null);
    this.texto.set('');
  }
}
