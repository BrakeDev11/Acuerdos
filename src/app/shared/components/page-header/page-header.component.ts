import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Encabezado de una pestaña del prototipo: caja celeste con el título en mayúsculas, una
 * descripción breve y, a la derecha, las acciones o filtros de la pantalla (contenido proyectado).
 */
@Component({
  selector: 'jnj-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-encabezado-seccion' },
  template: `
    <div class="min-w-0">
      <h2 class="jnj-encabezado-titulo">{{ title() }}</h2>
      @if (subtitle()) {
        <p class="jnj-encabezado-texto">{{ subtitle() }}</p>
      }
    </div>
    <div class="flex shrink-0 flex-wrap items-center gap-2">
      <ng-content />
    </div>
  `,
})
export class PageHeaderComponent {
  /** Título de la pantalla (se muestra en mayúsculas). */
  readonly title = input.required<string>();
  /** Descripción breve bajo el título. */
  readonly subtitle = input<string>();
}
