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
import {
  MatAccordion,
  MatExpansionPanel,
  MatExpansionPanelActionRow,
  MatExpansionPanelDescription,
  MatExpansionPanelHeader,
  MatExpansionPanelTitle,
} from '@angular/material/expansion';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { MatTooltip } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error';
import { AcuerdoCpsn } from '@/app/core/models/acuerdo.model';
import { RemisionSg, SesionCpsn } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { EstadoBadgeComponent } from '@/app/shared/components/estado-badge/estado-badge.component';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { AcuerdosCpsnService } from '../data-access/acuerdos-cpsn.service';
import { RemisionesSgService } from '../data-access/remisiones-sg.service';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import {
  AcuerdoCpsnFormDialogComponent,
  AcuerdoCpsnFormDialogData,
} from './acuerdo-cpsn-form-dialog.component';
import {
  RemisionSgFormDialogComponent,
  RemisionSgFormDialogData,
} from './remision-sg-form-dialog.component';
import {
  SesionCpsnFormDialogComponent,
  SesionCpsnFormDialogData,
} from './sesion-cpsn-form-dialog.component';
import { estadoRemision, tonoSentido } from './sesiones-cpsn-bandeja';

const TODOS = 'TODOS';

/**
 * Sesiones de la CPSN: estado del acta, acuerdos con sus puntos y remisión a SG
 * (especificación §6.3).
 */
