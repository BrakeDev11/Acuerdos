import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

/** Subpestaña de Mantenimiento. */
type SubPestana = { ruta: string; etiqueta: string; icono: string };

/** Pantallas de mantenimiento del sistema, en su orden. */
const SUBPESTANAS: readonly SubPestana[] = [
  { ruta: 'administracion', etiqueta: 'Administración', icono: 'shield-check' },
  { ruta: 'accesos', etiqueta: 'Gestión de Accesos', icono: 'user-cog' },
];

/**
 * Pestaña "Mantenimiento" (solo rol ADMIN): agrupa las pantallas que configuran el sistema y no
 * forman parte del flujo de los acuerdos (Administración y Gestión de accesos). Cada subpestaña
 * es una ruta hija.
 */
@Component({
  selector: 'jnj-mantenimiento',
  imports: [MatIcon, RouterLink, RouterLinkActive, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col gap-4' },
  template: `
    <nav
      class="jnj-subpestanas"
      aria-label="Pantallas de mantenimiento"
    >
      @for (sub of subpestanas; track sub.ruta) {
        <a
          class="jnj-subpestana"
          routerLinkActive="jnj-subpestana-activa"
          ariaCurrentWhenActive="page"
          [routerLink]="sub.ruta"
        >
          <mat-icon
            class="size-4"
            [svgIcon]="sub.icono"
          />
          {{ sub.etiqueta }}
        </a>
      }
    </nav>

    <router-outlet />
  `,
})
export default class MantenimientoComponent {
  protected readonly subpestanas = SUBPESTANAS;
}
