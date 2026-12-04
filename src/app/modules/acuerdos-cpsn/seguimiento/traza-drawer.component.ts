import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import {
  AcuerdoCpsn,
  ordenarPorSesion,
  PuntoVinculado,
  TrazaAcuerdoPleno,
} from '@/app/core/models/acuerdo.model';
import { Archivo } from '@/app/core/models/archivo.model';
import { Ejecucion } from '@/app/core/models/ejecucion.model';
import { TrazaPuntoFila } from '@/app/core/models/seguimiento.model';
import { EstadoBadgeComponent } from '@/app/shared/components/estado-badge/estado-badge.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { EtiquetaCatalogoPipe } from '@/app/shared/pipes/etiqueta-catalogo.pipe';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { PuntosService } from '../data-access/puntos.service';

/** Datos del panel: el punto y, si se abrió desde la tabla, su fila (se muestra mientras carga). */
export type TrazaDrawerData = {
  puntoId: number;
  fila: TrazaPuntoFila | null;
};

/** Acuerdo CPSN preparado para la vista. */
type AcuerdoCpsnVista = {
  acuerdo: AcuerdoCpsn;
  /** Es el acuerdo que hoy rige el punto (los demás son diferidos u observados anteriores). */
  vigente: boolean;
  /** Puntos de otros documentos o del mismo documento resueltos en el mismo acuerdo. */
  otrosPuntos: PuntoVinculado[];
};

