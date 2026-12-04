import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NAVIGATION } from './navigation.data';

/** Menú lateral del módulo, con el estilo de la Intranet JNJ (guía de estilos §6). */
@Component({
  selector: 'jnj-navigation',
  imports: [MatIcon, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block w-full' },
  template: `
    <nav aria-label="Menú del módulo">
      <p class="jnj-menu-seccion">Seguimiento de Acuerdos</p>
      <ul class="flex flex-col">
        @for (item of items; track item.id) {
          <li>
            <a
              class="jnj-menu-item"
              routerLinkActive="jnj-menu-item-activo"
              ariaCurrentWhenActive="page"
              [routerLink]="item.route"
              (click)="navigated.emit()"
            >
              <mat-icon
                class="jnj-menu-icono size-4"
                [svgIcon]="item.icon"
              />
              <span class="flex-auto">{{ item.label }}</span>
            </a>
          </li>
        }
      </ul>
    </nav>
  `,
})
export class NavigationComponent {
  protected readonly items = NAVIGATION;

  /** Se emite al elegir una opción (en móvil cierra el menú). */
  readonly navigated = output();
}
