import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { Semaforo } from '@/app/core/models/catalogos.model';
import { SemaforoDotComponent } from '../semaforo-dot/semaforo-dot.component';

const CLASES_POR_SEMAFORO: Readonly<Record<Semaforo, string>> = {
  VERDE:
    'bg-emerald-50 text-emerald-800 ring-emerald-600/20 dark:bg-emerald-950 dark:text-emerald-300',
  AMBAR: 'bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-950 dark:text-amber-300',
  ROJO: 'bg-rose-50 text-rose-800 ring-rose-600/20 dark:bg-rose-950 dark:text-rose-300',
  GRIS: 'bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300',
};

/**
 * Cápsula con el estado detallado de un punto. Color y texto salen de `GET /catalogos`
 * (`estadosDetalle`), de modo que el frontend solo pinta (observación O8).
 *
 * Uso: `&lt;jnj-estado-badge [estadoDetalle]="fila.estadoDetalle" />`.
 */
@Component({
  selector: 'jnj-estado-badge',
  imports: [SemaforoDotComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
    '[class]': 'clases()',
  },
  template: `
    <jnj-semaforo-dot [semaforo]="semaforo()" />
    <span class="truncate">{{ etiqueta() }}</span>
  `,
})
export class EstadoBadgeComponent {
  private readonly catalogos = inject(CatalogosService);

  /** Código `estadoDetalle` de la fila (p. ej. `PENDIENTE_REMITIR_SG`). */
  readonly estadoDetalle = input.required<string | null>();

  protected readonly semaforo = computed(() => this.catalogos.semaforo(this.estadoDetalle()));
  protected readonly etiqueta = computed(() =>
    this.catalogos.etiqueta('estadosDetalle', this.estadoDetalle())
  );
  protected readonly clases = computed(() => CLASES_POR_SEMAFORO[this.semaforo()]);
}
