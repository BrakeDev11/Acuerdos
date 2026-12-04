import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatPseudoCheckbox } from '@angular/material/core';
import { MatIcon } from '@angular/material/icon';
import { MatDivider } from '@angular/material/list';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { AuthService } from '@/app/core/auth/auth.service';
import { Scheme, Theming } from '@/app/core/theming';

/**
 * Usuario de la cabecera: nombre y área vienen de `GET /me`. "Cambiar contraseña" y
 * "Cerrar sesión" los resuelve Keycloak.
 */
@Component({
  selector: 'jnj-user-menu',
  imports: [MatDivider, MatIcon, MatMenu, MatMenuItem, MatMenuTrigger, MatPseudoCheckbox],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="jnj-usuario"
      [matMenuTriggerFor]="menuUsuario"
      aria-label="Opciones del usuario"
    >
      <span
        class="jnj-avatar"
        aria-hidden="true"
        >{{ auth.iniciales() }}</span
      >
      <span class="hidden min-w-0 flex-col text-left md:flex">
        <span class="jnj-usuario-nombre truncate">{{ auth.usuario()?.nombre }}</span>
        @if (auth.usuario()?.area; as area) {
          <span class="jnj-usuario-area truncate">{{ area }}</span>
        }
      </span>
      <mat-icon
        class="size-4"
        svgIcon="chevron-down"
      />
    </button>

    <mat-menu
      class="min-w-64"
      xPosition="before"
      #menuUsuario="matMenu"
    >
      <div class="px-4 py-2 md:hidden">
        <div class="font-semibold">{{ auth.usuario()?.nombre }}</div>
        @if (auth.usuario()?.area; as area) {
          <div class="jnj-texto-secundario text-xs">{{ area }}</div>
        }
      </div>
      <mat-divider class="md:hidden" />
      <a
        mat-menu-item
        target="_blank"
        rel="noopener noreferrer"
        [href]="auth.urlCambiarContrasena"
      >
        <mat-icon svgIcon="key-round" />
        Cambiar contraseña
      </a>
      <button
        mat-menu-item
        type="button"
        [matMenuTriggerFor]="menuApariencia"
      >
        <mat-icon svgIcon="sun-moon" />
        Apariencia
      </button>
      <mat-divider />
      <button
        mat-menu-item
        type="button"
        (click)="cerrarSesion()"
      >
        <mat-icon svgIcon="log-out" />
        Cerrar sesión
      </button>
    </mat-menu>

    <mat-menu #menuApariencia="matMenu">
      @for (opcion of esquemas; track opcion.value) {
        <button
          mat-menu-item
          type="button"
          (click)="cambiarEsquema(opcion.value)"
        >
          <mat-pseudo-checkbox
            appearance="minimal"
            class="mr-2"
            [state]="esquema() === opcion.value ? 'checked' : 'unchecked'"
          />
          <span>{{ opcion.label }}</span>
        </button>
      }
    </mat-menu>
  `,
})
export class UserMenuComponent {
  protected readonly auth = inject(AuthService);
  private readonly theming = inject(Theming);

  protected readonly esquema = computed(() => this.theming.scheme());
  protected readonly esquemas: readonly { label: string; value: Scheme }[] = [
    { label: 'Claro', value: 'light' },
    { label: 'Oscuro', value: 'dark' },
    { label: 'Según el sistema', value: 'system' },
  ];

  protected cambiarEsquema(esquema: Scheme): void {
    this.theming.scheme.set(esquema);
  }

  protected cerrarSesion(): void {
    void this.auth.cerrarSesion();
  }
}
