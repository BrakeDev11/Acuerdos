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
  MatDatepicker,
  MatDatepickerInput,
  MatDatepickerToggle,
} from '@angular/material/datepicker';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatError, MatFormField, MatHint, MatLabel, MatSuffix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatProgressSpinner } from '@angular/material/progress-spinner';
import { MatOption, MatSelect } from '@angular/material/select';
import { filter, merge, Observable, of } from 'rxjs';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { esApiError } from '@/app/core/http/api-error';
import { AcuerdoCpsn } from '@/app/core/models/acuerdo.model';
import { ApiFieldError } from '@/app/core/models/api-error.model';
import { SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { AcuerdosCpsnService } from '../data-access/acuerdos-cpsn.service';
import { PuntosService } from '../data-access/puntos.service';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import {
  agruparPorDocumento,
  armarSolicitudAcuerdo,
  armarSolicitudConSesionNueva,
  crearAcuerdoCpsnForm,
  LIMITES_ACUERDO,
  ordenSugerido,
  ordenTexto,
  puntosSeleccionables,
  SENTIDOS_SIN_VOTO,
  vincularAcuerdoCpsn,
} from './acuerdo-cpsn-form';
import { numeroSesionCpsn } from './sesion-cpsn-form';

/**
 * Datos del diálogo: la sesión preseleccionada (o `null` para elegirla) y el acuerdo a editar
 * (o `null` para registrar uno nuevo).
 */
export type AcuerdoCpsnFormDialogData = {
  sesion: SesionCpsn | null;
  acuerdo: AcuerdoCpsn | null;
};

/**
 * Registro y edición de un acuerdo de la CPSN (especificación §6.3).
 *
 * Un acuerdo puede resolver varios puntos de distintos documentos. Al registrar se puede crear
 * la sesión en el mismo paso. Diferido u Observado deshabilitan votación y ruta.
 */
@Component({
  selector: 'jnj-acuerdo-cpsn-form-dialog',
  imports: [
    MatButton,
    MatCheckbox,
    MatDatepicker,
    MatDatepickerInput,
    MatDatepickerToggle,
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
    MatSuffix,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2
      mat-dialog-title
      class="jnj-dialogo-titulo"
    >
      {{ data.acuerdo ? 'Editar acuerdo CPSN' : 'Registrar acuerdo CPSN' }}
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
              @for (error of erroresServidor(); track error.campo) {
                <li>{{ nombreCampo(error.campo) }}: {{ error.mensaje }}</li>
              }
            </ul>
          </div>
        }

        <!-- Sesión -->
        <section
          class="flex flex-col gap-3 pt-2"
          aria-labelledby="titulo-sesion"
        >
          <h3
            id="titulo-sesion"
            class="jnj-etapa-titulo"
          >
            Sesión CPSN
          </h3>

          @if (data.acuerdo) {
            <p class="text-sm">
              Sesión <span class="font-semibold">{{ data.acuerdo.sesionNumero }}</span>
            </p>
          } @else {
            <mat-checkbox formControlName="nuevaSesion">Crear nueva sesión</mat-checkbox>

            @if (nuevaSesion()) {
              <div
                class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2"
                formGroupName="sesion"
              >
                <mat-form-field>
                  <mat-label>Período</mat-label>
                  <input
                    matInput
                    type="number"
                    formControlName="periodo"
                    min="2000"
                    max="2100"
                  />
                  <mat-error>Ingresa un año válido.</mat-error>
                </mat-form-field>

                <mat-form-field>
                  <mat-label>N.° de sesión</mat-label>
                  <input
                    matInput
                    formControlName="correlativo"
                    inputmode="numeric"
                    autocomplete="off"
                    maxlength="4"
                    placeholder="003"
                  />
                  <span
                    matTextSuffix
                    class="jnj-texto-secundario whitespace-nowrap"
                  >
                    -{{ periodoNueva() }}-CPSN/JNJ
                  </span>
                  <mat-hint>Se registrará como {{ numeroNueva() }}</mat-hint>
                  <mat-error>Solo dígitos (hasta 4).</mat-error>
                </mat-form-field>

                <mat-form-field>
                  <mat-label>Fecha de la sesión</mat-label>
                  <input
                    matInput
                    formControlName="fecha"
                    placeholder="dd/mm/aaaa"
                    [matDatepicker]="selectorFecha"
                    [max]="hoy"
                  />
                  <mat-datepicker-toggle
                    matIconSuffix
                    [for]="selectorFecha"
                  />
                  <mat-datepicker #selectorFecha />
                  <mat-error>Ingresa una fecha válida, no posterior a hoy.</mat-error>
                </mat-form-field>

                <mat-form-field>
                  <mat-label>Tipo de sesión</mat-label>
                  <mat-select formControlName="tipo">
                    @for (tipo of catalogo().tiposSesion; track tipo.codigo) {
                      <mat-option [value]="tipo.codigo">{{ tipo.etiqueta }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              </div>
            } @else {
              <mat-form-field>
                <mat-label>Sesión</mat-label>
                <mat-select formControlName="sesionId">
                  @for (sesion of sesiones(); track sesion.id) {
                    <mat-option [value]="sesion.id">
                      {{ sesion.numeroCompleto }} · {{ sesion.acuerdos.length }}
                      {{ sesion.acuerdos.length === 1 ? 'acuerdo' : 'acuerdos' }}
                    </mat-option>
                  }
                </mat-select>
                @if (listadoSesiones.isLoading()) {
                  <mat-hint>Cargando sesiones…</mat-hint>
                }
                <mat-error>Elige la sesión o marca "Crear nueva sesión".</mat-error>
              </mat-form-field>
            }
          }
        </section>

        <!-- Acuerdo -->
        <section
          class="flex flex-col gap-3"
          aria-labelledby="titulo-acuerdo"
        >
          <h3
            id="titulo-acuerdo"
            class="jnj-etapa-titulo"
          >
            Acuerdo
          </h3>

          <div class="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
            <mat-form-field>
              <mat-label>N.° de orden</mat-label>
              <input
                matInput
                type="number"
                formControlName="nroOrden"
                min="1"
                max="99"
              />
              <mat-hint>{{ textoOrden() }}</mat-hint>
              <mat-error>Ingresa un número entre 1 y 99.</mat-error>
            </mat-form-field>

            <mat-form-field>
              <mat-label>Decisión</mat-label>
              <mat-select formControlName="sentido">
                @for (sentido of catalogo().sentidosCpsn; track sentido.codigo) {
                  <mat-option [value]="sentido.codigo">{{ sentido.etiqueta }}</mat-option>
                }
              </mat-select>
              <mat-error>Elige la decisión.</mat-error>
            </mat-form-field>

            <mat-form-field>
              <mat-label>Votación</mat-label>
              <mat-select formControlName="votacion">
                @for (votacion of catalogo().votaciones; track votacion.codigo) {
                  <mat-option [value]="votacion.codigo">{{ votacion.etiqueta }}</mat-option>
                }
              </mat-select>
              @if (sinVoto()) {
                <mat-hint>No aplica para un acuerdo diferido u observado.</mat-hint>
              }
              <mat-error>Elige la votación.</mat-error>
            </mat-form-field>

            <mat-form-field>
              <mat-label>Ruta / destino</mat-label>
              <mat-select formControlName="rutaCodigo">
                @for (ruta of rutas(); track ruta.codigo) {
                  <mat-option [value]="ruta.codigo">{{ ruta.etiqueta }}</mat-option>
                }
              </mat-select>
              @if (sinVoto()) {
                <mat-hint>El punto sigue pendiente de la CPSN.</mat-hint>
              }
              <mat-error>Elige la ruta.</mat-error>
            </mat-form-field>
          </div>

          <mat-form-field>
            <mat-label>Detalle de la votación (opcional)</mat-label>
            <input
              matInput
              formControlName="detalleVoto"
              placeholder="2 votos a favor, 1 en contra"
              [maxlength]="limites.detalleVoto"
            />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Texto del acuerdo</mat-label>
            <textarea
              matInput
              formControlName="texto"
              rows="4"
              [maxlength]="limites.texto"
            ></textarea>
            <mat-error>Ingresa el texto del acuerdo.</mat-error>
          </mat-form-field>
        </section>

        <!-- Puntos -->
        <section
          class="flex flex-col gap-2"
          aria-labelledby="titulo-puntos"
        >
          <h3
            id="titulo-puntos"
            class="jnj-etapa-titulo"
          >
            Puntos que resuelve
            <span class="jnj-texto-secundario text-xs font-normal">
              ({{ puntoIds().length }} marcados)
            </span>
          </h3>

          @if (pendientes.isLoading()) {
            <mat-progress-bar
              mode="indeterminate"
              aria-label="Cargando puntos pendientes"
            />
          } @else if (pendientes.error()) {
            <div
              class="jnj-alerta-formulario"
              role="alert"
            >
              <span>No se pudo cargar los puntos pendientes.</span>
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
            <p class="jnj-texto-secundario text-sm">No hay puntos pendientes de la CPSN.</p>
          }

          @for (grupo of grupos(); track grupo.documentoId) {
            <fieldset class="jnj-punto-form">
              <legend class="text-sm font-semibold">{{ grupo.documentoNumero }}</legend>
              @for (punto of grupo.puntos; track punto.puntoId) {
                <mat-checkbox
                  [checked]="puntoIds().includes(punto.puntoId)"
                  [disabled]="guardando()"
                  (change)="alternarPunto(punto.puntoId, $event.checked)"
                >
                  <span class="jnj-etiqueta-punto">{{ punto.etiquetaPunto }}</span>
                  <span class="ml-1 font-medium">{{ punto.materia }}</span>
                  <span class="jnj-texto-secundario block text-xs">{{ punto.descripcion }}</span>
                </mat-checkbox>
              }
            </fieldset>
          }

          @if (form.controls.puntoIds.touched && form.controls.puntoIds.invalid) {
            <span
              class="jnj-error-campo"
              role="alert"
            >
              Marca al menos un punto.
            </span>
          }
        </section>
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
          {{ data.acuerdo ? 'Guardar cambios' : 'Registrar acuerdo' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class AcuerdoCpsnFormDialogComponent {
  protected readonly data = inject<AcuerdoCpsnFormDialogData>(MAT_DIALOG_DATA);
  private readonly dialogRef =
    inject<MatDialogRef<AcuerdoCpsnFormDialogComponent, AcuerdoCpsn>>(MatDialogRef);
  private readonly acuerdos = inject(AcuerdosCpsnService);
  private readonly sesionesServicio = inject(SesionesCpsnService);
  private readonly puntos = inject(PuntosService);
  private readonly catalogos = inject(CatalogosService);
  private readonly notifications = inject(NotificationService);
  private readonly confirm = inject(ConfirmService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly hoy = new Date();
  protected readonly limites = LIMITES_ACUERDO;
  protected readonly form = crearAcuerdoCpsnForm(this.data.acuerdo, this.data.sesion, this.hoy);

  protected readonly guardando = signal(false);
  protected readonly erroresServidor = signal<ApiFieldError[]>([]);

  /** Sesiones para el selector; al editar no se pide (el acuerdo no cambia de sesión). */
  protected readonly listadoSesiones = rxResource({
    stream: () => (this.data.acuerdo ? of([]) : this.sesionesServicio.listar(null)),
  });
  protected readonly sesiones = computed(() => {
    const lista = this.listadoSesiones.hasValue() ? this.listadoSesiones.value() : [];
    const elegida = this.data.sesion;
    // La preseleccionada se ofrece aunque el listado aún no llegue.
    return elegida && !lista.some((s) => s.id === elegida.id) ? [elegida, ...lista] : lista;
  });

  protected readonly pendientes = rxResource({ stream: () => this.puntos.pendientesCpsn() });
  protected readonly grupos = computed(() =>
    agruparPorDocumento(
      puntosSeleccionables(
        this.pendientes.hasValue() ? this.pendientes.value() : [],
        this.data.acuerdo
      )
    )
  );

  protected readonly catalogo = computed(() => ({
    tiposSesion: this.catalogos.catalogos()?.tiposSesion ?? [],
    sentidosCpsn: this.catalogos.catalogos()?.sentidosCpsn ?? [],
    votaciones: this.catalogos.catalogos()?.votaciones ?? [],
  }));
  /** Rutas activas y, al editar, la que ya tenía el acuerdo aunque esté inactiva. */
  protected readonly rutas = computed(() =>
    (this.catalogos.catalogos()?.rutas ?? []).filter(
      (ruta) => ruta.activo || ruta.codigo === this.data.acuerdo?.rutaCodigo
    )
  );

  private readonly c = this.form.controls;
  protected readonly nuevaSesion = toSignal(this.c.nuevaSesion.valueChanges, {
    initialValue: this.c.nuevaSesion.value,
  });
  protected readonly puntoIds = toSignal(this.c.puntoIds.valueChanges, {
    initialValue: this.c.puntoIds.value,
  });
  private readonly sentido = toSignal(this.c.sentido.valueChanges, {
    initialValue: this.c.sentido.value,
  });
  protected readonly sinVoto = computed(() => SENTIDOS_SIN_VOTO.includes(this.sentido()));
  private readonly nroOrden = toSignal(this.c.nroOrden.valueChanges, {
    initialValue: this.c.nroOrden.value,
  });
  protected readonly textoOrden = computed(() => ordenTexto(Number(this.nroOrden())));

  private readonly sesionNueva = this.c.sesion.controls;
  protected readonly periodoNueva = toSignal(this.sesionNueva.periodo.valueChanges, {
    initialValue: this.sesionNueva.periodo.value,
  });
  private readonly correlativoNueva = toSignal(this.sesionNueva.correlativo.valueChanges, {
    initialValue: this.sesionNueva.correlativo.value,
  });
  protected readonly numeroNueva = computed(() =>
    numeroSesionCpsn(this.correlativoNueva(), this.periodoNueva())
  );

  constructor() {
    vincularAcuerdoCpsn(this.form).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();

    // Al registrar, cada sesión elegida propone su siguiente número de orden.
    if (!this.data.acuerdo) {
      this.c.sesionId.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((id) =>
          this.c.nroOrden.setValue(ordenSugerido(this.sesiones().find((s) => s.id === id) ?? null))
        );
    }

    // Escape y clic fuera pasan por cancelar() para no perder cambios sin aviso.
    this.dialogRef.disableClose = true;
    merge(
      this.dialogRef.backdropClick(),
      this.dialogRef.keydownEvents().pipe(filter((evento) => evento.key === 'Escape'))
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => void this.cancelar());
  }

  protected nombreCampo(campo: string): string {
    return NOMBRES_CAMPO[campo] ?? campo;
  }

  protected alternarPunto(puntoId: number, marcado: boolean): void {
    const actuales = this.c.puntoIds.value.filter((id) => id !== puntoId);
    this.c.puntoIds.setValue(marcado ? [...actuales, puntoId] : actuales);
    this.c.puntoIds.markAsTouched();
    this.c.puntoIds.markAsDirty();
  }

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

  protected guardar(): void {
    if (this.guardando()) {
      return;
    }
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.notifications.info('Completa los campos marcados antes de guardar.');
      return;
    }

    const original = this.data.acuerdo;
    const peticion = this.peticionGuardar(original);
    if (!peticion) {
      return;
    }

    this.guardando.set(true);
    this.erroresServidor.set([]);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (acuerdo) => {
        this.guardando.set(false);
        this.notifications.success(
          `${original ? 'Se actualizó' : 'Se registró'} el ${acuerdo.ordenTexto} de la sesión ${acuerdo.sesionNumero}.`
        );
        this.dialogRef.close(acuerdo);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        // El interceptor ya mostró el aviso; aquí solo se listan los campos observados.
        if (esApiError(error)) {
          this.erroresServidor.set(error.errores);
        }
      },
    });
  }

  /** Elige el endpoint: editar, registrar con sesión nueva o registrar en una sesión existente. */
  private peticionGuardar(original: AcuerdoCpsn | null): Observable<AcuerdoCpsn> | null {
    if (original) {
      return this.acuerdos.actualizar(original.id, armarSolicitudAcuerdo(this.form, original));
    }
    if (this.c.nuevaSesion.value) {
      return this.acuerdos.registrarConSesionNueva(armarSolicitudConSesionNueva(this.form));
    }
    const sesionId = this.c.sesionId.value;
    return sesionId === null
      ? null
      : this.acuerdos.registrar(sesionId, armarSolicitudAcuerdo(this.form, null));
  }
}

const NOMBRES_CAMPO: Record<string, string> = {
  sesionId: 'Sesión',
  'sesion.periodo': 'Período',
  'sesion.correlativo': 'N.° de sesión',
  'sesion.fecha': 'Fecha de la sesión',
  'sesion.tipo': 'Tipo de sesión',
  nroOrden: 'N.° de orden',
  'acuerdo.nroOrden': 'N.° de orden',
  ordenTexto: 'N.° de orden',
  sentido: 'Decisión',
  'acuerdo.sentido': 'Decisión',
  votacion: 'Votación',
  'acuerdo.votacion': 'Votación',
  detalleVoto: 'Detalle de la votación',
  rutaCodigo: 'Ruta / destino',
  'acuerdo.rutaCodigo': 'Ruta / destino',
  texto: 'Texto del acuerdo',
  'acuerdo.texto': 'Texto del acuerdo',
  puntoIds: 'Puntos',
  'acuerdo.puntoIds': 'Puntos',
  modificadoEn: 'Acuerdo',
};
