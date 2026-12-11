import { ComponentType } from '@angular/cdk/portal';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormField } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { Observable } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error.util';
import { PlenaryAgreement, SgMemo } from '@/app/core/models/acuerdo.model';
import { FileInfo } from '@/app/core/models/archivo.model';
import { PlenarySession } from '@/app/core/models/sesion-pleno.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { EstadoBadgeComponent } from '@/app/shared/components/status-badge/estado-badge.component';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { AcuerdosPlenoService } from '../data-access/acuerdos-pleno.service';
import { PanelAcuerdosStore, periodosDisponibles } from '../data-access/panel-acuerdos.store';
import { PuntosService } from '../data-access/puntos.service';
import { SesionesPlenoService } from '../data-access/sesiones-pleno.service';
import { chipSentidoPleno, VOTACION_SIN_MOSTRAR } from '../presentacion.util';
import {
  PapeleraSesionesDialogComponent,
  PapeleraSesionesDialogData,
} from '../trash/papelera-sesiones-dialog.component';
import { confirmacionPapelera, motivoConVinculos } from '../trash/papelera.util';
import {
  AcuerdoPlenoFormDialogComponent,
  AcuerdoPlenoFormDialogData,
} from './acuerdo-pleno-form-dialog.component';
import {
  MemorandoSgFormDialogComponent,
  MemorandoSgFormDialogData,
} from './memorando-sg-form-dialog.component';
import {
  SesionPlenoFormDialogComponent,
  SesionPlenoFormDialogData,
} from './sesion-pleno-form-dialog.component';

const TODOS = 'TODOS';

/**
 * Sesiones del Pleno de la JNJ como el prototipo: una tarjeta por sesión con su acta, los
 * memorandos de SG y los acuerdos del Pleno, cada uno con los puntos que resuelve
 * (especificación §6.3).
 */
