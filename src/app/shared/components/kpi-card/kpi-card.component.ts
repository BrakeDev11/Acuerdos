import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

/** Color del icono: azul institucional (total y ejecución), celeste o un color del semáforo. */
export type TonoKpi = 'AZUL' | 'CELESTE' | 'VERDE' | 'AMBAR' | 'ROJO' | 'GRIS';

const FORMATO_ENTERO = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });

/**
 * Indicador del prototipo: etiqueta, cifra grande, texto de apoyo y el icono en una caja de
 * color. Es un botón: al hacer clic aplica su filtro en la matriz.
 */
@Component({
  selector: 'jnj-kpi-card',
  imports: [MatIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="jnj-kpi group"
      [class.jnj-kpi-activo]="activo()"
      [attr.data-tono]="tono()"
      [attr.aria-pressed]="activo()"
      (click)="seleccionado.emit()"
    >
      <span class="flex min-w-0 flex-col">
        <span class="jnj-kpi-etiqueta truncate">{{ etiqueta() }}</span>
        @if (valorTexto(); as texto) {
          <span class="jnj-kpi-valor">{{ texto }}</span>
        } @else {
          <span
            class="jnj-kpi-cargando"
            role="status"
            aria-label="Cargando"
          ></span>
        }
        @if (detalle()) {
          <span class="jnj-kpi-detalle truncate">{{ detalle() }}</span>
        }
      </span>
      @if (icono(); as nombreIcono) {
        <span
          class="jnj-kpi-icono"
          aria-hidden="true"
        >
          <mat-icon
            class="size-4"
            [svgIcon]="nombreIcono"
          />
        </span>
      }
    </button>
  `,
})
export class KpiCardComponent {
  /** Texto de la tarjeta, p. ej. "Pendientes de Pleno". */
  readonly etiqueta = input.required<string>();
  /** Cifra a mostrar; `null` mientras carga y `undefined` si no se pudo obtener. */
  readonly valor = input.required<number | null | undefined>();
  /** Texto pequeño bajo la cifra, p. ej. "Por agendar / votar". */
  readonly detalle = input<string>();
  /** Color de la caja del icono. */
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
