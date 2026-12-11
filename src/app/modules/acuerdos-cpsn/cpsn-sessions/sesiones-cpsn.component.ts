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
import { CatalogosService } from '@/app/core/catalogs/catalogos.service';
import { esApiError, mensajeDeError } from '@/app/core/http/api-error.util';
import { CpsnAgreement } from '@/app/core/models/acuerdo.model';
import { FileInfo } from '@/app/core/models/archivo.model';
import { CpsnSession, SgReferral } from '@/app/core/models/sesion-cpsn.model';
import { NotificationService } from '@/app/core/notifications/notification.service';
import { ConfirmService } from '@/app/shared/components/confirm-dialog/confirm.service';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { AcuerdosCpsnService } from '../data-access/acuerdos-cpsn.service';
import { PanelAcuerdosStore, periodosDisponibles } from '../data-access/panel-acuerdos.store';
import { RemisionesSgService } from '../data-access/remisiones-sg.service';
import { SesionesCpsnService } from '../data-access/sesiones-cpsn.service';
import { esSinVoto, TonoChip, tonoRuta } from '../presentacion.util';
import {
  PapeleraSesionesDialogComponent,
  PapeleraSesionesDialogData,
} from '../trash/papelera-sesiones-dialog.component';
import { confirmacionPapelera, motivoConVinculos } from '../trash/papelera.util';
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
import { acuerdosPendientesPleno, estadoRemision } from './sesiones-cpsn-bandeja.util';

const TODOS = 'TODOS';

/**
 * Sesiones de la CPSN como el prototipo: aviso de acuerdos pendientes del Pleno y una tarjeta por
 * sesión con el estado del acta, sus acuerdos en tabla y sus remisiones a SG (especificación §6.3).
 */