@Component({
  selector: 'jnj-sesiones-pleno',
  imports: [
    EstadoBadgeComponent,
    EtiquetaCatalogoPipe,
    FechaPePipe,
    MatButton,
    MatFormField,
    MatIcon,
    MatIconButton,
    MatOption,
    MatProgressBar,
    MatSelect,
    MatTooltip,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Sesiones Plenarias de la JNJ (7 Miembros)"
      subtitle="Una sesión del Pleno vota uno o varios acuerdos remitidos por la CPSN y Secretaría General comunica los acuerdos del Pleno a la DSN."
    >
      <mat-form-field
        class="w-36"
        subscriptSizing="dynamic"
      >
        <mat-select
          aria-label="Período"
          [value]="periodo() ?? todos"
          (valueChange)="periodo.set($event === todos ? null : $event)"
        >
          <mat-option [value]="todos">Todos los períodos</mat-option>
          @for (anio of periodos; track anio) {
            <mat-option [value]="anio">Período {{ anio }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      @if (puedeRegistrar()) {
        <button
          matButton="outlined"
          type="button"
          class="jnj-boton-blanco"
          title="Ver y restaurar sesiones eliminadas"
          (click)="abrirPapelera()"
        >
          <mat-icon svgIcon="trash-2" />
          Papelera
        </button>
        <button
          matButton="filled"
          type="button"
          (click)="abrirSesion(null)"
        >
          <mat-icon svgIcon="plus" />
          Registrar Sesión de Pleno
        </button>
      }
    </jnj-page-header>

    <!-- Aviso: acuerdos de la CPSN en cola para el Pleno (RF-SSA-SEG-002) -->
    @if (cola.hasValue()) {
      @if (cola.value().length) {
        <div
          class="jnj-aviso-pendientes"
          role="status"
        >
          <p class="flex items-center gap-1.5 text-[13px] font-semibold">
            <mat-icon
              class="size-4 text-amber-600"
              svgIcon="triangle-alert"
            />
            Acuerdos CPSN en cola para el Pleno:
          </p>
          <ul>
            @for (punto of cola.value(); track punto.pointId) {
              <li>
                <strong>Sesión {{ punto.cpsnSessionNumber }}</strong>
                @if (punto.cpsnAgreementOrder) {
                  ({{ punto.cpsnAgreementOrder }})
                }
                · {{ punto.documentNumber }} ({{ punto.pointLabel }}) ·
                @if (punto.sgReferralNumber) {
                  Oficio de remisión: <strong>{{ punto.sgReferralNumber }}</strong>
                } @else {
                  <span
                    class="jnj-chip text-[11px]!"
                    data-tono="AMBAR"
                    >Sin oficio de remisión a SG</span
                  >
                }
              </li>
            }
          </ul>
        </div>
      } @else if (sesiones().length) {
        <div class="jnj-aviso-al-dia">
          <mat-icon
            class="size-4 text-emerald-600"
            svgIcon="circle-check"
          />
          No hay acuerdos de la CPSN en cola para el Pleno.
        </div>
      }
    }

    @if (listado.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando sesiones del Pleno"
      />
    }

    @if (listado.error()) {
      <div
        class="jnj-vacio"
        role="alert"
      >
        <span>No se pudo cargar las sesiones del Pleno.</span>
        <button
          matButton="outlined"
          type="button"
          (click)="listado.reload()"
        >
          Reintentar
        </button>
      </div>
    } @else if (!listado.isLoading() && sesiones().length === 0) {
      <div class="jnj-vacio text-[13px]">No hay sesiones del Pleno registradas.</div>
    }

    <div class="flex flex-col gap-4">
      @for (sesion of sesiones(); track sesion.id) {
        <article class="jnj-tarjeta">
          <header
            class="jnj-tarjeta-cabecera"
            data-tono="CELESTE"
          >
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="jnj-tarjeta-titulo text-[15px]!"
                  >SESIÓN N.° {{ sesion.fullNumber }}</span
                >
                <span
                  class="jnj-chip"
                  data-tono="BLANCO"
                  >{{ sesion.sessionType | jnjEtiqueta: 'sessionTypes' }}</span
                >
                <span class="flex items-center gap-1 text-[13px] text-slate-600">
                  <mat-icon
                    class="size-3.5"
                    svgIcon="calendar"
                  />
                  {{ sesion.sessionDate | jnjFecha }}
                </span>
              </div>

              <div
                class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600"
              >
                @if (sesion.minutesFile; as acta) {
                  <button
                    type="button"
                    class="inline-flex items-center gap-1 font-medium text-jnj-azul hover:underline"
                    (click)="verPdf(acta, 'Acta ' + sesion.fullNumber)"
                  >
                    <mat-icon
                      class="size-3.5 text-red-600"
                      svgIcon="file-text"
                    />
                    Ver acta plenaria
                  </button>
                } @else {
                  <span>Acta plenaria: <strong class="text-amber-700">Sin PDF</strong></span>
                }

                @for (memo of sesion.memos; track memo.id) {
                  <span class="inline-flex flex-wrap items-center gap-1">
                    <mat-icon
                      class="size-3.5 text-jnj-teal"
                      svgIcon="mail"
                    />
                    Notificación SG:
                    @if (memo.file; as archivo) {
                      <button
                        type="button"
                        class="font-semibold text-jnj-azul hover:underline"
                        title="Ver PDF del memorando"
                        (click)="verPdf(archivo, memo.number)"
                      >
                        {{ memo.number }}
                      </button>
                    } @else {
                      <strong>{{ memo.number }}</strong>
                    }
                    ({{ memo.memoDate | jnjFecha }})
                    @if (puedeRegistrar()) {
                      <button
                        matIconButton
                        type="button"
                        class="jnj-icono-compacto"
                        matTooltip="Editar memorando"
                        [attr.aria-label]="'Editar ' + memo.number"
                        (click)="abrirMemorando(sesion, memo)"
                      >
                        <mat-icon svgIcon="square-pen" />
                      </button>
                      <button
                        matIconButton
                        type="button"
                        class="jnj-icono-compacto jnj-boton-texto-peligro"
                        matTooltip="Eliminar memorando"
                        [attr.aria-label]="'Eliminar ' + memo.number"
                        (click)="eliminarMemorando(sesion, memo)"
                      >
                        <mat-icon svgIcon="trash-2" />
                      </button>
                    }
                  </span>
                } @empty {
                  <span>Notificación SG: <strong class="text-amber-700">Pendiente</strong></span>
                }
              </div>
            </div>

            <div class="flex shrink-0 flex-wrap items-center gap-2">
              @if (puedeRegistrar()) {
                <button
                  matButton="outlined"
                  type="button"
                  class="jnj-boton-blanco"
                  (click)="abrirSesion(sesion)"
                >
                  <mat-icon
                    class="jnj-boton-icono-azul"
                    svgIcon="square-pen"
                  />
                  Editar Sesión
                </button>
                <span [matTooltip]="motivoSinEliminar(sesion)">
                  <button
                    matButton="outlined"
                    type="button"
                    class="jnj-boton-blanco"
                    data-peligro
                    title="Enviar la sesión a la papelera"
                    [disabled]="motivoSinEliminar(sesion) !== ''"
                    (click)="eliminar(sesion)"
                  >
                    <mat-icon
                      class="jnj-boton-icono-rojo"
                      svgIcon="trash-2"
                    />
                    Eliminar
                  </button>
                </span>
                <button
                  matButton="filled"
                  type="button"
                  class="jnj-boton-teal"
                  title="Registrar el memorando con el que SG comunica los acuerdos"
                  (click)="abrirMemorando(sesion, null)"
                >
                  <mat-icon svgIcon="mail" />
                  Memorando SG
                </button>
                <button
                  matButton="filled"
                  type="button"
                  (click)="abrirAcuerdo(sesion, null)"
                >
                  <mat-icon svgIcon="plus" />
                  Agregar Acuerdo
                </button>
              }
              <span class="jnj-contador-acuerdos">{{ sesion.agreements.length }} acuerdo(s)</span>
            </div>
          </header>

          <!-- Acuerdos del Pleno -->
          <div class="jnj-tarjeta-filas">
            @for (acuerdo of sesion.agreements; track acuerdo.id) {
              @let chip = chipSentidoPleno(acuerdo.outcome);
              <div class="flex flex-col gap-2 px-4 py-3">
                <!-- Orden, sentido y acciones -->
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-[13px] font-semibold text-jnj-titulo">{{
                    acuerdo.orderText
                  }}</span>
                  <span
                    class="jnj-chip text-[11px]!"
                    [attr.data-tono]="chip.tono"
                  >
                    {{ acuerdo.outcome | jnjEtiqueta: 'plenaryOutcomes' }}
                    @if (acuerdo.vote && acuerdo.vote !== votacionSinMostrar) {
                      · {{ acuerdo.vote | jnjEtiqueta: 'plenaryVotes' }}
                    }
                  </span>
                  <span class="text-xs text-slate-500"> {{ acuerdo.points.length }} punto(s) </span>
                  <span class="flex-auto"></span>
                  @if (puedeRegistrar()) {
                    <button
                      matIconButton
                      type="button"
                      class="jnj-icono-compacto"
                      matTooltip="Editar acuerdo de Pleno"
                      [attr.aria-label]="'Editar ' + acuerdo.orderText"
                      (click)="abrirAcuerdo(sesion, acuerdo)"
                    >
                      <mat-icon svgIcon="square-pen" />
                    </button>
                    <button
                      matIconButton
                      type="button"
                      class="jnj-icono-compacto jnj-boton-texto-peligro"
                      matTooltip="Eliminar acuerdo de Pleno"
                      [attr.aria-label]="'Eliminar ' + acuerdo.orderText"
                      (click)="eliminarAcuerdo(sesion, acuerdo)"
                    >
                      <mat-icon svgIcon="trash-2" />
                    </button>
                  }
                </div>

                <p class="leading-relaxed text-[13px]">{{ acuerdo.text }}</p>

                <!-- Puntos que resuelve, cada uno con su estado -->
                <ul class="jnj-puntos-acuerdo">
                  @for (punto of acuerdo.points; track punto.pointId) {
                    <li>
                      <span class="min-w-0 text-xs font-medium text-jnj-titulo"
                        >{{ punto.documentNumber }}
                        <span class="text-slate-500">({{ punto.pointLabel }})</span></span
                      >
                      <jnj-estado-badge [estadoDetalle]="punto.statusDetail" />
                    </li>
                  }
                </ul>
              </div>
            } @empty {
              <div class="py-6 text-center text-[13px] text-slate-400">
                Aún no se registran acuerdos en esta sesión.
              </div>
            }
          </div>
        </article>
      }

      <!-- Recuadro de la próxima sesión (CUS-SSA-PLE-001, paso 6) -->
      @if (listado.hasValue()) {
        <div class="jnj-siguiente-sesion">
          <span class="font-semibold text-jnj-titulo">[ Siguiente sesión plenaria ]</span>
          <span class="text-slate-500">Aún no registrada</span>
          @if (puedeRegistrar()) {
            <button
              matButton
              type="button"
              (click)="abrirSesion(null)"
            >
              <mat-icon svgIcon="plus" />
              Registrar Sesión de Pleno
            </button>
          }
        </div>
      }
    </div>
  `,
})
export default class SesionesPlenoComponent {
  private readonly servicio = inject(SesionesPlenoService);
  private readonly acuerdos = inject(AcuerdosPlenoService);
  private readonly puntos = inject(PuntosService);
  private readonly auth = inject(AuthService);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly visor = inject(PdfViewerService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly todos = TODOS;
  protected readonly periodos = periodosDisponibles();
  protected readonly chipSentidoPleno = chipSentidoPleno;
  protected readonly votacionSinMostrar = VOTACION_SIN_MOSTRAR;

  protected readonly periodo = signal<number | null>(null);
  protected readonly listado = rxResource({
    params: () => ({ periodo: this.periodo(), version: this.panel.version() }),
    stream: ({ params }) => this.servicio.listar(params.periodo),
  });
  protected readonly sesiones = computed(() =>
    this.listado.hasValue() ? this.listado.value() : []
  );

  /**
   * Puntos con acuerdo CPSN que esperan al Pleno, con su sesión CPSN y el oficio de remisión.
   * Se recarga cuando el panel cambia (p. ej. al registrar un acuerdo del Pleno).
   */
  protected readonly cola = rxResource({
    params: () => ({ version: this.panel.version() }),
    stream: () => this.puntos.pendientesPleno(),
  });

  protected readonly puedeRegistrar = computed(() => this.auth.tienePermiso('canRegister'));

  /**
   * Tooltip del botón eliminar cuando la sesión tiene registros vinculados.
   * @param sesion Sesión de la tarjeta.
   * @returns Motivo, o vacío si se puede enviar a la papelera.
   */
  protected motivoSinEliminar(sesion: PlenarySession): string {
    return motivoConVinculos([
      { cantidad: sesion.agreements.length, texto: 'acuerdo(s)' },
      { cantidad: sesion.memos.length, texto: 'memorando(s) SG' },
    ]);
  }

  /**
   * Abre un PDF de la sesión en el visor.
   * @param archivo Archivo adjunto (acta o memorando).
   * @param referencia Número que se muestra en la cabecera del visor.
   */
  protected verPdf(archivo: FileInfo, referencia: string): void {
    this.visor.abrir(archivo.id, referencia, archivo.originalName);
  }

  /**
   * Abre el formulario de sesión del Pleno.
   * @param sesion Sesión a editar, o `null` para registrar una nueva.
   */
  protected abrirSesion(sesion: PlenarySession | null): void {
    this.abrirDialogo<SesionPlenoFormDialogComponent, SesionPlenoFormDialogData>(
      SesionPlenoFormDialogComponent,
      { sesion },
      '680px'
    );
  }

  /**
   * Abre el formulario de memorando a SG de una sesión.
   * @param sesion Sesión del memorando.
   * @param memorando Memorando a editar, o `null` para registrar uno nuevo.
   */
  protected abrirMemorando(sesion: PlenarySession, memorando: SgMemo | null): void {
    this.abrirDialogo<MemorandoSgFormDialogComponent, MemorandoSgFormDialogData>(
      MemorandoSgFormDialogComponent,
      { sesion, memorando },
      '600px'
    );
  }

  /**
   * Abre el formulario de acuerdo del Pleno.
   * @param sesion Sesión del acuerdo.
   * @param acuerdo Acuerdo a editar, o `null` para registrar uno nuevo.
   */
  protected abrirAcuerdo(sesion: PlenarySession, acuerdo: PlenaryAgreement | null): void {
    this.abrirDialogo<AcuerdoPlenoFormDialogComponent, AcuerdoPlenoFormDialogData>(
      AcuerdoPlenoFormDialogComponent,
      { sesion, acuerdo },
      '720px'
    );
  }

  /**
   * Envía la sesión a la papelera tras confirmar.
   * @param sesion Sesión sin registros vinculados.
   */
  protected async eliminar(sesion: PlenarySession): Promise<void> {
    if (await this.confirm.confirmar(confirmacionPapelera(sesion.fullNumber))) {
      this.ejecutar(
        this.servicio.eliminar(sesion.id),
        `La sesión ${sesion.fullNumber} se envió a la papelera.`,
        'No se pudo enviar la sesión a la papelera.'
      );
    }
  }

  /** Abre la papelera de sesiones con el período elegido en la pantalla. */
  protected abrirPapelera(): void {
    this.dialog.open<PapeleraSesionesDialogComponent, PapeleraSesionesDialogData>(
      PapeleraSesionesDialogComponent,
      {
        data: { tipo: 'PLENO', periodo: this.periodo() },
        width: '920px',
        maxWidth: '95vw',
        maxHeight: '92dvh',
        autoFocus: 'first-tabbable',
      }
    );
  }

  /** Elimina un acuerdo del Pleno tras confirmar: sus puntos vuelven a "Pendiente Pleno". */
  protected async eliminarAcuerdo(
    sesion: PlenarySession,
    acuerdo: PlenaryAgreement
  ): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar Acuerdo del Pleno',
      mensaje:
        `¿Está seguro de eliminar "${acuerdo.orderText}" de la Sesión N.° ${sesion.fullNumber}?` +
        `\n\nSus ${acuerdo.points.length} punto(s) volverán a "Pendiente Pleno".` +
        '\n\nLa eliminación queda registrada en la auditoría.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (confirmado) {
      this.ejecutar(
        this.acuerdos.eliminar(acuerdo.id),
        `${acuerdo.orderText} eliminado de la Sesión ${sesion.fullNumber}.`,
        'No se pudo eliminar el acuerdo del Pleno.'
      );
    }
  }

  /** Elimina un memorando a SG de la sesión tras confirmar. */
  protected async eliminarMemorando(sesion: PlenarySession, memo: SgMemo): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar Memorando SG',
      mensaje:
        `¿Eliminar el ${memo.number} de la Sesión N.° ${sesion.fullNumber}?` +
        '\n\nLa eliminación queda registrada en la auditoría.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (confirmado) {
      this.ejecutar(
        this.servicio.eliminarMemorando(sesion.id, memo.id),
        `Se eliminó el ${memo.number}.`,
        'No se pudo eliminar el memorando.'
      );
    }
  }

  /** Abre un formulario y, si se guardó, refresca el panel (bandeja, KPIs y menú). */
  private abrirDialogo<C, D>(componente: ComponentType<C>, data: D, ancho: string): void {
    this.dialog
      .open<C, D, unknown>(componente, {
        data,
        width: ancho,
        maxWidth: '95vw',
        maxHeight: '92dvh',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((guardado) => {
        if (guardado) {
          this.panel.refrescar();
        }
      });
  }

  /** Ejecuta una eliminación, avisa el resultado y refresca el panel. */
  private ejecutar(peticion: Observable<void>, exito: string, falla: string): void {
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.notifications.success(exito);
        this.panel.refrescar();
      },
      error: (error: unknown) => {
        if (!esApiError(error)) {
          this.notifications.error(mensajeDeError(error, falla));
        } else if (error.status === 404 || error.status === 409) {
          // Otro usuario cambió los datos: se muestra lo que hay ahora en el servidor.
          this.panel.refrescar();
        }
      },
    });
  }
}
