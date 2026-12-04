import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatSidenav, MatSidenavContainer, MatSidenavContent } from '@angular/material/sidenav';
import { RouterOutlet } from '@angular/router';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { Media } from '@/app/core/media';
import { NavigationComponent } from './navigation/navigation.component';
import { UserMenuComponent } from './user-menu/user-menu.component';

/**
 * Estructura de la Intranet JNJ (guía de estilos §5): cabecera fija de 75 px, menú lateral de
 * 235 px (en pantallas menores a 992 px se abre sobre el contenido) y pie de 36 px.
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
      <button
        matIconButton
        type="button"
        aria-label="Mostrar u ocultar el menú"
        (click)="menu.toggle()"
      >
        <mat-icon svgIcon="panel-left" />
      </button>

      <div class="flex min-w-0 items-center gap-3">
        <span
          class="jnj-marca-icono"
          aria-hidden="true"
        >
          <mat-icon
            class="size-5"
            svgIcon="scale"
          />
        </span>
        <div class="flex min-w-0 flex-col leading-5">
          <span class="jnj-marca-sistema truncate">Seguimiento de Acuerdos CPSN</span>
          <span class="jnj-marca-entidad truncate">Junta Nacional de Justicia · DSN</span>
        </div>
      </div>

      <div class="flex-auto"></div>

      <jnj-user-menu />
    </header>

    <mat-sidenav-container class="jnj-contenedor flex-auto">
      <mat-sidenav
        class="jnj-menu"
        [mode]="esMovil() ? 'over' : 'side'"
        [opened]="!esMovil()"
        #menu="matSidenav"
      >
        <jnj-navigation (navigated)="esMovil() && menu.close()" />
      </mat-sidenav>

      <mat-sidenav-content class="flex flex-col">
        <main class="jnj-contenido flex-auto">
          <router-outlet />
        </main>
        <footer class="jnj-pie">
          Junta Nacional de Justicia · Dirección de Selección y Nombramiento
        </footer>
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

  /** Punto de quiebre del menú de la guía de estilos: 992 px. */
  protected readonly esMovil = computed(() => this.media.match('(max-width: 991.98px)')());
}
