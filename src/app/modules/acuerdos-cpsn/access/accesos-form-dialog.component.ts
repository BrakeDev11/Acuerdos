import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { filter, merge } from 'rxjs';
import { esApiError } from '@/app/core/http/api-error.util';
import { AccessUser } from '@/app/core/models/acceso.model';
import { ModuleRole } from '@/app/core/models/usuario-sesion.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AccesosService } from '../data-access/accesos.service';
import {
  confirmacionQuitar,
  motivoRolBloqueado,
  nombreCompleto,
  ROLES_MODULO,
} from './accesos.util';

/** Datos del diálogo: el usuario a editar y si es quien inició sesión. */
export type AccesosFormDialogData = {
  usuario: AccessUser;
  propio: boolean;
};

/** Resultado: el usuario actualizado, o `recargar` si ya no existe en Keycloak. */
export type AccesosFormDialogResult = AccessUser | 'recargar';

/** Asignación de los roles del módulo a un usuario de Keycloak (solo ADMIN). */
@Component({
  selector: 'jnj-accesos-form-dialog',
  imports: [
    MatButton,
    MatCheckbox,
    MatDialogActions,
    MatDialogContent,
    MatDialogTitle,
    MatProgressSpinner,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.usuario.roles.length ? 'Editar Accesos' : 'Dar Acceso' }}
    </h2>

    <mat-dialog-content class="flex flex-col gap-3">
      @if (errores().length) {
        <div
          class="jnj-alerta-formulario mt-2"
          role="alert"
        >
          @for (error of errores(); track $index) {
            <span>{{ error }}</span>
          }
        </div>
      }

      <p class="mt-2">
        <span class="font-semibold">{{ nombre }}</span>
        <span class="block text-xs text-slate-500">
          {{ data.usuario.username }}
          @if (data.usuario.email) {
            · {{ data.usuario.email }}
          }
        </span>
      </p>

      @for (rol of roles; track rol.codigo) {
        @let motivo = motivoBloqueo(rol.codigo);
        <mat-checkbox
          [checked]="seleccion().has(rol.codigo)"
          [disabled]="motivo !== null || guardando()"
          (change)="alternar(rol.codigo, $event.checked)"
        >
          <span class="font-medium">{{ rol.etiqueta }}</span>
          <span class="block text-xs text-slate-500">{{ motivo ?? rol.descripcion }}</span>
        </mat-checkbox>
      }

      <p class="text-xs text-slate-500">
        El cambio no es inmediato: se aplica cuando el usuario vuelva a iniciar sesión o se renueve
        su token.
      </p>
    </mat-dialog-content>

    <mat-dialog-actions
      align="end"
      class="jnj-dialogo-acciones"
    >
      <button
        matButton="outlined"
        type="button"
        [disabled]="guardando()"
        (click)="cancelar()"
      >
        Cancelar
      </button>
      <button
        matButton="filled"
        type="button"
        [disabled]="guardando() || !hayCambios()"
        (click)="guardar()"
      >
        @if (guardando()) {
          <mat-progress-spinner
            mode="indeterminate"
            diameter="18"
            aria-label="Guardando"
          />
        }
        Guardar
      </button>
    </mat-dialog-actions>
  `,
})
export class AccesosFormDialogComponent {
  protected readonly data = inject<AccesosFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<AccesosFormDialogComponent, AccesosFormDialogResult>>(MatDialogRef);
  private readonly accesos = inject(AccesosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly roles = ROLES_MODULO;
  protected readonly nombre = nombreCompleto(this.data.usuario);
  protected readonly seleccion = signal<ReadonlySet<ModuleRole>>(new Set(this.data.usuario.roles));
  protected readonly guardando = signal(false);
  protected readonly errores = signal<string[]>([]);

  protected readonly hayCambios = computed(() => {
    const originales = this.data.usuario.roles;
    const actual = this.seleccion();
    return actual.size !== originales.length || originales.some((rol) => !actual.has(rol));
  });

  constructor() {
    this.dialogRef.disableClose = true;
    merge(
      this.dialogRef.backdropClick(),
      this.dialogRef.keydownEvents().pipe(filter((evento) => evento.key === 'Escape'))
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.cancelar());
  }

  /**
   * Motivo por el que la casilla de un rol está deshabilitada.
   * @param rol Rol de la casilla.
   * @returns Motivo, o `null` si se puede cambiar.
   */
  protected motivoBloqueo(rol: ModuleRole): string | null {
    return motivoRolBloqueado(this.data.usuario, rol, this.data.propio);
  }

  /**
   * Marca o desmarca un rol.
   * @param rol Rol a cambiar.
   * @param marcado `true` si el usuario debe tenerlo.
   */
  protected alternar(rol: ModuleRole, marcado: boolean): void {
    this.seleccion.update((actual) => {
      const siguiente = new Set(actual);
      if (marcado) {
        siguiente.add(rol);
      } else {
        siguiente.delete(rol);
      }
      return siguiente;
    });
  }

  /** Cierra el diálogo; si hay cambios sin guardar pide confirmación. No hace nada mientras se guarda. */
  protected async cancelar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    const salir =
      !this.hayCambios() ||
      (await this.confirm.confirmar({
        titulo: 'Descartar cambios',
        mensaje: 'Hay cambios sin guardar. ¿Deseas cerrar el formulario y descartarlos?',
        textoConfirmar: 'Descartar',
        tipo: 'peligro',
      }));
    if (salir) {
      this.dialogRef.close();
    }
  }

  /**
   * Guarda los roles marcados; si no queda ninguno, pide confirmación porque el usuario pierde el
   * acceso. Al terminar cierra el diálogo devolviendo el usuario actualizado.
   */
  protected async guardar(): Promise<void> {
    if (this.guardando() || !this.hayCambios()) {
      return;
    }
    const { usuario } = this.data;
    const roles = ROLES_MODULO.map((rol) => rol.codigo).filter((rol) => this.seleccion().has(rol));
    if (roles.length === 0 && !(await this.confirm.confirmar(confirmacionQuitar(usuario)))) {
      return;
    }

    this.guardando.set(true);
    this.errores.set([]);
    this.accesos
      .asignarRoles(usuario.id, roles)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (actualizado) => {
          this.guardando.set(false);
          this.notifications.success(`Accesos de ${this.nombre} actualizados.`);
          this.dialogRef.close(actualizado);
        },
        error: (error: unknown) => {
          // El interceptor ya avisó el error.
          this.guardando.set(false);
          if (!esApiError(error)) {
            return;
          }
          if (error.status === 404) {
            this.dialogRef.close('recargar');
            return;
          }
          this.errores.set(
            error.errors.length ? error.errors.map((e) => e.message) : [error.userMessage]
          );
        },
      });
  }
}
