import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@/app/core/auth/auth.service';

/**
 * Pantalla para usuarios autenticados en Keycloak que no pueden usar el módulo: sin rol
 * ACUERDOS_* (`motivo=rol`) o porque la API no respondió (`motivo=servicio`).
 */
@Component({
  selector: 'jnj-sin-acceso',
  imports: [MatButton, MatIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-auto items-center justify-center p-6' },
  template: `
    <section class="jnj-panel flex max-w-lg flex-col items-center gap-4 p-8 text-center">
      <mat-icon
        class="jnj-icono-alerta size-12"
        [svgIcon]="esErrorDeServicio() ? 'server-off' : 'shield-x'"
      />
      <h1 class="jnj-titulo-pagina">
        {{ esErrorDeServicio() ? 'Servicio no disponible' : 'Sin acceso al módulo' }}
      </h1>
      <p class="jnj-texto-secundario">
        @if (esErrorDeServicio()) {
          No se pudo consultar el servicio de Seguimiento de Acuerdos. Intente nuevamente en unos
          minutos; si el problema continúa, comuníquese con la mesa de ayuda de OTIGD.
        } @else {
          Su usuario inició sesión correctamente, pero no tiene un rol asignado para el módulo de
          Seguimiento de Acuerdos de la CPSN. Solicite el acceso a la Dirección de Selección y
          Nombramiento.
        }
      </p>
      <div class="flex flex-wrap justify-center gap-2">
        @if (esErrorDeServicio()) {
          <a
            matButton="filled"
            routerLink="/"
          >
            Reintentar
          </a>
        }
        <button
          matButton="outlined"
          type="button"
          (click)="cerrarSesion()"
        >
          <mat-icon svgIcon="log-out" />
          Cerrar sesión
        </button>
      </div>
    </section>
  `,
})
export default class SinAccesoComponent {
  private readonly auth = inject(AuthService);

  /** Parámetro de consulta `motivo` (enlazado por el router). */
  readonly motivo = input<string>();

  protected readonly esErrorDeServicio = computed(() => this.motivo() === 'servicio');

  /** Cierra la sesión para poder ingresar con otro usuario. */
  protected cerrarSesion(): void {
    void this.auth.cerrarSesion();
  }
}
