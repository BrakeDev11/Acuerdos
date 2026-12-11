import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect } from '@angular/material/select';
import { filter, merge, of } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError } from '@/app/core/http/api-error.util';
import { PlenaryAgreement } from '@/app/core/models/acuerdo.model';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { PlenarySession } from '@/app/core/models/sesion-pleno.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { agruparPorDocumento, ordenSugerido, ordenTexto } from '../cpsn-sessions/acuerdo-cpsn.form';
import { AcuerdosPlenoService } from '../data-access/acuerdos-pleno.service';
import { PuntosService } from '../data-access/puntos.service';
import { SesionesPlenoService } from '../data-access/sesiones-pleno.service';
import {
  armarSolicitudAcuerdoPleno,
  crearAcuerdoPlenoForm,
  LIMITE_TEXTO_PLENO,
  puntosSeleccionablesPleno,
  textosAdvertencia,
  vincularAcuerdoPleno,
} from './acuerdo-pleno.form';

/**
 * Datos del diálogo: la sesión preseleccionada (o `null` para elegirla), el acuerdo a editar
 * (o `null`) y, opcionalmente, un punto a marcar de inicio.
 */
export type AcuerdoPlenoFormDialogData = {
  sesion: PlenarySession | null;
  acuerdo: PlenaryAgreement | null;
  puntoId?: string | null;
};

/**
 * Registro y edición de un acuerdo del Pleno (especificación §6.3): se marcan los puntos
 * pendientes de Pleno y se guarda **un** acuerdo que los abarca a todos (observación O2).
 */