@Component({
  selector: 'jnj-sesiones-cpsn',
  imports: [
    EstadoBadgeComponent,
    FechaPePipe,
    MatAccordion,
    MatButton,
    MatExpansionPanel,
    MatExpansionPanelActionRow,
    MatExpansionPanelDescription,
    MatExpansionPanelHeader,
    MatExpansionPanelTitle,
    MatFormField,
    MatIcon,
    MatIconButton,
    MatLabel,
    MatOption,
    MatProgressBar,
    MatSelect,
    MatTooltip,
    PageHeaderComponent,
    RouterLink,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Sesiones CPSN"
      subtitle="Comisión Permanente de Selección y Nombramiento (3 miembros)."
    >
      @if (puedeRegistrar()) {
        <button
          matButton="outlined"
          type="button"
          (click)="abrirAcuerdo(null, null)"
        >
          <mat-icon svgIcon="gavel" />
          Registrar acuerdo
        </button>
        <button
          matButton="filled"
          type="button"
          (click)="abrirFormulario(null)"
        >
          <mat-icon svgIcon="calendar-plus" />
          Nueva sesión
        </button>
      }
    </jnj-page-header>

    <section
      class="jnj-panel flex flex-wrap items-center gap-3 p-4"
      aria-label="Filtros"
    >
      <mat-form-field class="w-40">
        <mat-label>Período</mat-label>
        <mat-select
          [value]="periodo() ?? todos"
          (valueChange)="periodo.set($event === todos ? null : $event)"
        >
          <mat-option [value]="todos">Todos</mat-option>
          @for (anio of periodos; track anio) {
            <mat-option [value]="anio">{{ anio }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <span
        class="jnj-texto-secundario text-sm"
        aria-live="polite"
      >
        {{ sesiones().length }} {{ sesiones().length === 1 ? 'sesión' : 'sesiones' }}
      </span>
    </section>

    @if (listado.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando sesiones"
      />
    }

    @if (listado.error()) {
      <div
        class="jnj-panel jnj-vacio"
        role="alert"
      >
        <span>No se pudo cargar las sesiones de la CPSN.</span>
        <button
          matButton="outlined"
          type="button"
          (click)="listado.reload()"
        >
          Reintentar
        </button>
      </div>
    } @else if (!listado.isLoading() && sesiones().length === 0) {
      <div class="jnj-panel jnj-vacio">
        <mat-icon
          class="size-8"
          svgIcon="calendar"
        />
        <span>No hay sesiones registradas en este período.</span>
      </div>
    }

    <mat-accordion
      multi
      class="flex flex-col"
    >
      @for (sesion of sesiones(); track sesion.id) {
        @let remision = estadoRemision(sesion);
        <mat-expansion-panel>
          <mat-expansion-panel-header class="jnj-documento-cabecera">
            <mat-panel-title class="flex min-w-0 flex-col items-start gap-0.5">
              <span class="font-semibold whitespace-nowrap"
                >Sesión {{ sesion.numeroCompleto }}</span
              >
              <span class="jnj-texto-secundario text-xs">
                {{ sesion.fecha | jnjFecha }} · {{ etiqueta('tiposSesion', sesion.tipo) }}
              </span>
            </mat-panel-title>
            <mat-panel-description class="flex min-w-0 items-center justify-end gap-1.5">
              <span class="flex flex-wrap justify-end gap-1.5">
                <span class="jnj-avance">
                  {{ sesion.acuerdos.length }}
                  {{ sesion.acuerdos.length === 1 ? 'acuerdo' : 'acuerdos' }}
                </span>
                <span
                  class="jnj-avance"
                  [attr.data-tono]="sesion.actaFirmada ? 'VERDE' : 'ROJO'"
                >
                  {{ sesion.actaFirmada ? 'Acta firmada' : 'Acta sin firmar' }}
                </span>
                <span
                  class="jnj-avance"
                  [attr.data-tono]="sesion.actaRecibida ? 'VERDE' : 'AMBAR'"
                >
                  {{ sesion.actaRecibida ? 'Acta recibida' : 'Acta no recibida' }}
                </span>
                <span
                  class="jnj-avance"
                  [attr.data-tono]="remision.tono"
                >
                  {{ remision.texto }}
                </span>
              </span>
            </mat-panel-description>
          </mat-expansion-panel-header>

          <div class="flex flex-col gap-4">
            <!-- Acta -->
            <dl class="jnj-datos-sesion">
              <div>
                <dt>Firma del acta</dt>
                <dd>{{ sesion.actaFirmada ? (sesion.fechaFirmaActa | jnjFecha) : 'Pendiente' }}</dd>
              </div>
              <div>
                <dt>Recepción del acta</dt>
                <dd>
                  {{ sesion.actaRecibida ? (sesion.fechaRecepcionActa | jnjFecha) : 'Pendiente' }}
                </dd>
              </div>
              <div>
                <dt>PDF del acta</dt>
                <dd>
                  @if (sesion.actaArchivo; as acta) {
                    <button
                      matButton
                      type="button"
                      (click)="verPdf(acta.id, 'Acta ' + sesion.numeroCompleto)"
                    >
                      <mat-icon svgIcon="file-text" />
                      Ver acta
                    </button>
                  } @else {
                    Sin PDF
                  }
                </dd>
              </div>
            </dl>

            <!-- Acuerdos -->
            <section aria-label="Acuerdos">
              <h3 class="jnj-etapa-titulo mb-1">Acuerdos</h3>
              @if (sesion.acuerdos.length === 0) {
                <p class="jnj-texto-secundario text-sm">La sesión aún no tiene acuerdos.</p>
              }
              <ol class="jnj-puntos-documento">
                @for (acuerdo of sesion.acuerdos; track acuerdo.id) {
                  <li>
                    <div class="flex flex-wrap items-center gap-2">
                      <span class="font-semibold">{{ acuerdo.ordenTexto }}</span>
                      <span
                        class="jnj-avance"
                        [attr.data-tono]="tonoSentido(acuerdo.sentido)"
                      >
                        {{ etiqueta('sentidosCpsn', acuerdo.sentido) }}
                      </span>
                      @if (acuerdo.votacion) {
                        <span class="jnj-texto-secundario text-xs">
                          {{ etiqueta('votaciones', acuerdo.votacion) }}
                        </span>
                      }
                      @if (acuerdo.rutaEtiqueta) {
                        <span class="jnj-texto-secundario text-xs"
                          >· {{ acuerdo.rutaEtiqueta }}</span
                        >
                      }
                      <span class="flex-auto"></span>
                      @if (acuerdo.remision; as oficio) {
                        <span
                          class="jnj-avance"
                          data-tono="VERDE"
                        >
                          {{ oficio.numeroCompleto }}
                        </span>
                      } @else if (acuerdo.requiereRemision) {
                        <span
                          class="jnj-avance"
                          data-tono="ROJO"
                        >
                          Pendiente remitir a SG
                        </span>
                      }
                      @if (puedeRegistrar()) {
                        <button
                          matIconButton
                          type="button"
                          matTooltip="Editar acuerdo"
                          [attr.aria-label]="'Editar ' + acuerdo.ordenTexto"
                          (click)="abrirAcuerdo(sesion, acuerdo)"
                        >
                          <mat-icon svgIcon="pencil" />
                        </button>
                        <button
                          matIconButton
                          type="button"
                          class="jnj-boton-texto-peligro"
                          matTooltip="Eliminar acuerdo"
                          [attr.aria-label]="'Eliminar ' + acuerdo.ordenTexto"
                          (click)="eliminarAcuerdo(sesion, acuerdo)"
                        >
                          <mat-icon svgIcon="trash-2" />
                        </button>
                      }
                    </div>
                    <p class="jnj-acuerdo-texto text-sm">{{ acuerdo.texto }}</p>
                    @if (acuerdo.detalleVoto) {
                      <p class="jnj-texto-secundario text-xs">{{ acuerdo.detalleVoto }}</p>
                    }
                    <ul class="mt-1 flex flex-col gap-1">
                      @for (punto of acuerdo.puntos; track punto.puntoId) {
                        <li class="flex flex-wrap items-center gap-2 text-sm">
                          <span class="jnj-etiqueta-punto">{{ punto.etiquetaPunto }}</span>
                          <span class="font-medium">{{ punto.documentoNumero }}</span>
                          <span class="jnj-texto-secundario">{{ punto.materia }}</span>
                          <jnj-estado-badge [estadoDetalle]="punto.estadoDetalle" />
                          <a
                            matIconButton
                            matTooltip="Ver trazabilidad"
                            aria-label="Ver trazabilidad del punto"
                            routerLink="/seguimiento"
                            [queryParams]="{ punto: punto.puntoId }"
                          >
                            <mat-icon svgIcon="route" />
                          </a>
                        </li>
                      }
                    </ul>
                  </li>
                }
              </ol>
            </section>

            <!-- Remisiones -->
            @if (sesion.remisiones.length) {
              <section aria-label="Remisiones a Secretaría General">
                <h3 class="jnj-etapa-titulo mb-1">Remisiones a Secretaría General</h3>
                <ul class="jnj-puntos-documento">
                  @for (oficio of sesion.remisiones; track oficio.id) {
                    <li>
                      <div class="flex flex-wrap items-center gap-2">
                        <mat-icon
                          class="size-4"
                          svgIcon="send"
                        />
                        <span class="font-semibold">{{ oficio.numeroCompleto }}</span>
                        <span class="jnj-texto-secundario text-xs">{{
                          oficio.fecha | jnjFecha
                        }}</span>
                        <span class="flex-auto"></span>
                        @if (oficio.archivo; as archivo) {
                          <button
                            matButton
                            type="button"
                            (click)="verPdf(archivo.id, oficio.numeroCompleto)"
                          >
                            <mat-icon svgIcon="file-text" />
                            Ver PDF
                          </button>
                        }
                        @if (puedeRegistrar()) {
                          <button
                            matIconButton
                            type="button"
                            matTooltip="Editar remisión"
                            [attr.aria-label]="'Editar ' + oficio.numeroCompleto"
                            (click)="abrirRemision(sesion, oficio)"
                          >
                            <mat-icon svgIcon="pencil" />
                          </button>
                          <button
                            matIconButton
                            type="button"
                            class="jnj-boton-texto-peligro"
                            matTooltip="Anular remisión"
                            [attr.aria-label]="'Anular ' + oficio.numeroCompleto"
                            (click)="anularRemision(oficio)"
                          >
                            <mat-icon svgIcon="ban" />
                          </button>
                        }
                      </div>
                      <span class="text-sm"
                        >Remite: {{ ordenesRemitidos(sesion, oficio.acuerdoIds) }}</span
                      >
                      @if (oficio.descripcion) {
                        <span class="jnj-texto-secundario text-xs">{{ oficio.descripcion }}</span>
                      }
                    </li>
                  }
                </ul>
              </section>
            }
          </div>

          @if (puedeRegistrar()) {
            <mat-action-row class="flex flex-wrap gap-2">
              <button
                matButton
                type="button"
                (click)="abrirAcuerdo(sesion, null)"
              >
                <mat-icon svgIcon="gavel" />
                Registrar acuerdo
              </button>
              @if (remision.tono !== 'GRIS') {
                <span
                  [matTooltip]="'Todos los acuerdos que lo requieren ya se remitieron'"
                  [matTooltipDisabled]="remision.tono === 'ROJO'"
                >
                  <button
                    matButton="outlined"
                    type="button"
                    class="jnj-boton-remision"
                    [attr.data-tono]="remision.tono"
                    [disabled]="remision.tono !== 'ROJO'"
                    (click)="abrirRemision(sesion, null)"
                  >
                    <mat-icon svgIcon="send" />
                    {{ remision.tono === 'ROJO' ? 'Remisión a SG' : 'Remitido a SG' }}
                  </button>
                </span>
              }
              <span class="flex-auto"></span>
              <button
                matButton
                type="button"
                (click)="abrirFormulario(sesion)"
              >
                <mat-icon svgIcon="pencil" />
                Editar sesión
              </button>
              <span
                [matTooltip]="motivoSinEliminar(sesion)"
                [matTooltipDisabled]="puedeEliminar(sesion)"
              >
                <button
                  matButton
                  type="button"
                  class="jnj-boton-texto-peligro"
                  [disabled]="!puedeEliminar(sesion)"
                  (click)="eliminar(sesion)"
                >
                  <mat-icon svgIcon="trash-2" />
                  Eliminar
                </button>
              </span>
            </mat-action-row>
          }
        </mat-expansion-panel>
      }
    </mat-accordion>
  `,
})
export default class SesionesCpsnComponent {
  private readonly servicio = inject(SesionesCpsnService);
  private readonly acuerdos = inject(AcuerdosCpsnService);
  private readonly remisiones = inject(RemisionesSgService);
  private readonly catalogos = inject(CatalogosService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly visor = inject(PdfViewerService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly todos = TODOS;
  protected readonly periodos = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);
  protected readonly estadoRemision = estadoRemision;
  protected readonly tonoSentido = tonoSentido;

  protected readonly periodo = signal<number | null>(null);
  protected readonly listado = rxResource({
    params: () => ({ periodo: this.periodo() }),
    stream: ({ params }) => this.servicio.listar(params.periodo),
  });
  protected readonly sesiones = computed(() =>
    this.listado.hasValue() ? this.listado.value() : []
  );

  protected readonly puedeRegistrar = computed(() => this.auth.tienePermiso('puedeRegistrar'));
  private readonly puedeEliminarConDependencias = computed(() =>
    this.auth.tienePermiso('puedeEliminarConDependencias')
  );

  protected etiqueta(
    catalogo: 'tiposSesion' | 'sentidosCpsn' | 'votaciones',
    codigo: string | null
  ): string {
    return this.catalogos.etiqueta(catalogo, codigo);
  }

  /** Acuerdos que incluye un oficio, p. ej. "Acuerdo Primero, Acuerdo Cuarto". */
  protected ordenesRemitidos(sesion: SesionCpsn, acuerdoIds: number[]): string {
    const ids = new Set(acuerdoIds);
    return (
      sesion.acuerdos
        .filter((acuerdo) => ids.has(acuerdo.id))
        .map((acuerdo) => acuerdo.ordenTexto)
        .join(', ') || '—'
    );
  }

  protected puedeEliminar(sesion: SesionCpsn): boolean {
    return sesion.acuerdos.length === 0 || this.puedeEliminarConDependencias();
  }

  protected motivoSinEliminar(sesion: SesionCpsn): string {
    return this.puedeEliminar(sesion)
      ? ''
      : 'Tiene acuerdos registrados: solo un administrador puede eliminarla';
  }

  protected verPdf(archivoId: number, titulo: string): void {
    this.visor.abrir(archivoId, titulo);
  }

  protected abrirFormulario(sesion: SesionCpsn | null): void {
    this.dialog
      .open<SesionCpsnFormDialogComponent, SesionCpsnFormDialogData, SesionCpsn>(
        SesionCpsnFormDialogComponent,
        {
          data: { sesion },
          width: '680px',
          maxWidth: '95vw',
          maxHeight: '92dvh',
          autoFocus: 'first-tabbable',
        }
      )
      .afterClosed()
      .subscribe((guardada) => {
        if (guardada) {
          this.listado.reload();
        }
      });
  }

  /**
   * Abre el formulario de acuerdo.
   * @param sesion Sesión preseleccionada, o `null` para elegirla (o crearla) en el formulario.
   * @param acuerdo Acuerdo a editar, o `null` para registrar uno nuevo.
   */
  protected abrirAcuerdo(sesion: SesionCpsn | null, acuerdo: AcuerdoCpsn | null): void {
    this.dialog
      .open<AcuerdoCpsnFormDialogComponent, AcuerdoCpsnFormDialogData, AcuerdoCpsn>(
        AcuerdoCpsnFormDialogComponent,
        {
          data: { sesion, acuerdo },
          width: '760px',
          maxWidth: '95vw',
          maxHeight: '92dvh',
          autoFocus: 'first-tabbable',
        }
      )
      .afterClosed()
      .subscribe((guardado) => {
        if (guardado) {
          this.listado.reload();
        }
      });
  }

  /**
   * Abre el formulario de remisión a SG de una sesión.
   * @param sesion Sesión cuyos acuerdos se remiten.
   * @param remision Remisión a editar, o `null` para registrar una nueva.
   */
  protected abrirRemision(sesion: SesionCpsn, remision: RemisionSg | null): void {
    this.dialog
      .open<RemisionSgFormDialogComponent, RemisionSgFormDialogData, RemisionSg>(
        RemisionSgFormDialogComponent,
        {
          data: { sesion, remision },
          width: '680px',
          maxWidth: '95vw',
          maxHeight: '92dvh',
          autoFocus: 'first-tabbable',
        }
      )
      .afterClosed()
      .subscribe((guardada) => {
        if (guardada) {
          this.listado.reload();
        }
      });
  }

  protected async eliminarAcuerdo(sesion: SesionCpsn, acuerdo: AcuerdoCpsn): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar acuerdo',
      mensaje:
        `¿Eliminar el ${acuerdo.ordenTexto} de la sesión ${sesion.numeroCompleto}?` +
        `\n\nSus ${acuerdo.puntos.length} punto(s) volverán a "Pendiente CPSN".` +
        (acuerdo.remision ? `\nTambién saldrá de la remisión ${acuerdo.remision.numeroCompleto}.` : '') +
        '\n\nLa eliminación queda registrada en la auditoría.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (confirmado) {
      this.ejecutar(
        this.acuerdos.eliminar(acuerdo.id),
        `Se eliminó el ${acuerdo.ordenTexto} de la sesión ${sesion.numeroCompleto}.`,
        'No se pudo eliminar el acuerdo.'
      );
    }
  }

  protected async anularRemision(remision: RemisionSg): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Anular remisión',
      mensaje:
        `¿Anular la remisión ${remision.numeroCompleto}?` +
        `\n\nSus ${remision.acuerdoIds.length} acuerdo(s) volverán a "Pendiente remitir a SG".` +
        '\n\nLa anulación queda registrada en la auditoría.',
      textoConfirmar: 'Anular',
      tipo: 'peligro',
    });
    if (confirmado) {
      this.ejecutar(
        this.remisiones.anular(remision.id),
        `Se anuló la remisión ${remision.numeroCompleto}.`,
        'No se pudo anular la remisión.'
      );
    }
  }

  /** Ejecuta una eliminación, avisa el resultado y recarga la bandeja. */
  private ejecutar(peticion: Observable<void>, exito: string, falla: string): void {
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.notifications.success(exito);
        this.listado.reload();
      },
      error: (error: unknown) => {
        if (!esApiError(error)) {
          this.notifications.error(mensajeDeError(error, falla));
        }
      },
    });
  }

  protected async eliminar(sesion: SesionCpsn): Promise<void> {
    const conAcuerdos = sesion.acuerdos.length > 0;
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar sesión',
      mensaje:
        `¿Eliminar la sesión ${sesion.numeroCompleto}?` +
        (conAcuerdos
          ? `\n\nTiene ${sesion.acuerdos.length} acuerdo(s): sus puntos volverán a "Pendiente CPSN".`
          : '') +
        '\n\nLa eliminación queda registrada en la auditoría.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (!confirmado) {
      return;
    }
    this.servicio
      .eliminar(sesion.id, conAcuerdos)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notifications.success(`Se eliminó la sesión ${sesion.numeroCompleto}.`);
          this.listado.reload();
        },
        error: (error: unknown) => {
          if (!esApiError(error)) {
            this.notifications.error(mensajeDeError(error, 'No se pudo eliminar la sesión.'));
          }
        },
      });
  }
}
