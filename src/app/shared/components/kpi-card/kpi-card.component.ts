import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { Semaforo } from '@/app/core/models/catalogos.model';

/** Tono del borde superior: azul institucional o un color del semáforo. */
export type TonoKpi = 'AZUL' | Semaforo;

const FORMATO_ENTERO = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });

/**
 * Baldosa KPI de la guía de estilos (§6): borde superior de 3 px, cifra grande y etiqueta en
 * mayúsculas. Es un botón: al hacer clic aplica su filtro en la matriz.
 */
@Component({
  selector: 'jnj-kpi-card',
  imports: [MatIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="jnj-kpi"
      [class.jnj-kpi-activo]="activo()"
      [attr.data-tono]="tono()"
      [attr.aria-pressed]="activo()"
      (click)="seleccionado.emit()"
    >
      <span class="flex items-start justify-between gap-2">
        <span class="jnj-kpi-etiqueta">{{ etiqueta() }}</span>
        @if (icono(); as nombreIcono) {
          <mat-icon
            class="jnj-kpi-icono size-5"
            [svgIcon]="nombreIcono"
          />
        }
      </span>
      @if (valorTexto(); as texto) {
        <span class="jnj-kpi-valor">{{ texto }}</span>
      } @else {
        <span
          class="jnj-kpi-cargando"
          role="status"
          aria-label="Cargando"
        ></span>
      }
    </button>
  `,
})
export class KpiCardComponent {
  /** Texto de la tarjeta, p. ej. "Pendientes de Pleno". */
  readonly etiqueta = input.required<string>();
  /** Cifra a mostrar; `null` mientras carga y `undefined` si no se pudo obtener. */
  readonly valor = input.required<number | null | undefined>();
  /** Color del borde superior. */
  readonly tono = input<TonoKpi>('AZUL');
  /** Icono Lucide opcional. */
  readonly icono = input<string>();
  /** Marca la tarjeta cuyo filtro está aplicado. */
  readonly activo = input(false);

  /** Clic en la tarjeta. */
  readonly seleccionado = output();

  protected readonly valorTexto = computed(() => {
    const valor = this.valor();
    if (valor === undefined) {
      return '—';
    }
    return valor === null ? null : FORMATO_ENTERO.format(valor);
  });
}