@Component({
  selector: 'jnj-sesiones-cpsn',
  imports: [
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
      title="Sesiones de la Comisión Permanente (3 Miembros)"
      subtitle="Una sesión puede abordar varios documentos o puntos. Desde cada sesión registre los acuerdos, el estado del acta y el oficio de remisión a Secretaría General."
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
          matButton="outlined"
          type="button"
          class="jnj-boton-blanco"
          title="Registra un acuerdo eligiendo la sesión (o creándola) en el formulario"
          (click)="abrirAcuerdo(null, null)"
        >
          <mat-icon
            class="jnj-boton-icono-azul"
            svgIcon="gavel"
          />
          Registrar Acuerdo
        </button>
        <button
          matButton="filled"
          type="button"
          (click)="abrirFormulario(null)"
        >
          <mat-icon svgIcon="plus" />
          Nueva Sesión CPSN
        </button>
      }
    </jnj-page-header>

    <!-- Aviso: acuerdos de la CPSN pendientes de evaluación por el Pleno (informativo) -->
    @if (listado.hasValue()) {
      @if (pendientesPleno().length) {
        <div
          class="jnj-aviso-pendientes"
          role="status"
        >
          <p class="flex items-center gap-1.5 text-[13px] font-semibold">
            <mat-icon
              class="size-4 text-amber-600"
              svgIcon="triangle-alert"
            />
            {{ pendientesPleno().length }} acuerdo(s) de la CPSN están pendientes de evaluación por
            el Pleno de la JNJ:
          </p>
          <ul>
            @for (item of pendientesPleno(); track item.acuerdo.id) {
              <li>
                <strong>Sesión {{ item.sesion.fullNumber }}</strong> - Falta
                <span
                  class="jnj-chip text-[11px]!"
                  data-tono="AMBAR"
                  >{{ item.acuerdo.orderText }}</span
                >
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
          Todos los acuerdos remitidos por la CPSN ya cuentan con pronunciamiento del Pleno.
        </div>
      }
    }

    @if (listado.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando sesiones"
      />
    }

    @if (listado.error()) {
      <div
        class="jnj-vacio"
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
      <div class="jnj-vacio text-[13px]">No hay sesiones CPSN registradas.</div>
    }

    <div class="flex flex-col gap-4">
      @for (sesion of sesiones(); track sesion.id) {
        @let remision = estadoRemision(sesion);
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
                  >{{ etiqueta('sessionTypes', sesion.sessionType) }}</span
                >
                <span class="flex items-center gap-1 text-[13px] text-slate-600">
                  <mat-icon
                    class="size-3.5"
                    svgIcon="calendar"
                  />
                  {{ sesion.sessionDate | jnjFecha }}
                </span>
              </div>
              <div class="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span>
                  Acta firmada:
                  <strong [class]="sesion.minutesSigned ? 'text-emerald-700' : 'text-amber-700'">
                    {{
                      sesion.minutesSigned
                        ? 'Sí (' + (sesion.minutesSignedDate | jnjFecha) + ')'
                        : 'Pendiente'
                    }}
                  </strong>
                </span>
                <span>
                  Recibida en DSN:
                  <strong [class]="sesion.minutesReceived ? 'text-emerald-700' : 'text-amber-700'">
                    {{
                      sesion.minutesReceived
                        ? 'Sí (' + (sesion.minutesReceivedDate | jnjFecha) + ')'
                        : 'Pendiente'
                    }}
                  </strong>
                </span>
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
                    Ver acta
                  </button>
                }
              </div>
            </div>

            @if (puedeRegistrar()) {
              <div class="flex shrink-0 flex-wrap items-center gap-2">
                <button
                  matButton="outlined"
                  type="button"
                  class="jnj-boton-blanco"
                  (click)="abrirFormulario(sesion)"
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
                @switch (remision.tono) {
                  @case ('ROJO') {
                    <button
                      matButton="filled"
                      type="button"
                      class="jnj-boton-rojo"
                      [attr.aria-label]="'Envío a SG: ' + remision.texto"
                      [matTooltip]="remision.texto"
                      (click)="abrirRemision(sesion, null)"
                    >
                      <mat-icon svgIcon="send" />
                      Envío a SG
                    </button>
                  }
                  @case ('VERDE') {
                    <!-- Ya remitido: solo indica el estado; el oficio se edita en su fila -->
                    <span
                      class="jnj-estado-remitido"
                      [matTooltip]="textoRemision(remision.tono)"
                    >
                      <mat-icon
                        class="size-4"
                        svgIcon="check-check"
                      />
                      Remitido a SG
                    </span>
                  }
                }
                <button
                  matButton="filled"
                  type="button"
                  (click)="abrirAcuerdo(sesion, null)"
                >
                  <mat-icon svgIcon="plus" />
                  Agregar Acuerdo
                </button>
              </div>
            }
          </header>

          <!-- Acuerdos de la sesión -->
          <div class="overflow-x-auto">
            <table class="jnj-tabla-sesion">
              <thead>
                <tr>
                  <th class="w-[14%]">Acuerdo</th>
                  <th class="w-[24%]">Documento(s) DSN vinculados</th>
                  <th class="w-[38%]">Síntesis del acuerdo y votación</th>
                  <th class="w-[16%]">Ruta / Destino</th>
                  <th class="w-[8%] text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                @for (acuerdo of sesion.agreements; track acuerdo.id) {
                  <tr>
                    <td class="font-semibold text-jnj-titulo">{{ acuerdo.orderText }}</td>
                    <td>
                      @for (punto of acuerdo.points; track punto.pointId; let ultimo = $last) {
                        <div class="leading-tight">
                          <span class="font-semibold text-jnj-titulo">{{
                            punto.documentNumber
                          }}</span>
                          <span class="block text-xs text-slate-500">({{ punto.pointLabel }})</span>
                        </div>
                        @if (!ultimo) {
                          <div class="my-1 border-t border-slate-100"></div>
                        }
                      } @empty {
                        -
                      }
                    </td>
                    <td>
                      <div class="mb-1 flex flex-wrap items-center gap-1.5">
                        <span
                          class="jnj-chip text-[11px]!"
                          [attr.data-tono]="tonoSentidoSesion(acuerdo.outcome)"
                        >
                          {{ textoSentido(acuerdo) }}
                        </span>
                        @if (acuerdo.voteDetail) {
                          <span class="text-xs text-slate-500">{{ acuerdo.voteDetail }}</span>
                        }
                      </div>
                      <p class="leading-relaxed">{{ acuerdo.text }}</p>
                      @if (acuerdo.sgReferral; as oficio) {
                        <p class="mt-1 text-xs text-emerald-700">
                          Remitido a SG: {{ oficio.fullNumber }}
                        </p>
                      } @else if (acuerdo.requiresReferral) {
                        <p class="mt-1 text-xs font-semibold text-rose-600">
                          Pendiente remitir a SG
                        </p>
                      }
                    </td>
                    <td>
                      @if (acuerdo.routeCode && !esSinVoto(acuerdo.outcome)) {
                        <span
                          class="jnj-chip text-xs!"
                          data-forma="recta"
                          [attr.data-tono]="tonoRuta(catalogos.ruta(acuerdo.routeCode))"
                          [title]="acuerdo.routeLabel ?? ''"
                          >{{ etiquetaCortaRuta(acuerdo.routeCode) }}</span
                        >
                      } @else {
                        <span class="text-xs text-slate-400">-</span>
                      }
                    </td>
                    <td class="text-center">
                      @if (puedeRegistrar()) {
                        <div class="inline-flex items-center gap-1">
                          <button
                            matIconButton
                            type="button"
                            class="jnj-icono-compacto"
                            matTooltip="Editar acuerdo CPSN"
                            [attr.aria-label]="'Editar ' + acuerdo.orderText"
                            (click)="abrirAcuerdo(sesion, acuerdo)"
                          >
                            <mat-icon svgIcon="square-pen" />
                          </button>
                          <button
                            matIconButton
                            type="button"
                            class="jnj-icono-compacto jnj-boton-texto-peligro"
                            matTooltip="Eliminar acuerdo CPSN"
                            [attr.aria-label]="'Eliminar ' + acuerdo.orderText"
                            (click)="eliminarAcuerdo(sesion, acuerdo)"
                          >
                            <mat-icon svgIcon="trash-2" />
                          </button>
                        </div>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td
                      colspan="5"
                      class="py-6! text-center text-slate-400"
                    >
                      Aún no se registran acuerdos en esta sesión.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Remisiones a Secretaría General -->
          @if (sesion.sgReferrals.length) {
            <section
              class="jnj-tarjeta-filas border-t border-jnj-borde"
              aria-label="Remisiones a Secretaría General"
            >
              @for (oficio of sesion.sgReferrals; track oficio.id) {
                <div class="flex flex-wrap items-center gap-2 px-4 py-2 text-[13px]">
                  <mat-icon
                    class="size-4 text-emerald-600"
                    svgIcon="send"
                  />
                  <span class="font-semibold">{{ oficio.fullNumber }}</span>
                  <span class="text-xs text-slate-500">{{ oficio.referralDate | jnjFecha }}</span>
                  <span class="text-xs text-slate-600"
                    >· Remite: {{ ordenesRemitidos(sesion, oficio.agreementIds) }}</span
                  >
                  @if (oficio.description) {
                    <span class="text-xs text-slate-500">· {{ oficio.description }}</span>
                  }
                  <span class="flex-auto"></span>
                  @if (oficio.file; as archivo) {
                    <button
                      matButton
                      type="button"
                      (click)="verPdf(archivo, oficio.fullNumber)"
                    >
                      <mat-icon
                        class="text-red-600"
                        svgIcon="file-text"
                      />
                      Ver PDF
                    </button>
                  }
                  @if (puedeRegistrar()) {
                    <button
                      matIconButton
                      type="button"
                      class="jnj-icono-compacto"
                      matTooltip="Editar remisión"
                      [attr.aria-label]="'Editar ' + oficio.fullNumber"
                      (click)="abrirRemision(sesion, oficio)"
                    >
                      <mat-icon svgIcon="square-pen" />
                    </button>
                    <button
                      matIconButton
                      type="button"
                      class="jnj-icono-compacto jnj-boton-texto-peligro"
                      matTooltip="Anular remisión"
                      [attr.aria-label]="'Anular ' + oficio.fullNumber"
                      (click)="anularRemision(oficio)"
                    >
                      <mat-icon svgIcon="ban" />
                    </button>
                  }
                </div>
              }
            </section>
          }
        </article>
      }
    </div>
  `,
})
export default class SesionesCpsnComponent {
  private readonly servicio = inject(SesionesCpsnService);
  private readonly acuerdos = inject(AcuerdosCpsnService);
  private readonly remisiones = inject(RemisionesSgService);
  protected readonly catalogos = inject(CatalogosService);
  private readonly auth = inject(AuthService);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);
  private readonly notifications = inject(NotificationService);
  private readonly visor = inject(PdfViewerService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly todos = TODOS;
  protected readonly periodos = periodosDisponibles();
  protected readonly estadoRemision = estadoRemision;
  protected readonly esSinVoto = esSinVoto;
  protected readonly tonoRuta = tonoRuta;

  protected readonly periodo = signal<number | null>(null);
  protected readonly listado = rxResource({
    params: () => ({ periodo: this.periodo(), version: this.panel.version() }),
    stream: ({ params }) => this.servicio.listar(params.periodo),
  });
  protected readonly sesiones = computed(() =>
    this.listado.hasValue() ? this.listado.value() : []
  );
  protected readonly pendientesPleno = computed(() => acuerdosPendientesPleno(this.sesiones()));

  protected readonly puedeRegistrar = computed(() => this.auth.tienePermiso('canRegister'));

  /**
   * Texto del catálogo para un código.
   * @param catalogo Tipos de sesión, sentidos o votaciones de la CPSN.
   * @param codigo Código guardado, o `null`.
   */
  protected etiqueta(
    catalogo: 'sessionTypes' | 'cpsnOutcomes' | 'cpsnVotes',
    codigo: string | null
  ): string {
    return this.catalogos.etiqueta(catalogo, codigo);
  }

  /** Nombre corto de la ruta para la tabla, o el código si no está en el catálogo. */
  protected etiquetaCortaRuta(codigo: string): string {
    return this.catalogos.ruta(codigo)?.shortLabel ?? codigo;
  }

  /** Color del sentido en la tabla de la sesión: observado en rojo, como el prototipo. */
  protected tonoSentidoSesion(sentido: string): TonoChip {
    switch (sentido) {
      case 'APPROVED':
        return 'VERDE';
      case 'OBSERVED':
        return 'ROJO';
      case 'DEFERRED':
        return 'AMBAR';
      default:
        return 'GRIS';
    }
  }

  /** P. ej. "Aprobado (Mayoría)" o "Diferido (Pendiente)". */
  protected textoSentido(acuerdo: CpsnAgreement): string {
    const sentido = this.etiqueta('cpsnOutcomes', acuerdo.outcome);
    if (acuerdo.outcome === 'DEFERRED') {
      return `${sentido} (Pendiente)`;
    }
    return acuerdo.vote && !esSinVoto(acuerdo.outcome)
      ? `${sentido} (${this.etiqueta('cpsnVotes', acuerdo.vote)})`
      : sentido;
  }

  /**
   * Tooltip del estado "Remitido a SG".
   * @param tono `VERDE` si se remitió todo lo que lo requería; otro valor si nada lo requiere.
   */
  protected textoRemision(tono: string): string {
    return tono === 'VERDE'
      ? 'Todos los acuerdos que lo requieren ya se remitieron'
      : 'Ningún acuerdo de la sesión requiere remisión a SG';
  }

  /** Acuerdos que incluye un oficio, p. ej. "Acuerdo Primero, Acuerdo Cuarto". */
  protected ordenesRemitidos(sesion: CpsnSession, acuerdoIds: string[]): string {
    const ids = new Set(acuerdoIds);
    return (
      sesion.agreements
        .filter((acuerdo) => ids.has(acuerdo.id))
        .map((acuerdo) => acuerdo.orderText)
        .join(', ') || '—'
    );
  }

  /**
   * Tooltip del botón eliminar cuando la sesión tiene registros vinculados.
   * @param sesion Sesión de la tarjeta.
   * @returns Motivo, o vacío si se puede enviar a la papelera.
   */
  protected motivoSinEliminar(sesion: CpsnSession): string {
    return motivoConVinculos([
      { cantidad: sesion.agreements.length, texto: 'acuerdo(s)' },
      { cantidad: sesion.sgReferrals.length, texto: 'remisión(es) a SG' },
    ]);
  }

  /**
   * Abre un PDF de la sesión en el visor.
   * @param archivo Archivo adjunto (acta u oficio).
   * @param referencia Número que se muestra en la cabecera del visor.
   */
  protected verPdf(archivo: FileInfo, referencia: string): void {
    this.visor.abrir(archivo.id, referencia, archivo.originalName);
  }

  /**
   * Abre el formulario de sesión CPSN y refresca el panel si se guardó.
   * @param sesion Sesión a editar, o `null` para registrar una nueva.
   */
  protected abrirFormulario(sesion: CpsnSession | null): void {
    this.dialog
      .open<SesionCpsnFormDialogComponent, SesionCpsnFormDialogData, CpsnSession>(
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
          this.panel.refrescar();
        }
      });
  }

  /**
   * Abre el formulario de acuerdo.
   * @param sesion Sesión preseleccionada, o `null` para elegirla (o crearla) en el formulario.
   * @param acuerdo Acuerdo a editar, o `null` para registrar uno nuevo.
   */
  protected abrirAcuerdo(sesion: CpsnSession | null, acuerdo: CpsnAgreement | null): void {
    this.dialog
      .open<AcuerdoCpsnFormDialogComponent, AcuerdoCpsnFormDialogData, CpsnAgreement>(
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
          this.panel.refrescar();
        }
      });
  }

  /**
   * Abre el formulario de remisión a SG de una sesión.
   * @param sesion Sesión cuyos acuerdos se remiten.
   * @param remision Remisión a editar, o `null` para registrar una nueva.
   */
  protected abrirRemision(sesion: CpsnSession, remision: SgReferral | null): void {
    this.dialog
      .open<RemisionSgFormDialogComponent, RemisionSgFormDialogData, SgReferral>(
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
          this.panel.refrescar();
        }
      });
  }

  /**
   * Elimina un acuerdo tras confirmar: sus puntos vuelven a "Pendiente CPSN" y, si estaba
   * remitido, sale de su remisión a SG.
   */
  protected async eliminarAcuerdo(sesion: CpsnSession, acuerdo: CpsnAgreement): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Eliminar acuerdo',
      mensaje:
        `¿Eliminar el ${acuerdo.orderText} de la sesión ${sesion.fullNumber}?` +
        `\n\nSus ${acuerdo.points.length} punto(s) volverán a "Pendiente CPSN".` +
        (acuerdo.sgReferral
          ? `\nTambién saldrá de la remisión ${acuerdo.sgReferral.fullNumber}.`
          : '') +
        '\n\nLa eliminación queda registrada en la auditoría.',
      textoConfirmar: 'Eliminar',
      tipo: 'peligro',
    });
    if (confirmado) {
      this.ejecutar(
        this.acuerdos.eliminar(acuerdo.id),
        `Se eliminó el ${acuerdo.orderText} de la sesión ${sesion.fullNumber}.`,
        'No se pudo eliminar el acuerdo.'
      );
    }
  }

  /** Anula una remisión a SG tras confirmar: sus acuerdos vuelven a "Pendiente remitir a SG". */
  protected async anularRemision(remision: SgReferral): Promise<void> {
    const confirmado = await this.confirm.confirmar({
      titulo: 'Anular remisión',
      mensaje:
        `¿Anular la remisión ${remision.fullNumber}?` +
        `\n\nSus ${remision.agreementIds.length} acuerdo(s) volverán a "Pendiente remitir a SG".` +
        '\n\nLa anulación queda registrada en la auditoría.',
      textoConfirmar: 'Anular',
      tipo: 'peligro',
    });
    if (confirmado) {
      this.ejecutar(
        this.remisiones.anular(remision.id),
        `Se anuló la remisión ${remision.fullNumber}.`,
        'No se pudo anular la remisión.'
      );
    }
  }

  /**
   * Envía la sesión a la papelera tras confirmar.
   * @param sesion Sesión sin registros vinculados.
   */
  protected async eliminar(sesion: CpsnSession): Promise<void> {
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
        data: { tipo: 'CPSN', periodo: this.periodo() },
        width: '920px',
        maxWidth: '95vw',
        maxHeight: '92dvh',
        autoFocus: 'first-tabbable',
      }
    );
  }

  /** Ejecuta una eliminación, avisa el resultado y refresca el panel (bandeja, KPIs y menú). */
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
