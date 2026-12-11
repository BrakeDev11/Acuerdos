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
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { map, Observable } from 'rxjs';
import { AuthService } from '@/app/core/auth/auth.service';
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error.util';
import {
  CpsnAgreement,
  PlenaryAgreement,
  PlenaryAgreementTrace,
  PointSummary,
  sortBySession,
} from '@/app/core/models/acuerdo.model';
import { FileInfo } from '@/app/core/models/archivo.model';
import { Execution } from '@/app/core/models/ejecucion.model';
import { TracePoint } from '@/app/core/models/seguimiento.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { EstadoBadgeComponent } from '@/app/shared/components/status-badge/estado-badge.component';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe, formatearFechaPe } from '@/app/shared/pipes/fecha-pe.pipe';
import {
  AcuerdoCpsnFormDialogComponent,
  AcuerdoCpsnFormDialogData,
} from '../cpsn-sessions/acuerdo-cpsn-form-dialog.component';
import {
  RemisionSgFormDialogComponent,
  RemisionSgFormDialogData,
} from '../cpsn-sessions/remision-sg-form-dialog.component';
import { DocumentosService } from '../data-access/documentos.service';
import { EjecucionesService } from '../data-access/ejecuciones.service';
import { PanelAcuerdosStore } from '../data-access/panel-acuerdos.store';
import { PuntosService } from '../data-access/puntos.service';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import {
  DocumentoFormDialogComponent,
  DocumentoFormDialogData,
} from '../documents/documento-form-dialog.component';
import {
  EjecucionFormDialogComponent,
  EjecucionFormDialogData,
} from '../execution/ejecucion-form-dialog.component';
import {
  AcuerdoPlenoFormDialogComponent,
  AcuerdoPlenoFormDialogData,
} from '../plenary-sessions/acuerdo-pleno-form-dialog.component';
import {
  AccionesTraza,
  accionesTraza,
  chipSentidoCpsn,
  chipSentidoPleno,
  esSinVoto,
  tonoRuta,
  VOTACION_SIN_MOSTRAR,
} from '../presentacion.util';

/** Datos del panel: el punto y, si se abrió desde la tabla, su fila (se muestra mientras carga). */
export type TrazaDrawerData = {
  puntoId: string;
  fila: TracePoint | null;
};

/** Acuerdo CPSN preparado para la vista. */
type AcuerdoCpsnVista = {
  acuerdo: CpsnAgreement;
  /** Es el acuerdo que hoy rige el punto (los demás son diferidos u observados anteriores). */
  vigente: boolean;
  /** Puntos de otros documentos o del mismo documento resueltos en el mismo acuerdo. */
  otrosPuntos: PointSummary[];
};

/**
 * Panel lateral de trazabilidad de un punto, como el del prototipo: cabecera con el código y el
 * estado, y tarjetas numeradas para el documento, la CPSN, el Pleno y la ejecución
 * (especificación §6.3).
 *
 * Muestra la fila de la tabla al instante y, al llegar `GET /points/{id}/trace`, la reemplaza por
 * el resumen y el historial completo de acuerdos, de modo que también funciona con el enlace
 * `?punto=`.
 */