/**
 * Panel lateral de trazabilidad de un punto (especificación §6.3).
 *
 * Muestra la fila de la tabla al instante y, al llegar `GET /puntos/{id}/traza`, la reemplaza por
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
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex h-full flex-col' },
  template: `
    <header class="jnj-dialogo-titulo flex items-start gap-2 py-3 pr-2 pl-5">
      <div class="flex min-w-0 flex-auto flex-col gap-0.5">
        <span class="text-xs tracking-wide uppercase opacity-80">Trazabilidad del punto</span>
        <h2 class="truncate text-base font-semibold">
          {{ fila()?.documentoNumero ?? 'Punto ' + data.puntoId }}
        </h2>
        @if (fila(); as f) {
          <span class="text-sm opacity-90">{{ f.etiquetaPunto }} · {{ f.materia }}</span>
        }
      </div>
      <button
        matIconButton
        type="button"
        class="jnj-dialogo-cerrar"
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

    <div class="flex flex-auto flex-col gap-5 overflow-y-auto p-5">
      @if (traza.error()) {
        <p
          class="jnj-vacio"
          role="alert"
        >
          No se pudo cargar el historial completo del punto.
        </p>
      }

      @if (fila(); as f) {
        <section class="flex flex-col gap-2">
          <jnj-estado-badge
            class="self-start"
            [estadoDetalle]="f.estadoDetalle"
          />
          <p class="text-sm">{{ f.descripcion }}</p>
          @if (f.observaciones) {
            <p class="jnj-texto-secundario text-xs">Observaciones: {{ f.observaciones }}</p>
          }
        </section>

        <ol class="jnj-etapas">
          <!-- 1. Documento -->
          <li>
            <span class="jnj-etapa-titulo">1. Documento DSN</span>
            <span>{{ f.documentoNumero }} · {{ f.documentoFecha | jnjFecha }}</span>
            @if (documento(); as doc) {
              <span>{{ doc.asunto }}</span>
              @if (doc.referencia) {
                <span class="jnj-texto-secundario">Referencia: {{ doc.referencia }}</span>
              }
            }
            @if (f.convocatoria) {
              <span class="jnj-texto-secundario">{{ f.convocatoria }}</span>
            }
            @if (documento()?.archivo; as archivo) {
              <button
                matButton
                type="button"
                class="mt-1 self-start"
                (click)="verPdf(archivo)"
              >
                <mat-icon svgIcon="file-text" />
                Ver PDF del documento
              </button>
            }
          </li>

          <!-- 2. CPSN -->
          <li>
            <span class="jnj-etapa-titulo">2. Sesión CPSN</span>
            @if (acuerdosCpsn(); as acuerdos) {
              @for (item of acuerdos; track item.acuerdo.id) {
                <div
                  class="jnj-acuerdo"
                  [class.jnj-acuerdo-anterior]="!item.vigente"
                >
                  <span class="font-medium">
                    Sesión {{ item.acuerdo.sesionNumero }} ·
                    {{ item.acuerdo.sesionFecha | jnjFecha }} · {{ item.acuerdo.ordenTexto }}
                    @if (acuerdos.length > 1) {
                      <span class="jnj-acuerdo-marca">{{
                        item.vigente ? 'Vigente' : 'Anterior'
                      }}</span>
                    }
                  </span>
                  <span>
                    {{ item.acuerdo.sentido | jnjEtiqueta: 'sentidosCpsn' }}
                    @if (item.acuerdo.votacion) {
                      · {{ item.acuerdo.votacion | jnjEtiqueta: 'votaciones' }}
                    }
                  </span>
                  @if (item.acuerdo.detalleVoto) {
                    <span class="jnj-texto-secundario">{{ item.acuerdo.detalleVoto }}</span>
                  }
                  @if (item.acuerdo.rutaEtiqueta) {
                    <span class="jnj-texto-secundario">Ruta: {{ item.acuerdo.rutaEtiqueta }}</span>
                  }
                  <p class="jnj-acuerdo-texto">{{ item.acuerdo.texto }}</p>
                  @if (item.otrosPuntos.length) {
                    <span class="jnj-texto-secundario">
                      También resuelve:
                      @for (p of item.otrosPuntos; track p.puntoId; let ultimo = $last) {
                        {{ p.documentoNumero }} ({{ p.etiquetaPunto }}){{ ultimo ? '' : ';' }}
                      }
                    </span>
                  }
                </div>
              } @empty {
                <span class="jnj-texto-secundario">Sin acuerdo CPSN</span>
              }
            } @else if (f.cpsnSesionNumero) {
              <span>
                {{ f.cpsnSesionNumero }} · {{ f.cpsnSesionFecha | jnjFecha }} ·
                {{ f.cpsnAcuerdoOrden }}
              </span>
              <span>
                {{ f.cpsnSentido | jnjEtiqueta: 'sentidosCpsn' }}
                @if (f.cpsnVotacion) {
                  · {{ f.cpsnVotacion | jnjEtiqueta: 'votaciones' }}
                }
              </span>
              @if (f.rutaEtiqueta) {
                <span class="jnj-texto-secundario">Ruta: {{ f.rutaEtiqueta }}</span>
              }
            } @else {
              <span class="jnj-texto-secundario">Sin acuerdo CPSN</span>
            }
          </li>

          <!-- 3. Remisión a SG -->
          <li>
            <span class="jnj-etapa-titulo">3. Remisión a SG</span>
            @if (acuerdosCpsn(); as acuerdos) {
              @for (item of acuerdos; track item.acuerdo.id) {
                @if (item.acuerdo.remision; as remision) {
                  <span>
                    {{ remision.numeroCompleto }} · {{ remision.fecha | jnjFecha }}
                    <span class="jnj-texto-secundario">({{ item.acuerdo.ordenTexto }})</span>
                  </span>
                }
              }
              @if (!hayRemision()) {
                <span class="jnj-texto-secundario">
                  @if (requiereRemision()) {
                    Pendiente de remitir
                  } @else if (vigenteCpsn()) {
                    No requiere remisión
                  } @else {
                    Sin remisión
                  }
                </span>
              }
            } @else if (f.remisionSgNumero) {
              <span>{{ f.remisionSgNumero }} · {{ f.remisionSgFecha | jnjFecha }}</span>
            } @else {
              <span class="jnj-texto-secundario">Sin remisión</span>
            }
          </li>

          <!-- 4. Pleno -->
          <li>
            <span class="jnj-etapa-titulo">4. Sesión Pleno</span>
            @if (acuerdosPleno(); as acuerdos) {
              @for (item of acuerdos; track item.acuerdo.id) {
                <div class="jnj-acuerdo">
                  <span class="font-medium">
                    Sesión {{ item.acuerdo.sesionNumero }} ·
                    {{ item.acuerdo.sesionFecha | jnjFecha }} · {{ item.acuerdo.ordenTexto }}
                  </span>
                  <span>
                    {{ item.acuerdo.sentido | jnjEtiqueta: 'sentidosPleno' }}
                    @if (item.acuerdo.votacion) {
                      · {{ item.acuerdo.votacion | jnjEtiqueta: 'votacionesPleno' }}
                    }
                  </span>
                  <p class="jnj-acuerdo-texto">{{ item.acuerdo.texto }}</p>
                  @if (item.actaArchivo; as acta) {
                    <button
                      matButton
                      type="button"
                      class="self-start"
                      (click)="verPdf(acta)"
                    >
                      <mat-icon svgIcon="file-text" />
                      Ver acta de la sesión
                    </button>
                  }
                  @for (m of item.memorandos; track m.id) {
                    <div class="mt-1 flex flex-col">
                      <span>{{ m.numero }} · {{ m.fecha | jnjFecha }}</span>
                      @if (m.descripcion) {
                        <span class="jnj-texto-secundario">{{ m.descripcion }}</span>
                      }
                      @if (m.archivo; as archivo) {
                        <button
                          matButton
                          type="button"
                          class="self-start"
                          (click)="verPdf(archivo)"
                        >
                          <mat-icon svgIcon="file-text" />
                          Ver memorando
                        </button>
                      }
                    </div>
                  }
                </div>
              } @empty {
                <span class="jnj-texto-secundario">
                  {{
                    plenoNoAplica()
                      ? 'No aplica: la ruta no pasa por el Pleno'
                      : 'Sin acuerdo del Pleno'
                  }}
                </span>
              }
            } @else if (f.plenoSesionNumero) {
              <span>{{ f.plenoSesionNumero }}</span>
              <span>{{ f.plenoSentido | jnjEtiqueta: 'sentidosPleno' }}</span>
              @if (f.memorandoNumero) {
                <span class="jnj-texto-secundario">Memorando: {{ f.memorandoNumero }}</span>
              }
            } @else {
              <span class="jnj-texto-secundario">Sin acuerdo del Pleno</span>
            }
          </li>

          <!-- 5. Ejecución -->
          <li>
            <span class="jnj-etapa-titulo">5. Ejecución DSN</span>
            @if (ejecuciones(); as lista) {
              @for (e of lista; track e.id) {
                <div class="jnj-acuerdo">
                  <span class="font-medium">
                    {{ e.fecha | jnjFecha }} · {{ e.estado | jnjEtiqueta: 'estadosEjecucion' }}
                  </span>
                  <span class="jnj-texto-secundario">{{ e.origen }}</span>
                  <p class="jnj-acuerdo-texto">{{ e.accionRealizada }}</p>
                  @if (e.descripcion) {
                    <span class="jnj-texto-secundario">{{ e.descripcion }}</span>
                  }
                  @if (e.documentoEmitido) {
                    <span>Documento emitido: {{ e.documentoEmitido }}</span>
                  }
                  <div class="flex flex-wrap gap-1">
                    @if (e.archivoEmitido; as archivo) {
                      <button
                        matButton
                        type="button"
                        (click)="verPdf(archivo)"
                      >
                        <mat-icon svgIcon="file-text" />
                        Ver documento emitido
                      </button>
                    }
                    @if (e.archivoSustento; as archivo) {
                      <button
                        matButton
                        type="button"
                        (click)="verPdf(archivo)"
                      >
                        <mat-icon svgIcon="paperclip" />
                        Ver sustento
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <span class="jnj-texto-secundario">Sin ejecuciones</span>
              }
            } @else if (f.ejecucionesTotal > 0) {
              <span>
                {{ f.ejecucionesTotal }}
                {{ f.ejecucionesTotal === 1 ? 'acción registrada' : 'acciones registradas' }}
              </span>
              @if (f.ultimaAccion) {
                <span class="jnj-texto-secundario">Última: {{ f.ultimaAccion }}</span>
              }
            } @else {
              <span class="jnj-texto-secundario">Sin ejecuciones</span>
            }
          </li>
        </ol>
      }
    </div>
  `,
})
export class TrazaDrawerComponent {
  protected readonly data = inject<TrazaDrawerData>(MAT_DIALOG_DATA);
  private readonly puntos = inject(PuntosService);
  private readonly visor = inject(PdfViewerService);

  protected readonly traza = rxResource({
    params: () => ({ puntoId: this.data.puntoId }),
    stream: ({ params }) => this.puntos.traza(params.puntoId),
  });

  private readonly valor = computed(() => (this.traza.hasValue() ? this.traza.value() : null));

  protected readonly resumen = computed(() => this.valor()?.resumen ?? null);
  protected readonly documento = computed(() => this.valor()?.documento ?? null);
  /** Resumen de la API si ya llegó; si no, la fila de la tabla. */
  protected readonly fila = computed<TrazaPuntoFila | null>(() => this.resumen() ?? this.data.fila);

  /** Acuerdos CPSN en orden cronológico; `null` mientras la traza no ha llegado. */
  protected readonly acuerdosCpsn = computed<AcuerdoCpsnVista[] | null>(() => {
    const traza = this.valor();
    if (!traza) {
      return null;
    }
    const vigenteId = traza.resumen.cpsnAcuerdoId;
    return ordenarPorSesion(traza.acuerdosCpsn).map((acuerdo) => ({
      acuerdo,
      vigente: acuerdo.id === vigenteId,
      otrosPuntos: acuerdo.puntos.filter((p) => p.puntoId !== this.data.puntoId),
    }));
  });

  /** Acuerdos del Pleno en orden cronológico; `null` mientras la traza no ha llegado. */
  protected readonly acuerdosPleno = computed<TrazaAcuerdoPleno[] | null>(() => {
    const traza = this.valor();
    if (!traza) {
      return null;
    }
    return [...traza.acuerdosPleno].sort(
      (a, b) =>
        a.acuerdo.sesionFecha.localeCompare(b.acuerdo.sesionFecha) ||
        a.acuerdo.nroOrden - b.acuerdo.nroOrden
    );
  });

  /** Ejecuciones en orden cronológico; `null` mientras la traza no ha llegado. */
  protected readonly ejecuciones = computed<Ejecucion[] | null>(() => {
    const traza = this.valor();
    if (!traza) {
      return null;
    }
    return [...traza.ejecuciones].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id);
  });

  /** Acuerdo CPSN que hoy rige el punto. */
  protected readonly vigenteCpsn = computed(
    () => this.acuerdosCpsn()?.find((item) => item.vigente)?.acuerdo ?? null
  );
  /** La ruta del acuerdo vigente no pasa por el Pleno (SG, cierre en acta o ejecución directa). */
  protected readonly plenoNoAplica = computed(() => {
    const ruta = this.vigenteCpsn()?.rutaCodigo;
    return !!ruta && !ruta.startsWith('PLENO_');
  });

  protected readonly hayRemision = computed(
    () => this.acuerdosCpsn()?.some((item) => item.acuerdo.remision !== null) ?? false
  );
  /** El acuerdo vigente exige remitir a SG. */
  protected readonly requiereRemision = computed(
    () =>
      this.acuerdosCpsn()?.some((item) => item.vigente && item.acuerdo.requiereRemision) ?? false
  );

  protected verPdf(archivo: Archivo): void {
    this.visor.abrir(archivo.id, archivo.nombreOriginal);
  }
}
