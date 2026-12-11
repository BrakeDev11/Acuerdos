import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatSidenav, MatSidenavContainer, MatSidenavContent } from '@angular/material/sidenav';
import { RouterOutlet } from '@angular/router';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { Media } from '@/app/core/media';
import { NavigationComponent } from './navigation/navigation.component';
import { UserMenuComponent } from './user-menu/user-menu.component';

/**
 * Marco de la Intranet JNJ según el prototipo aprobado: cabecera blanca de 56 px con el nombre
 * del módulo, el logo y el usuario, y menú lateral de 256 px (en pantallas menores a 1024 px se
 * abre sobre el contenido).
 */
@Component({
  selector: 'jnj-app-layout',
  imports: [
    MatIcon,
    MatIconButton,
    MatSidenav,
    MatSidenavContainer,
    MatSidenavContent,
    NavigationComponent,
    RouterOutlet,
    UserMenuComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-dvh flex-col' },
  template: `
    <header class="jnj-cabecera">
      <div class="flex min-w-0 items-center gap-3 sm:gap-5">
        <button
          matIconButton
          type="button"
          aria-label="Mostrar u ocultar menú"
          (click)="menu.toggle()"
        >
          <mat-icon svgIcon="menu" />
        </button>

        <span class="jnj-cabecera-modulo hidden sm:inline">ACUERDOS</span>
        <span
          class="jnj-cabecera-separador hidden sm:inline-block"
          aria-hidden="true"
        ></span>

        <!-- Logo oficial: texto oscuro en el tema claro y texto blanco en el oscuro -->
        <div
          class="flex items-center select-none"
          title="Junta Nacional de Justicia - República del Perú"
        >
          <img
            class="jnj-logo dark:hidden"
            src="images/logo-jnj.webp"
            alt="Junta Nacional de Justicia"
            width="862"
            height="263"
          />
          <img
            class="jnj-logo hidden dark:block"
            src="images/logo-jnj-blanco.png"
            alt="Junta Nacional de Justicia"
            width="577"
            height="176"
          />
        </div>
      </div>

      <jnj-user-menu />
    </header>

    <mat-sidenav-container class="flex-auto">
      <mat-sidenav
        class="jnj-menu"
        [mode]="esMovil() ? 'over' : 'side'"
        [opened]="!esMovil()"
        #menu="matSidenav"
      >
        <jnj-navigation (navigated)="esMovil() && menu.close()" />
      </mat-sidenav>

      <mat-sidenav-content>
        <main class="jnj-contenido">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
})
export class AppLayoutComponent {
  private readonly media = inject(Media);

  constructor() {
    // Los catálogos se piden una vez al entrar; si fallan, el interceptor avisa y los
    // componentes muestran los códigos hasta el siguiente intento.
    void inject(CatalogosService)
      .cargar()
      .catch(() => undefined);
  }

  /** Punto de quiebre del menú del prototipo: 1024 px. */
  protected readonly esMovil = computed(() => this.media.match('(max-width: 1023.98px)')());
}
