import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIcon } from '@angular/material/icon';

/** Aviso temporal para las pantallas que se desarrollan en las siguientes fases. */
@Component({
  selector: 'jnj-under-construction',
  imports: [MatIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="jnj-panel flex flex-col items-center gap-3 py-12 text-center">
      <mat-icon
        class="jnj-texto-secundario size-10"
        svgIcon="construction"
      />
      <p class="text-lg font-semibold">Pantalla en desarrollo</p>
      <p class="jnj-texto-secundario max-w-xl">{{ description() }}</p>
    </section>
  `,
})
export class UnderConstructionComponent {
  /** Qué mostrará la pantalla cuando esté lista. */
  readonly description = input.required<string>();
}