@Component({
  selector: 'jnj-acuerdo-pleno-form-dialog',
  imports: [
    FechaPePipe,
    MatButton,
    MatCheckbox,
    MatDialogActions,
    MatDialogContent,
    MatDialogTitle,
    MatError,
    MatFormField,
    MatHint,
    MatInput,
    MatLabel,
    MatOption,
    MatProgressBar,
    MatProgressSpinner,
    MatSelect,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{
        data.acuerdo
          ? 'Editar ' + data.acuerdo.orderText + ' - Pleno'
          : 'Registrar Acuerdo en Sesión del Pleno'
      }}
    </h2>

    <form
      class="contents"
      novalidate
      [formGroup]="form"
      (ngSubmit)="guardar()"
    >
      <mat-dialog-content class="flex flex-col gap-4">
        @if (erroresServidor().length) {
          <div
            class="jnj-alerta-formulario"
            role="alert"
          >
            <span class="font-semibold">Revisa estos datos:</span>
            <ul class="list-disc pl-5">
              @for (error of erroresServidor(); track error.field) {
                <li>{{ nombreCampo(error.field) }}: {{ error.message }}</li>
              }
            </ul>
          </div>
        }

        <!-- Sesión -->
        @if (sesionFija(); as sesion) {
          <div class="jnj-sesion-fija mt-2">
            <span>SESIÓN N.° {{ sesion.fullNumber }}</span>
            <span class="text-xs font-normal text-slate-600">{{
              sesion.sessionDate | jnjFecha
            }}</span>
          </div>
        } @else {
          <mat-form-field class="pt-2">
            <mat-label>Sesión del Pleno</mat-label>
            <mat-select formControlName="sessionId">
              @for (sesion of sesiones(); track sesion.id) {
                <mat-option [value]="sesion.id">
                  SESIÓN N.° {{ sesion.fullNumber }} ({{ sesion.sessionDate | jnjFecha }})
                </mat-option>
              }
            </mat-select>
            @if (listadoSesiones.isLoading()) {
              <mat-hint>Cargando sesiones…</mat-hint>
            } @else if (sesiones().length === 0) {
              <mat-hint>Primero registre una sesión del Pleno.</mat-hint>
            }
            <mat-error>Elige la sesión del Pleno.</mat-error>
          </mat-form-field>
        }

        <!-- Puntos -->
        <section
          class="flex flex-col gap-2"
          aria-labelledby="titulo-puntos"
        >
          <div>
            <h3
              id="titulo-puntos"
              class="text-[13px] font-semibold text-jnj-titulo"
            >
              Acuerdos de la CPSN pendientes de verse en Pleno
              <span class="jnj-texto-secundario text-xs font-normal">
                ({{ puntoIds().length }} marcados)
              </span>
            </h3>
            <p class="text-xs text-slate-500">
              Marque los puntos votados o conocidos en esta sesión plenaria; se registra un solo
              acuerdo para todos.
            </p>
          </div>

          @if (pendientes.isLoading()) {
            <mat-progress-bar
              mode="indeterminate"
              aria-label="Cargando puntos pendientes del Pleno"
            />
          } @else if (pendientes.error()) {
            <div
              class="jnj-alerta-formulario"
              role="alert"
            >
              <span>No se pudo cargar los puntos pendientes del Pleno.</span>
              <button
                matButton
                type="button"
                class="self-start"
                (click)="pendientes.reload()"
              >
                Reintentar
              </button>
            </div>
          } @else if (grupos().length === 0) {
            <p class="jnj-texto-secundario text-[13px]">
              No hay acuerdos de la CPSN pendientes de pasar a Pleno.
            </p>
          }

          <div class="jnj-lista-seleccion">
            @for (grupo of grupos(); track grupo.documentId) {
              <fieldset class="jnj-punto-form">
                <legend class="text-[13px] font-semibold">{{ grupo.documentNumber }}</legend>
                @for (punto of grupo.puntos; track punto.pointId) {
                  <mat-checkbox
                    [checked]="puntoIds().includes(punto.pointId)"
                    [disabled]="guardando()"
                    (change)="alternarPunto(punto.pointId, $event.checked)"
                  >
                    <span class="jnj-etiqueta-punto">{{ punto.pointLabel }}</span>
                    <span class="ml-1 font-medium">{{ punto.topic }}</span>
                    <span class="jnj-texto-secundario block text-xs">{{ punto.description }}</span>
                  </mat-checkbox>
                }
              </fieldset>
            }
          </div>

          @if (form.controls.pointIds.touched && form.controls.pointIds.invalid) {
            <span
              class="jnj-error-campo"
              role="alert"
            >
              Marca al menos un punto.
            </span>
          }
        </section>

        <!-- Acuerdo -->
        <section class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-3">
          <mat-form-field>
            <mat-label>N.° de orden</mat-label>
            <input
              matInput
              type="number"
              formControlName="order"
              min="1"
              max="99"
            />
            <mat-hint>{{ textoOrden() }}</mat-hint>
            <mat-error>Entre 1 y 99.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Sentido del acuerdo</mat-label>
            <mat-select formControlName="outcome">
              @for (sentido of catalogo().sentidosPleno; track sentido.code) {
                <mat-option [value]="sentido.code">{{ sentido.label }}</mat-option>
              }
            </mat-select>
            <mat-error>Elige el sentido.</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Votación (7 miembros)</mat-label>
            <mat-select formControlName="vote">
              @for (votacion of catalogo().votacionesPleno; track votacion.code) {
                <mat-option [value]="votacion.code">{{ votacion.label }}</mat-option>
              }
            </mat-select>
            <mat-error>Elige la votación.</mat-error>
          </mat-form-field>
        </section>

        <mat-form-field>
          <mat-label>Texto del Acuerdo del Pleno</mat-label>
          <textarea
            matInput
            formControlName="text"
            rows="3"
            placeholder="Aprobar la propuesta remitida por la CPSN y disponer las acciones correspondientes…"
            [maxlength]="limiteTexto"
          ></textarea>
          <mat-error>Ingresa el texto del acuerdo.</mat-error>
        </mat-form-field>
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
          type="submit"
          [disabled]="guardando()"
        >
          @if (guardando()) {
            <mat-progress-spinner
              mode="indeterminate"
              diameter="18"
              aria-label="Guardando"
            />
          }
          {{ data.acuerdo ? 'Guardar Cambios' : 'Guardar Acuerdo del Pleno' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class AcuerdoPlenoFormDialogComponent {
  protected readonly data = inject<AcuerdoPlenoFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<AcuerdoPlenoFormDialogComponent, PlenaryAgreement>>(MatDialogRef);
  private readonly acuerdos = inject(AcuerdosPlenoService);
  private readonly sesionesServicio = inject(SesionesPlenoService);
  private readonly puntos = inject(PuntosService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly limiteTexto = LIMITE_TEXTO_PLENO;
  protected readonly form = crearAcuerdoPlenoForm(
    this.data.acuerdo,
    this.data.sesion,
    this.data.puntoId ?? null
  );

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  /** Sesión que no se puede cambiar: la preseleccionada o la del acuerdo editado. */
  protected readonly sesionFija = computed(() => {
    if (this.data.sesion) {
      return this.data.sesion;
    }
    const acuerdo = this.data.acuerdo;
    return acuerdo ? { fullNumber: acuerdo.sessionNumber, sessionDate: acuerdo.sessionDate } : null;
  });

  /** Sesiones para el selector; solo se piden si no hay sesión fija. */
  protected readonly listadoSesiones = rxResource({
    stream: () =>
      this.data.sesion || this.data.acuerdo ? of([]) : this.sesionesServicio.listar(null),
  });
  protected readonly sesiones = computed(() =>
    this.listadoSesiones.hasValue() ? this.listadoSesiones.value() : []
  );

  protected readonly pendientes = rxResource({ stream: () => this.puntos.pendientesPleno() });
  protected readonly grupos = computed(() =>
    agruparPorDocumento(
      puntosSeleccionablesPleno(
        this.pendientes.hasValue() ? this.pendientes.value() : [],
        this.data.acuerdo
      )
    )
  );

  protected readonly catalogo = computed(() => ({
    sentidosPleno: this.catalogos.catalogos()?.plenaryOutcomes ?? [],
    votacionesPleno: this.catalogos.catalogos()?.plenaryVotes ?? [],
  }));

  private readonly c = this.form.controls;
  protected readonly puntoIds = toSignal(this.c.pointIds.valueChanges, {
    initialValue: this.c.pointIds.value,
  });
  private readonly nroOrden = toSignal(this.c.order.valueChanges, {
    initialValue: this.c.order.value,
  });
  protected readonly textoOrden = computed(() => ordenTexto(Number(this.nroOrden())));

  constructor() {
    vincularAcuerdoPleno(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();

    // Al registrar, cada sesión elegida propone su siguiente número de orden.
    if (!this.data.acuerdo) {
      this.c.sessionId.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((id) =>
          this.c.order.setValue(ordenSugerido(this.sesiones().find((s) => s.id === id) ?? null))
        );
    }

    this.dialogRef.disableClose = true;
    merge(
      this.dialogRef.backdropClick(),
      this.dialogRef.keydownEvents().pipe(filter((evento) => evento.key === 'Escape'))
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.cancelar());
  }

  /**
   * Nombre en español de un campo, para la lista de errores de validación que devuelve el backend.
   * @param campo Nombre del campo en el JSON de la API.
   */
  protected nombreCampo(campo: string): string {
    return NOMBRES_CAMPO[campo] ?? campo;
  }

  /**
   * Marca o desmarca un punto del acuerdo.
   * @param puntoId Punto a cambiar.
   * @param marcado `true` si el punto queda incluido en el acuerdo.
   */
  protected alternarPunto(puntoId: string, marcado: boolean): void {
    const actuales = this.c.pointIds.value.filter((id) => id !== puntoId);
    this.c.pointIds.setValue(marcado ? [...actuales, puntoId] : actuales);
    this.c.pointIds.markAsTouched();
    this.c.pointIds.markAsDirty();
  }

  /** Cierra el diálogo; si hay cambios sin guardar pide confirmación. No hace nada mientras se guarda. */
  protected async cancelar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    const salir =
      !this.form.dirty ||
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
   * Valida el formulario y registra o actualiza el acuerdo; si sale bien, cierra el diálogo
   * devolviendo lo guardado. Los errores del backend se muestran dentro del diálogo.
   */
  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    this.form.markAllAsTouched();
    const sesionId = this.c.sessionId.value;
    if (this.form.invalid || sesionId === null) {
      this.notifications.info('Completa los campos marcados antes de guardar.');
      return;
    }

    const original = this.data.acuerdo;
    const solicitud = armarSolicitudAcuerdoPleno(this.form, original);
    const peticion = original
      ? this.acuerdos.actualizar(original.id, solicitud)
      : this.acuerdos.registrar(sesionId, solicitud);

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (acuerdo) => {
        this.guardando.set(false);
        const exito = `${original ? 'Se actualizó' : 'Se registró'} el ${acuerdo.orderText} de la sesión ${acuerdo.sessionNumber}.`;
        // Las advertencias no bloquean: se avisan junto con el registro.
        const advertencias = textosAdvertencia(acuerdo.warnings);
        if (advertencias.length) {
          this.notifications.info(`${exito} Atención: ${advertencias.join(' ')}`);
        } else {
          this.notifications.success(exito);
        }
        this.dialogRef.close(acuerdo);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        if (esApiError(error)) {
          this.erroresServidor.set(error.errors);
        }
      },
    });
  }
}

const NOMBRES_CAMPO: Record<string, string> = {
  sessionId: 'Sesión del Pleno',
  order: 'N.° de orden',
  orderText: 'N.° de orden',
  outcome: 'Sentido',
  vote: 'Votación',
  text: 'Texto del acuerdo',
  pointIds: 'Puntos',
  updatedAt: 'Acuerdo',
};
