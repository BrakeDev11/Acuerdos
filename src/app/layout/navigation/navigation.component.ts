import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { MatIcon } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '@/app/core/auth/auth.service';
import { PanelAcuerdosStore } from '@/app/modules/acuerdos-cpsn/data-access/panel-acuerdos.store';
import { ContadorMenu, NAVIGATION } from './navigation.data';

/**
 * Menú lateral del prototipo: sección "Acuerdos CPSN" con sus opciones (solo "Documentos DSN"
 * lleva contador: puntos pendientes de votación), sección "Mantenimiento" (solo ADMIN), y al pie
 * "Cambiar contraseña" y "Cerrar sesión" (los resuelve Keycloak).
 */
@Component({
  selector: 'jnj-navigation',
  imports: [MatIcon, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full w-full flex-col justify-between pt-4' },
  template: `
    <nav
      class="overflow-y-auto px-3"
      aria-label="Menú del módulo"
    >
      @for (grupo of grupos(); track grupo.id; let primero = $first) {
        <div
          class="jnj-menu-grupo"
          [class.jnj-menu-grupo-separado]="!primero"
          [id]="'menu-' + grupo.id"
        >
          <span class="flex items-center gap-2.5">
            <mat-icon
              class="jnj-menu-icono size-4"
              [svgIcon]="grupo.icon"
            />
            {{ grupo.label }}
          </span>
        </div>
        <ul
          class="flex flex-col gap-0.5"
          [attr.aria-labelledby]="'menu-' + grupo.id"
        >
          @for (item of grupo.items; track item.id) {
            <li>
              <a
                class="jnj-menu-item"
                routerLinkActive="jnj-menu-item-activo"
                ariaCurrentWhenActive="page"
                [routerLink]="item.route"
                (click)="navigated.emit()"
              >
                <span>{{ item.label }}</span>
                @if (item.contador) {
                  @let cifra = contadores()[item.contador];
                  @if (cifra !== null) {
                    <span
                      class="jnj-menu-contador"
                      data-tono="AMBAR"
                    >
                      {{ cifra }}
                    </span>
                  }
                }
              </a>
            </li>
          }
        </ul>
      }
    </nav>

    <div class="jnj-menu-pie">
      <a
        class="jnj-menu-pie-item"
        target="_blank"
        rel="noopener noreferrer"
        [href]="auth.urlCambiarContrasena"
      >
        <mat-icon
          class="size-4"
          svgIcon="settings"
        />
        Cambiar Contraseña
      </a>
      <button
        type="button"
        class="jnj-menu-pie-item"
        data-peligro
        (click)="cerrarSesion()"
      >
        <mat-icon
          class="size-4"
          svgIcon="circle-x"
        />
        Cerrar Sesión
      </button>
    </div>
  `,
})
export class NavigationComponent {
  protected readonly auth = inject(AuthService);
  private readonly panel = inject(PanelAcuerdosStore);

  /** Secciones visibles; Mantenimiento solo para el rol ADMIN. */
  protected readonly grupos = computed(() =>
    NAVIGATION.filter((grupo) => !grupo.permiso || this.auth.tienePermiso(grupo.permiso))
  );

  /** Cifras del menú; `null` mientras cargan o si la consulta falló (no se muestra la cápsula). */
  protected readonly contadores = computed<Record<ContadorMenu, number | null>>(() => {
    const kpis = this.panel.kpis.hasValue() ? this.panel.kpis.value() : null;
    return {
      pendientesDocumentos: kpis ? kpis.byStage.PENDING_CPSN + kpis.byStage.PENDING_PLENARY : null,
    };
  });

  /** Se emite al elegir una opción (en móvil cierra el menú). */
  readonly navigated = output();

  /** Cierra la sesión de Keycloak. */
  protected cerrarSesion(): void {
    void this.auth.cerrarSesion();
  }
}