@Component({
  selector: 'jnj-traza-drawer',
  imports: [
    EstadoBadgeComponent,
    EtiquetaCatalogoPipe,
    FechaPePipe,
    MatButton,
    MatDialogClose,
    MatIcon,
    MatIconButton,
    MatProgressBar,
    MatTooltip,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full flex-col' },
  template: `
    <!-- Cabecera azul marino del prototipo -->
    <header class="jnj-traza-cabecera">
      <div class="min-w-0 flex-auto">
        <div class="flex flex-wrap items-center gap-2">
          <span class="jnj-traza-codigo">
            @if (fila(); as f) {
              {{ f.documentNumber }} · {{ f.pointLabel }}
            } @else {
              Punto {{ data.puntoId }}
            }
          </span>
          @if (fila(); as f) {
            <jnj-estado-badge [estadoDetalle]="f.statusDetail" />
          }
        </div>
        @if (fila(); as f) {
          <h2 class="leading-snug mt-1.5 text-[15px] font-semibold">{{ f.description }}</h2>
          <p class="mt-0.5 text-xs text-slate-300">
            {{ f.topic }} · {{ f.call || 'Sin convocatoria' }}
          </p>
        } @else {
          <h2 class="mt-1.5 text-[15px] font-semibold">Trazabilidad del punto</h2>
        }
      </div>
      <button
        matIconButton
        type="button"
        class="jnj-traza-cerrar"
        aria-label="Cerrar panel"
        mat-dialog-close
      >
        <mat-icon svgIcon="x" />
      </button>
    </header>

    @if (traza.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando trazabilidad"
      />
    }

    <div class="jnj-traza-cuerpo">
      @if (traza.error()) {
        <p
          class="jnj-vacio"
          role="alert"
        >
          No se pudo cargar el historial completo del punto.
        </p>
      }

      @if (fila(); as f) {
        <!-- 1. Documento de la DSN -->
        <section class="jnj-traza-bloque">
          <div class="jnj-traza-bloque-cabecera">
            <h3 class="jnj-traza-titulo">
              <span
                class="jnj-traza-numero"
                data-tono="NAVY"
                >1</span
              >
              Documento de la DSN
            </h3>
            <span class="flex items-center gap-1 text-xs text-slate-500">
              {{ f.documentDate | jnjFecha }}
              @if (puedeRegistrar()) {
                <button
                  matIconButton
                  type="button"
                  class="jnj-traza-editar"
                  aria-label="Editar documento"
                  matTooltip="Editar documento"
                  [disabled]="abriendo()"
                  (click)="editarDocumento()"
                >
                  <mat-icon svgIcon="pencil" />
                </button>
              }
            </span>
          </div>
          <p class="text-[13px] font-semibold">{{ f.documentNumber }}</p>
          @if (documento(); as doc) {
            <p class="mt-1 text-[13px] text-slate-600">{{ doc.subject }}</p>
            @if (doc.reference) {
              <p class="mt-1 text-xs text-slate-400">Ref.: {{ doc.reference }}</p>
            }
          }
          @if (documento()?.file; as archivo) {
            <button
              matButton="tonal"
              type="button"
              class="jnj-traza-pdf mt-2.5"
              (click)="verPdf(archivo)"
            >
              <mat-icon
                class="text-red-600"
                svgIcon="file-text"
              />
              {{ archivo.originalName }}
            </button>
          }
        </section>

        <!-- 2. CPSN y remisión a SG -->
        <section class="jnj-traza-bloque">
          <h3 class="jnj-traza-titulo mb-2.5">
            <span
              class="jnj-traza-numero"
              data-tono="AZUL"
              >2</span
            >
            Comisión Permanente - CPSN (3 Miembros)
          </h3>
          @if (acuerdosCpsn(); as acuerdos) {
            <div class="flex flex-col gap-3">
              @for (item of acuerdos; track item.acuerdo.id) {
                <div
                  class="jnj-acuerdo"
                  [class.jnj-acuerdo-anterior]="!item.vigente"
                >
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[13px] font-bold">
                      {{ item.acuerdo.orderText }} - Sesión {{ item.acuerdo.sessionNumber }} ({{
                        item.acuerdo.sessionDate | jnjFecha
                      }})
                      @if (acuerdos.length > 1) {
                        <span class="jnj-acuerdo-marca">{{
                          item.vigente ? 'Vigente' : 'Anterior'
                        }}</span>
                      }
                    </span>
                    @let chip = chipSentidoCpsn(item.acuerdo.outcome);
                    <span class="flex items-center gap-1">
                      <span
                        class="jnj-chip text-[11px]!"
                        [attr.data-tono]="chip.tono"
                      >
                        {{ item.acuerdo.outcome | jnjEtiqueta: 'cpsnOutcomes' }}
                        @if (item.acuerdo.vote && !esSinVoto(item.acuerdo.outcome)) {
                          por {{ item.acuerdo.vote | jnjEtiqueta: 'cpsnVotes' }}
                        }
                      </span>
                      @if (puedeRegistrar()) {
                        <button
                          matIconButton
                          type="button"
                          class="jnj-traza-editar"
                          aria-label="Editar acuerdo CPSN"
                          matTooltip="Editar acuerdo"
                          (click)="editarAcuerdoCpsn(item.acuerdo)"
                        >
                          <mat-icon svgIcon="pencil" />
                        </button>
                      }
                    </span>
                  </div>
                  @if (item.acuerdo.voteDetail) {
                    <span class="text-xs text-slate-500">{{ item.acuerdo.voteDetail }}</span>
                  }
                  <p class="jnj-traza-texto">{{ item.acuerdo.text }}</p>
                  @if (item.acuerdo.routeLabel && !esSinVoto(item.acuerdo.outcome)) {
                    <span
                      class="jnj-chip self-start text-xs!"
                      data-forma="recta"
                      [attr.data-tono]="tonoRutaCodigo(item.acuerdo.routeCode)"
                      >Ruta: {{ item.acuerdo.routeLabel }}</span
                    >
                  }
                  @if (item.otrosPuntos.length) {
                    <span class="text-xs text-slate-500">
                      También resuelve:
                      @for (p of item.otrosPuntos; track p.pointId; let ultimo = $last) {
                        {{ p.documentNumber }} ({{ p.pointLabel }}){{ ultimo ? '' : ';' }}
                      }
                    </span>
                  }
                  @if (item.acuerdo.sgReferral; as remision) {
                    <div class="jnj-traza-separador text-xs text-slate-600">
                      <mat-icon
                        class="size-3.5 text-jnj-teal"
                        svgIcon="send"
                      />
                      Remitido a SG con <strong>{{ remision.fullNumber }}</strong> ({{
                        remision.referralDate | jnjFecha
                      }})
                    </div>
                  }
                </div>
              } @empty {
                <p
                  class="jnj-traza-aviso"
                  data-tono="ROJO"
                >
                  Este punto aún no ha sido votado en sesión de la CPSN.
                </p>
              }
              @if (!hayRemision() && vigenteCpsn()) {
                @if (requiereRemision()) {
                  <p class="text-xs font-medium text-amber-700">
                    Pendiente de remitir: aún no se registra el oficio de remisión a Secretaría
                    General.
                  </p>
                } @else {
                  <p class="text-xs text-slate-500">No requiere remisión a Secretaría General.</p>
                }
              }
              @if (acciones().registrarCpsn || acciones().registrarRemision) {
                <div class="jnj-traza-acciones">
                  @if (acciones().registrarCpsn) {
                    <button
                      matButton="filled"
                      type="button"
                      (click)="registrarCpsn()"
                    >
                      <mat-icon svgIcon="plus" />
                      Registrar en CPSN
                    </button>
                  }
                  @if (acciones().registrarRemision) {
                    <button
                      matButton="filled"
                      type="button"
                      class="jnj-boton-rojo"
                      [disabled]="abriendo()"
                      (click)="registrarRemision()"
                    >
                      <mat-icon svgIcon="send" />
                      Registrar Oficio SG
                    </button>
                  }
                </div>
              }
            </div>
          } @else if (f.cpsnSessionNumber) {
            <p class="text-[13px] font-bold">
              {{ f.cpsnAgreementOrder }} - Sesión {{ f.cpsnSessionNumber }} ({{
                f.cpsnSessionDate | jnjFecha
              }})
            </p>
            <p class="text-[13px]">
              {{ f.cpsnOutcome | jnjEtiqueta: 'cpsnOutcomes' }}
              @if (f.cpsnVote) {
                por {{ f.cpsnVote | jnjEtiqueta: 'cpsnVotes' }}
              }
            </p>
            @if (f.routeLabel) {
              <p class="text-xs text-slate-500">Ruta: {{ f.routeLabel }}</p>
            }
            @if (f.sgReferralNumber) {
              <p class="text-xs text-slate-600">
                Remitido a SG con <strong>{{ f.sgReferralNumber }}</strong> ({{
                  f.sgReferralDate | jnjFecha
                }})
              </p>
            }
          } @else {
            <p
              class="jnj-traza-aviso"
              data-tono="ROJO"
            >
              Este punto aún no ha sido votado en sesión de la CPSN.
            </p>
          }
        </section>

        <!-- 3. Pleno y notificación de SG -->
        <section class="jnj-traza-bloque">
          <h3 class="jnj-traza-titulo mb-2.5">
            <span
              class="jnj-traza-numero"
              data-tono="TEAL"
              >3</span
            >
            Pleno de la Junta (7 Miembros) y Notificación SG
          </h3>
          @if (acuerdosPleno(); as acuerdos) {
            <div class="flex flex-col gap-3">
              @for (item of acuerdos; track item.agreement.id) {
                <div class="jnj-acuerdo">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-[13px] font-bold">
                      Sesión {{ item.agreement.sessionNumber }} ({{
                        item.agreement.sessionDate | jnjFecha
                      }}) · {{ item.agreement.orderText }}
                    </span>
                    @let chip = chipSentidoPleno(item.agreement.outcome);
                    <span class="flex items-center gap-1">
                      <span
                        class="jnj-chip text-[11px]!"
                        [attr.data-tono]="chip.tono"
                      >
                        {{ item.agreement.outcome | jnjEtiqueta: 'plenaryOutcomes' }}
                        @if (item.agreement.vote && item.agreement.vote !== votacionSinMostrar) {
                          · {{ item.agreement.vote | jnjEtiqueta: 'plenaryVotes' }}
                        }
                      </span>
                      @if (puedeRegistrar()) {
                        <button
                          matIconButton
                          type="button"
                          class="jnj-traza-editar"
                          aria-label="Editar acuerdo del Pleno"
                          matTooltip="Editar acuerdo"
                          (click)="editarAcuerdoPleno(item.agreement)"
                        >
                          <mat-icon svgIcon="pencil" />
                        </button>
                      }
                    </span>
                  </div>
                  <p class="jnj-traza-texto">{{ item.agreement.text }}</p>
                  <div class="flex flex-wrap items-center gap-2">
                    @if (item.minutesFile; as acta) {
                      <button
                        matButton="tonal"
                        type="button"
                        class="jnj-traza-pdf"
                        (click)="verPdf(acta)"
                      >
                        <mat-icon
                          class="text-red-600"
                          svgIcon="file-text"
                        />
                        Acta de la sesión
                      </button>
                    }
                    @for (m of item.memos; track m.id) {
                      @if (m.file; as archivo) {
                        <button
                          matButton="outlined"
                          type="button"
                          class="jnj-traza-memo"
                          [title]="m.description ?? ''"
                          (click)="verPdf(archivo)"
                        >
                          <mat-icon svgIcon="mail" />
                          {{ m.number }}
                        </button>
                      } @else {
                        <span
                          class="jnj-chip"
                          data-tono="BLANCO"
                        >
                          <mat-icon
                            class="size-3"
                            svgIcon="mail"
                          />
                          {{ m.number }} · {{ m.memoDate | jnjFecha }}
                        </span>
                      }
                    }
                  </div>
                </div>
              } @empty {
                @if (plenoNoAplica()) {
                  <p class="jnj-traza-aviso">
                    <mat-icon
                      class="size-3.5 text-slate-400"
                      svgIcon="ban"
                    />
                    No aplica: la ruta no pasa por el Pleno.
                  </p>
                } @else if (esperaCpsn()) {
                  <p class="text-[13px] text-slate-400">En espera de decisión de la CPSN.</p>
                } @else {
                  <p
                    class="jnj-traza-aviso"
                    data-tono="AMBAR"
                  >
                    Sin acuerdo del Pleno: pendiente de votación en Sesión Plenaria de la JNJ.
                  </p>
                }
              }
              @if (acciones().registrarPleno) {
                <div class="jnj-traza-acciones">
                  <button
                    matButton="filled"
                    type="button"
                    class="jnj-boton-teal"
                    (click)="registrarPleno()"
                  >
                    <mat-icon svgIcon="plus" />
                    Registrar en Pleno
                  </button>
                </div>
              }
            </div>
          } @else if (f.plenarySessionNumber) {
            <p class="text-[13px] font-bold">Sesión {{ f.plenarySessionNumber }}</p>
            <p class="text-[13px]">{{ f.plenaryOutcome | jnjEtiqueta: 'plenaryOutcomes' }}</p>
            @if (f.memoNumber) {
              <p class="text-xs text-slate-500">Memorando: {{ f.memoNumber }}</p>
            }
          } @else {
            <p class="text-[13px] text-slate-400">Sin acuerdo del Pleno</p>
          }
        </section>

        <!-- 4. Ejecución e implementación -->
        <section class="jnj-traza-bloque">
          <h3 class="jnj-traza-titulo mb-2.5">
            <span
              class="jnj-traza-numero"
              data-tono="VERDE"
              >4</span
            >
            Ejecución e Implementación
          </h3>
          @if (ejecuciones(); as lista) {
            <div class="flex flex-col gap-2.5">
              @for (e of lista; track e.id) {
                <div class="jnj-traza-ejecucion">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[13px] font-semibold">
                      {{ e.issuedDocument || 'Acción DSN' }} · {{ e.executionDate | jnjFecha }}
                    </span>
                    <span class="flex items-center gap-1">
                      <span
                        class="jnj-chip text-[11px]!"
                        [attr.data-tono]="e.status === 'IMPLEMENTED' ? 'VERDE' : 'AMBAR'"
                      >
                        {{ e.status | jnjEtiqueta: 'executionStatuses' }}
                      </span>
                      @if (puedeRegistrar()) {
                        <button
                          matIconButton
                          type="button"
                          class="jnj-traza-editar"
                          aria-label="Editar registro de ejecución"
                          matTooltip="Editar"
                          (click)="registrarEjecucion(e)"
                        >
                          <mat-icon svgIcon="pencil" />
                        </button>
                        <button
                          matIconButton
                          type="button"
                          class="jnj-traza-editar"
                          aria-label="Eliminar registro de ejecución"
                          matTooltip="Eliminar"
                          (click)="eliminarEjecucion(e)"
                        >
                          <mat-icon
                            class="text-red-600"
                            svgIcon="trash-2"
                          />
                        </button>
                      }
                    </span>
                  </div>
                  <span class="text-xs text-slate-500">{{ e.origin }}</span>
                  @if (e.description) {
                    <p class="text-[13px] text-slate-600">{{ e.description }}</p>
                  }
                  <p class="text-[13px]"><strong>Acción:</strong> {{ e.actionTaken }}</p>
                  <div class="flex flex-wrap gap-2 pt-1">
                    @if (e.issuedFile; as archivo) {
                      <button
                        matButton="outlined"
                        type="button"
                        class="jnj-boton-blanco"
                        (click)="verPdf(archivo)"
                      >
                        <mat-icon
                          class="text-red-600"
                          svgIcon="file-text"
                        />
                        Ver documento emitido
                      </button>
                    }
                    @if (e.supportFile; as archivo) {
                      <button
                        matButton="outlined"
                        type="button"
                        class="jnj-boton-blanco"
                        (click)="verPdf(archivo)"
                      >
                        <mat-icon svgIcon="paperclip" />
                        Ver sustento
                      </button>
                    }
                    @if (!e.issuedFile && !e.supportFile) {
                      <span class="text-xs text-slate-400 italic"
                        >Ejecución directa sin documento adjunto adicional.</span
                      >
                    }
                  </div>
                </div>
              } @empty {
                @if (f.stage === 'CLOSED_ACKNOWLEDGED') {
                  <p class="text-[13px] text-slate-400">
                    No requiere acciones de implementación posterior.
                  </p>
                } @else if (ejecucionHabilitada()) {
                  <p class="jnj-traza-sin-ejecucion">
                    Aprobado, pero aún no se registran acciones ni documentos de implementación.
                  </p>
                } @else {
                  <p class="text-[13px] text-slate-400">
                    Se habilitará una vez aprobado en las instancias correspondientes.
                  </p>
                }
              }
              @if (acciones().registrarEjecucion) {
                <div class="jnj-traza-acciones">
                  <button
                    matButton="filled"
                    type="button"
                    class="jnj-boton-verde"
                    (click)="registrarEjecucion()"
                  >
                    <mat-icon svgIcon="plus" />
                    Registrar Acción
                  </button>
                </div>
              }
            </div>
          } @else if (f.executionCount > 0) {
            <p class="text-[13px]">
              {{ f.executionCount }}
              {{ f.executionCount === 1 ? 'acción registrada' : 'acciones registradas' }}
            </p>
            @if (f.lastAction) {
              <p class="text-xs text-slate-500">Última: {{ f.lastAction }}</p>
            }
          } @else {
            <p class="text-[13px] text-slate-400">Sin ejecuciones</p>
          }
        </section>

        <!-- Observaciones -->
        @if (f.observations) {
          <section class="jnj-traza-observaciones">
            <p class="mb-1 flex items-center gap-1 text-xs font-semibold tracking-wide uppercase">
              <mat-icon
                class="size-3.5 text-jnj-azul"
                svgIcon="file-text"
              />
              Observaciones / Notas de seguimiento
            </p>
            <p class="leading-relaxed">{{ f.observations }}</p>
          </section>
        }
      }
    </div>

    <footer class="jnj-traza-pie">
      <span class="text-xs text-slate-400"
        >Haga clic en cualquier etapa pendiente para actualizar el flujo.</span
      >
      <button
        type="button"
        class="jnj-boton-gris"
        mat-dialog-close
      >
        Cerrar
      </button>
    </footer>
  `,
})
export class TrazaDrawerComponent {
  protected readonly data = inject<TrazaDrawerData>(MAT_DIALOG_DATA);
  private readonly puntos = inject(PuntosService);
  private readonly visor = inject(PdfViewerService);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly documentos = inject(DocumentosService);
  private readonly sesionesCpsn = inject(SesionesCpsnService);
  private readonly ejecucionesServicio = inject(EjecucionesService);
  private readonly catalogos = inject(CatalogosService);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly chipSentidoCpsn = chipSentidoCpsn;
  protected readonly chipSentidoPleno = chipSentidoPleno;
  protected readonly esSinVoto = esSinVoto;
  protected readonly votacionSinMostrar = VOTACION_SIN_MOSTRAR;

  protected readonly traza = rxResource({
    params: () => ({ puntoId: this.data.puntoId }),
    stream: ({ params }) => this.puntos.traza(params.puntoId),
  });

  private readonly valor = computed(() => (this.traza.hasValue() ? this.traza.value() : null));

  protected readonly resumen = computed(() => this.valor()?.summary ?? null);
  protected readonly documento = computed(() => this.valor()?.document ?? null);
  /** Resumen de la API si ya llegó; si no, la fila de la tabla. */
  protected readonly fila = computed<TracePoint | null>(() => this.resumen() ?? this.data.fila);

  /** Acuerdos CPSN en orden cronológico; `null` mientras la traza no ha llegado. */
  protected readonly acuerdosCpsn = computed<AcuerdoCpsnVista[] | null>(() => {
    const traza = this.valor();
    if (!traza) {
      return null;
    }
    const vigenteId = traza.summary.cpsnAgreementId;
    return sortBySession(traza.cpsnAgreements).map((acuerdo) => ({
      acuerdo,
      vigente: acuerdo.id === vigenteId,
      otrosPuntos: acuerdo.points.filter((p) => p.pointId !== this.data.puntoId),
    }));
  });

  /** Acuerdos del Pleno en orden cronológico; `null` mientras la traza no ha llegado. */
  protected readonly acuerdosPleno = computed<PlenaryAgreementTrace[] | null>(() => {
    const traza = this.valor();
    if (!traza) {
      return null;
    }
    return [...traza.plenaryAgreements].sort(
      (a, b) =>
        a.agreement.sessionDate.localeCompare(b.agreement.sessionDate) ||
        a.agreement.order - b.agreement.order
    );
  });

  /** Ejecuciones en orden cronológico; `null` mientras la traza no ha llegado. */
  protected readonly ejecuciones = computed<Execution[] | null>(() => {
    const traza = this.valor();
    if (!traza) {
      return null;
    }
    return [...traza.executions].sort(
      (a, b) =>
        a.executionDate.localeCompare(b.executionDate) || a.createdAt.localeCompare(b.createdAt)
    );
  });

  /** Acuerdo CPSN que hoy rige el punto. */
  protected readonly vigenteCpsn = computed(
    () => this.acuerdosCpsn()?.find((item) => item.vigente)?.acuerdo ?? null
  );
  /** La ruta del acuerdo vigente no pasa por el Pleno (según la bandera del catálogo de rutas). */
  protected readonly plenoNoAplica = computed(() => {
    const ruta = this.catalogos.ruta(this.vigenteCpsn()?.routeCode);
    return !!ruta && !ruta.requiresPlenary;
  });

  /** Sin acuerdo CPSN vigente, o el vigente fue diferido u observado: el Pleno aún no interviene. */
  protected readonly esperaCpsn = computed(() => {
    const vigente = this.vigenteCpsn();
    return !vigente || esSinVoto(vigente.outcome);
  });

  protected readonly hayRemision = computed(
    () => this.acuerdosCpsn()?.some((item) => item.acuerdo.sgReferral !== null) ?? false
  );
  /** El acuerdo vigente exige remitir a SG. */
  protected readonly requiereRemision = computed(
    () =>
      this.acuerdosCpsn()?.some((item) => item.vigente && item.acuerdo.requiresReferral) ?? false
  );

  /**
   * Abre un PDF de la traza en el visor, con el número del documento DSN como referencia.
   * @param archivo Archivo adjunto.
   */
  protected verPdf(archivo: FileInfo): void {
    this.visor.abrir(
      archivo.id,
      this.resumen()?.documentNumber ?? 'Documento DSN',
      archivo.originalName
    );
  }

  /** Tono del chip de la ruta según las banderas del catálogo. */
  protected tonoRutaCodigo(codigo: string | null) {
    return tonoRuta(this.catalogos.ruta(codigo));
  }

  // ── Acciones de registro (solo R/A; la seguridad real la aplica el backend) ──

  protected readonly puedeRegistrar = computed(() => this.auth.tienePermiso('canRegister'));
  /** Etapa pendiente que se ofrece registrar, según el estado calculado por el backend. */
  protected readonly acciones = computed<AccionesTraza>(() => {
    const resumen = this.resumen();
    return resumen && this.puedeRegistrar()
      ? accionesTraza(resumen)
      : {
          registrarCpsn: false,
          registrarRemision: false,
          registrarPleno: false,
          registrarEjecucion: false,
        };
  });

  /**
   * La ruta exige ejecución y, si pasa por el Pleno, este la aprobó (BR-SSA-EJE-001). No depende
   * del rol: el Lector también ve si la etapa está habilitada.
   */
  protected readonly ejecucionHabilitada = computed(() => {
    const resumen = this.resumen();
    return resumen ? accionesTraza(resumen).registrarEjecucion : false;
  });
  /** Formulario que se está preparando (pide datos al backend antes de abrirse). */
  protected readonly abriendo = signal(false);

  /** Pide el documento DSN del punto y abre su formulario de edición. */
  protected editarDocumento(): void {
    const documentoId = this.resumen()?.documentId;
    if (!documentoId) {
      return;
    }
    this.preparar(this.documentos.obtener(documentoId), (documento) =>
      this.abrir<DocumentoFormDialogComponent, DocumentoFormDialogData>(
        DocumentoFormDialogComponent,
        { documento },
        '672px'
      )
    );
  }

  /** Abre el formulario de acuerdo de la CPSN con este punto ya marcado. */
  protected registrarCpsn(): void {
    this.abrir<AcuerdoCpsnFormDialogComponent, AcuerdoCpsnFormDialogData>(
      AcuerdoCpsnFormDialogComponent,
      { sesion: null, acuerdo: null, puntoId: this.data.puntoId },
      '760px'
    );
  }

  /**
   * Abre el formulario para editar un acuerdo de la CPSN del punto.
   * @param acuerdo Acuerdo a editar.
   */
  protected editarAcuerdoCpsn(acuerdo: CpsnAgreement): void {
    this.abrir<AcuerdoCpsnFormDialogComponent, AcuerdoCpsnFormDialogData>(
      AcuerdoCpsnFormDialogComponent,
      { sesion: null, acuerdo },
      '760px'
    );
  }

  /** Abre la remisión a SG de la sesión del acuerdo vigente (se pide la sesión completa). */
  protected registrarRemision(): void {
    const sesionId = this.vigenteCpsn()?.sessionId;
    if (!sesionId) {
      return;
    }
    this.preparar(
      this.sesionesCpsn
        .listar(null)
        .pipe(map((sesiones) => sesiones.find((s) => s.id === sesionId))),
      (sesion) => {
        if (!sesion) {
          this.notifications.error('No se encontró la sesión CPSN del acuerdo.');
          return;
        }
        this.abrir<RemisionSgFormDialogComponent, RemisionSgFormDialogData>(
          RemisionSgFormDialogComponent,
          { sesion, remision: null },
          '680px'
        );
      }
    );
  }

  /** Abre el formulario de acuerdo del Pleno con este punto ya marcado. */
  protected registrarPleno(): void {
    this.abrir<AcuerdoPlenoFormDialogComponent, AcuerdoPlenoFormDialogData>(
      AcuerdoPlenoFormDialogComponent,
      { sesion: null, acuerdo: null, puntoId: this.data.puntoId },
      '720px'
    );
  }

  /**
   * Abre el formulario para editar un acuerdo del Pleno del punto.
   * @param acuerdo Acuerdo a editar.
   */
  protected editarAcuerdoPleno(acuerdo: PlenaryAgreement): void {
    this.abrir<AcuerdoPlenoFormDialogComponent, AcuerdoPlenoFormDialogData>(
      AcuerdoPlenoFormDialogComponent,
      { sesion: null, acuerdo },
      '720px'
    );
  }

  /**
   * Abre el formulario de ejecución del punto.
   * @param ejecucion Registro a editar, o `null` para registrar uno nuevo.
   */
  protected registrarEjecucion(ejecucion: Execution | null = null): void {
    const fila = this.fila();
    if (!fila) {
      return;
    }
    this.abrir<EjecucionFormDialogComponent, EjecucionFormDialogData>(
      EjecucionFormDialogComponent,
      {
        punto: {
          pointId: fila.pointId,
          documentNumber: fila.documentNumber,
          pointLabel: fila.pointLabel,
          description: fila.description,
        },
        ejecucion,
      },
      '640px'
    );
  }

  /**
   * Elimina un registro de ejecución tras confirmar.
   * @param ejecucion Registro a eliminar.
   */
  protected async eliminarEjecucion(ejecucion: Execution): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar registro de ejecución',
      mensaje:
        `¿Eliminar la acción del ${this.catalogos.etiqueta('executionStatuses', ejecucion.status)} ` +
        `registrada el ${formatearFechaPe(ejecucion.executionDate)}?\n\nLa eliminación queda registrada en la auditoría.`,
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (!confirmado) {
      return;
    }
    this.ejecucionesServicio
      .eliminar(ejecucion.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.notifications.success('Registro de ejecución eliminado.');
          this.trasGuardar();
        },
        error: (error: unknown) => {
          if (!esApiError(error)) {
            this.notifications.error(mensajeDeError(error, 'No se pudo eliminar la ejecución.'));
          }
        },
      });
  }

  /** Pide al backend lo que necesita un formulario y luego lo abre. */
  private preparar<T>(peticion: Observable<T>, alLlegar: (valor: T) => void): void {
    this.abriendo.set(true);
    peticion.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (valor) => {
        this.abriendo.set(false);
        alLlegar(valor);
      },
      // El interceptor ya avisó el error.
      error: () => this.abriendo.set(false),
    });
  }

  /** Abre un formulario sobre el panel y, si se guardó, recarga la traza y el panel. */
  private abrir<C, D>(componente: ComponentType<C>, data: D, ancho: string): void {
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
          this.trasGuardar();
        }
      });
  }

  /** Vuelve a pedir la traza y actualiza matriz, KPI y contadores. */
  private trasGuardar(): void {
    this.traza.reload();
    this.panel.refrescar();
  }
}
