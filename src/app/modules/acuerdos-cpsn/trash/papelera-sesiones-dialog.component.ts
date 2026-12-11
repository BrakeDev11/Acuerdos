import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { Observable } from 'rxjs';
import { esApiError } from '@/app/core/http/api-error.util';
import { DeletedSession } from '@/app/core/models/papelera.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { PanelAcuerdosStore, periodosDisponibles } from '../data-access/panel-acuerdos.store';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import { SesionesPlenoService } from '../data-access/sesiones-pleno.service';

/** Datos del diálogo: qué papelera se abre y el período elegido en la pantalla. */
export type PapeleraSesionesDialogData = {
  tipo: 'CPSN' | 'PLENO';
  periodo: number | null;
};

const TODOS = 'TODOS';

/** Papelera de sesiones de la CPSN o del Pleno: sesiones eliminadas y su restauración. */
@Component({
  selector: 'jnj-papelera-sesiones-dialog',
  imports: [
    EtiquetaCatalogoPipe,
    FechaPePipe,
    MatButton,
    MatDialogActions,
    MatDialogClose,
    MatDialogContent,
    MatDialogTitle,
    MatFormField,
    MatIcon,
    MatLabel,
    MatOption,
    MatProgressBar,
    MatSelect,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.tipo === 'CPSN' ? 'Papelera de Sesiones CPSN' : 'Papelera de Sesiones del Pleno' }}
    </h2>

    <mat-dialog-content class="flex flex-col gap-3">
      <div class="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p class="max-w-prose text-xs text-slate-500">
          Las sesiones que se eliminaron junto con sus acuerdos, remisiones o memorandos se
          restauran sin ellos.
        </p>
        <mat-form-field
          class="w-44"
          subscriptSizing="dynamic"
        >
          <mat-label>Período</mat-label>
          <mat-select
            [value]="periodo() ?? todos"
            (valueChange)="periodo.set($event === todos ? null : $event)"
          >
            <mat-option [value]="todos">Todos los períodos</mat-option>
            @for (anio of periodos; track anio) {
              <mat-option [value]="anio">Período {{ anio }}</mat-option>
            }
          </mat-select>
        </mat-form-field>
      </div>

      @if (eliminadas.isLoading()) {
        <mat-progress-bar
          mode="indeterminate"
          aria-label="Cargando papelera"
        />
      }

      @if (eliminadas.error()) {
        <div
          class="jnj-vacio"
          role="alert"
        >
          <span>No se pudo cargar la papelera.</span>
          <button
            matButton="outlined"
            type="button"
            (click)="eliminadas.reload()"
          >
            Reintentar
          </button>
        </div>
      } @else if (eliminadas.hasValue()) {
        <div class="overflow-x-auto">
          <table class="jnj-tabla-sesion jnj-tabla-admin">
            <thead>
              <tr>
                <th scope="col">Número</th>
                <th scope="col">Fecha de sesión</th>
                <th scope="col">Tipo</th>
                <th scope="col">Eliminada por</th>
                <th scope="col">Fecha de eliminación</th>
                <th scope="col"><span class="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              @for (s of eliminadas.value(); track s.id) {
                <tr>
                  <td class="font-medium whitespace-nowrap">{{ s.fullNumber }}</td>
                  <td>{{ s.sessionDate | jnjFecha }}</td>
                  <td>{{ s.sessionType | jnjEtiqueta: 'sessionTypes' }}</td>
                  <td>{{ s.deletedBy }}</td>
                  <td class="whitespace-nowrap">{{ s.deletedAt | jnjFecha: 'hora' }}</td>
                  <td class="text-right">
                    <button
                      matButton="outlined"
                      type="button"
                      [disabled]="restaurando() !== null"
                      [attr.aria-label]="'Restaurar sesión ' + s.fullNumber"
                      (click)="restaurar(s)"
                    >
                      <mat-icon svgIcon="archive-restore" />
                      Restaurar
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td
                    colspan="6"
                    class="py-8! text-center text-slate-500"
                  >
                    La papelera está vacía.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </mat-dialog-content>

    <mat-dialog-actions
      align="end"
      class="jnj-dialogo-acciones"
    >
      <button
        matButton="outlined"
        type="button"
        mat-dialog-close
      >
        Cerrar
      </button>
    </mat-dialog-actions>
  `,
})
export class PapeleraSesionesDialogComponent {
  protected readonly data = inject<PapeleraSesionesDialogData>(MAT_DIALOG_DATA);
  private readonly servicio: {
    papelera(periodo: number | null): Observable<DeletedSession[]>;
    restaurar(id: string): Observable<unknown>;
  } = this.data.tipo === 'CPSN' ? inject(SesionesCpsnService) : inject(SesionesPlenoService);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly notifications = inject(NotificationService);

  protected readonly todos = TODOS;
  protected readonly periodos = periodosDisponibles();
  protected readonly periodo = signal(this.data.periodo);

  /** Sesión que se está restaurando (evita dobles clics). */
  protected readonly restaurando = signal<string | null>(null);

  protected readonly eliminadas = rxResource({
    params: () => ({ periodo: this.periodo() }),
    stream: ({ params }) => this.servicio.papelera(params.periodo),
  });

  /**
   * Restaura una sesión y refresca el panel. Si ya no está en la papelera (404), recarga la
   * lista; los demás errores los avisa el interceptor con el mensaje del backend.
   * @param sesion Sesión eliminada.
   */
  protected restaurar(sesion: DeletedSession): void {
    this.restaurando.set(sesion.id);
    // Sin takeUntilDestroyed: si se cierra el diálogo, la lista de sesiones igual se refresca.
    this.servicio.restaurar(sesion.id).subscribe({
      next: () => {
        this.restaurando.set(null);
        this.notifications.success('Sesión restaurada');
        this.panel.refrescar();
        this.eliminadas.reload();
      },
      error: (error: unknown) => {
        this.restaurando.set(null);
        if (esApiError(error) && error.status === 404) {
          this.eliminadas.reload();
        }
      },
    });
  }
}
