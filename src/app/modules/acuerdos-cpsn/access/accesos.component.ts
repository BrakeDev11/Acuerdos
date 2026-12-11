import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import {
  MatFormField,
  MatHint,
  MatLabel,
  MatPrefix,
  MatSuffix,
} from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { debounceTime, tap } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { esApiError } from '@/app/core/http/api-error.util';
import { AccessUser } from '@/app/core/models/acceso.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { AccesosService } from '../data-access/accesos.service';
import {
  AccesosFormDialogComponent,
  AccesosFormDialogData,
  AccesosFormDialogResult,
} from './accesos-form-dialog.component';
import {
  confirmacionQuitar,
  esPropio,
  MINIMO_BUSQUEDA,
  motivoSinQuitar,
  nombreCompleto,
  RolModulo,
  ROLES_MODULO,
  terminoBusqueda,
} from './accesos.util';

const TAMANO_INICIAL = 20;
const ESPERA_BUSQUEDA_MS = 400;

/**
 * Gestión de accesos (CUS-SSA-ACU-015, solo rol ADMIN): usuarios con acceso al módulo y sus
 * roles. El buscador consulta todo Keycloak para dar acceso a alguien nuevo.
 */
@Component({
  selector: 'jnj-accesos',
  imports: [
    MatButton,
    MatFormField,
    MatHint,
    MatIcon,
    MatIconButton,
    MatInput,
    MatLabel,
    MatPaginator,
    MatPrefix,
    MatProgressBar,
    MatSuffix,
    MatTooltip,
    PageHeaderComponent,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Gestión de Accesos"
      subtitle="Usuarios con acceso al sistema y sus roles. Para dar acceso a alguien nuevo, búscalo por usuario, nombre, apellido o correo: las cuentas las crea OTIGD en Keycloak."
    />

    <div class="jnj-filtros grid-cols-1">
      <mat-form-field>
        <mat-label>Buscar usuario</mat-label>
        <mat-icon
          matIconPrefix
          svgIcon="search"
        />
        <input
          matInput
          autocomplete="off"
          maxlength="100"
          [formControl]="busqueda"
        />
        @if (busqueda.value) {
          <button
            matIconButton
            matIconSuffix
            type="button"
            aria-label="Limpiar búsqueda"
            (click)="busqueda.setValue('')"
          >
            <mat-icon svgIcon="x" />
          </button>
        }
        <mat-hint>{{
          q()
            ? 'Resultados de todos los usuarios de Keycloak.'
            : 'Usuarios con acceso. Escribe al menos ' + minimo + ' caracteres para buscar.'
        }}</mat-hint>
      </mat-form-field>
    </div>

    @if (usuarios.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando usuarios"
      />
    }

    @if (usuarios.error()) {
      <div
        class="jnj-vacio"
        role="alert"
      >
        <span>No se pudo consultar los usuarios.</span>
        <button
          matButton="outlined"
          type="button"
          (click)="usuarios.reload()"
        >
          Reintentar
        </button>
      </div>
    } @else if (usuarios.hasValue()) {
      @let resultado = usuarios.value();
      <div class="jnj-tarjeta overflow-x-auto">
        <table class="jnj-tabla-sesion jnj-tabla-admin jnj-tabla-accesos">
          <thead>
            <tr>
              <th scope="col">Usuario</th>
              <th scope="col">Nombres</th>
              <th scope="col">Correo</th>
              <th scope="col">Estado</th>
              <th scope="col">Roles</th>
              <th scope="col">Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (u of resultado.content; track u.id) {
              @let sinQuitar = motivoSinQuitar(u, propio(u));
              @let editar = u.roles.length ? 'Editar accesos' : 'Dar acceso';
              <tr [class.jnj-fila-inactiva]="!u.enabled">
                <td class="font-medium">
                  {{ u.username }}
                  @if (propio(u)) {
                    <span class="text-xs text-slate-500">(tú)</span>
                  }
                </td>
                <td>{{ nombreCompleto(u) }}</td>
                <td>{{ u.email || '—' }}</td>
                <td>
                  <span
                    class="jnj-chip text-[11px]!"
                    [attr.data-tono]="u.enabled ? 'VERDE' : 'GRIS'"
                    >{{ u.enabled ? 'Activo' : 'Deshabilitado' }}</span
                  >
                </td>
                <td>
                  <div class="flex flex-wrap gap-1">
                    @for (rol of rolesDe(u); track rol.codigo) {
                      <span
                        class="jnj-chip text-[11px]!"
                        [attr.data-tono]="rol.tono"
                        >{{ rol.etiqueta }}</span
                      >
                    } @empty {
                      <span class="text-xs text-slate-400">Sin acceso</span>
                    }
                  </div>
                </td>
                <td class="whitespace-nowrap">
                  <button
                    matIconButton
                    type="button"
                    disabledInteractive
                    [disabled]="procesando() === u.id || (!u.enabled && !u.roles.length)"
                    [matTooltip]="
                      !u.enabled && !u.roles.length
                        ? 'El usuario está deshabilitado: no se le pueden agregar roles.'
                        : editar
                    "
                    [attr.aria-label]="editar + ' de ' + u.username"
                    (click)="editarAccesos(u)"
                  >
                    <mat-icon [svgIcon]="u.roles.length ? 'pencil' : 'user-plus'" />
                  </button>
                  @if (u.roles.length) {
                    <button
                      matIconButton
                      type="button"
                      disabledInteractive
                      [disabled]="procesando() === u.id || sinQuitar !== null"
                      [matTooltip]="sinQuitar ?? 'Quitar acceso'"
                      [attr.aria-label]="'Quitar acceso a ' + u.username"
                      (click)="quitarAcceso(u)"
                    >
                      <mat-icon svgIcon="user-x" />
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td
                  colspan="6"
                  class="py-8! text-center text-slate-500"
                >
                  {{
                    q()
                      ? 'No se encontraron usuarios en Keycloak con ese texto.'
                      : 'Ningún usuario tiene acceso al sistema.'
                  }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <mat-paginator
        aria-label="Páginas de usuarios"
        [length]="resultado.totalElements"
        [pageIndex]="resultado.page"
        [pageSize]="resultado.size"
        [pageSizeOptions]="[10, 20, 50]"
        (page)="cambiarPagina($event)"
      />
    }
  `,
})
export default class AccesosComponent {
  private readonly accesos = inject(AccesosService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly minimo = MINIMO_BUSQUEDA;
  protected readonly nombreCompleto = nombreCompleto;
  protected readonly motivoSinQuitar = motivoSinQuitar;

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  private readonly texto = toSignal(
    this.busqueda.valueChanges.pipe(debounceTime(ESPERA_BUSQUEDA_MS)),
    { initialValue: '' }
  );

  /** Texto buscado, o `null` para ver solo a quienes tienen acceso. */
  protected readonly q = computed(() => terminoBusqueda(this.texto()));

  private readonly tamano = signal(TAMANO_INICIAL);

  /** Página actual; vuelve a la primera al cambiar la búsqueda o el tamaño. */
  private readonly pagina = linkedSignal({
    source: () => ({ q: this.q(), tamano: this.tamano() }),
    computation: () => 0,
  });

  /** Usuario al que se le está quitando el acceso (evita dobles clics). */
  protected readonly procesando = signal<string | null>(null);

  protected readonly usuarios = rxResource({
    params: () => ({ q: this.q(), page: this.pagina(), size: this.tamano() }),
    stream: ({ params }) =>
      this.accesos.listar(params.q, params.page, params.size).pipe(
        tap({
          error: (error: unknown) => {
            // Perdió el rol ADMIN mientras usaba el sistema: no tiene nada que hacer aquí.
            if (esApiError(error) && error.status === 403) {
              void this.router.navigate(['/seguimiento']);
            }
          },
        })
      ),
  });

  /**
   * Indica si la fila es de quien inició sesión.
   * @param usuario Usuario de la fila.
   * @returns `true` si es el propio usuario.
   */
  protected propio(usuario: AccessUser): boolean {
    return esPropio(usuario, this.auth.usuario()?.username);
  }

  /**
   * Roles del usuario con su etiqueta y color.
   * @param usuario Usuario de la fila.
   * @returns Roles en el orden de `ROLES_MODULO`.
   */
  protected rolesDe(usuario: AccessUser): RolModulo[] {
    return ROLES_MODULO.filter((rol) => usuario.roles.includes(rol.codigo));
  }

  /**
   * Cambia de página. Si cambió el tamaño solo se guarda el tamaño: la página vuelve sola a la
   * primera.
   * @param evento Evento del paginador.
   */
  protected cambiarPagina(evento: PageEvent): void {
    if (evento.pageSize !== this.tamano()) {
      this.tamano.set(evento.pageSize);
      return;
    }
    this.pagina.set(evento.pageIndex);
  }

  /**
   * Abre el diálogo de roles y refresca la fila al guardar.
   * @param usuario Usuario a editar.
   */
  protected editarAccesos(usuario: AccessUser): void {
    this.dialog
      .open<AccesosFormDialogComponent, AccesosFormDialogData, AccesosFormDialogResult>(
        AccesosFormDialogComponent,
        {
          data: { usuario, propio: this.propio(usuario) },
          width: '520px',
          maxWidth: '95vw',
          maxHeight: '92dvh',
          autoFocus: 'first-tabbable',
        }
      )
      .afterClosed()
      .subscribe((resultado) => {
        if (resultado === 'recargar') {
          this.usuarios.reload();
        } else if (resultado) {
          this.refrescarFila(resultado);
        }
      });
  }

  /**
   * Quita todos los roles del usuario tras confirmar.
   * @param usuario Usuario que pierde el acceso.
   */
  protected async quitarAcceso(usuario: AccessUser): Promise<void> {
    if (!(await this.confirm.confirmar(confirmacionQuitar(usuario)))) {
      return;
    }
    this.procesando.set(usuario.id);
    this.accesos.asignarRoles(usuario.id, []).subscribe({
      next: (actualizado) => {
        this.procesando.set(null);
        this.notifications.success(`Se quitó el acceso a ${nombreCompleto(usuario)}.`);
        this.refrescarFila(actualizado);
      },
      error: (error: unknown) => {
        // El interceptor ya avisó el error.
        this.procesando.set(null);
        if (esApiError(error) && error.status === 404) {
          this.usuarios.reload();
        }
      },
    });
  }

  /** Actualiza la fila con la respuesta; sin búsqueda, quien perdió el acceso sale de la lista. */
  private refrescarFila(usuario: AccessUser): void {
    if (!this.usuarios.hasValue()) {
      return;
    }
    const actual = this.usuarios.value();
    if (usuario.roles.length === 0 && this.q() === null) {
      if (actual.content.length === 1 && this.pagina() > 0) {
        this.pagina.update((n) => n - 1);
      } else {
        this.usuarios.reload();
      }
      return;
    }
    this.usuarios.set({
      ...actual,
      content: actual.content.map((u) => (u.id === usuario.id ? usuario : u)),
    });
  }
}
