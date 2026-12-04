import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Encabezado de página según la guía de estilos JNJ: migas de pan en mayúsculas (12 px,
 * separador ›), título de 18 px y una zona a la derecha para las acciones de la pantalla.
 */
@Component({
  selector: 'jnj-page-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-wrap items-end gap-4' },
  template: `
    <div class="flex min-w-0 flex-auto flex-col gap-1">
      <nav
        class="jnj-migas"
        aria-label="Ruta de navegación"
      >
        <ol class="flex flex-wrap items-center gap-1">
          <li>Acuerdos CPSN</li>
          <li aria-hidden="true">›</li>
          <li aria-current="page">{{ title() }}</li>
        </ol>
      </nav>
      <h1 class="jnj-titulo-pagina">{{ title() }}</h1>
      @if (subtitle()) {
        <p class="jnj-texto-secundario">{{ subtitle() }}</p>
      }
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <ng-content />
    </div>
  `,
})
export class PageHeaderComponent {
  /** Título de la pantalla. */
  readonly title = input.required<string>();
  /** Descripción breve bajo el título. */
  readonly subtitle = input<string>();
}
