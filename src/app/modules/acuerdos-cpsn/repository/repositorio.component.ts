import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { rxResource, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatPrefix } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatOption, MatSelect } from '@angular/material/select';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import {
  ARCHIVE_TYPES,
  ArchiveFilters,
  ArchiveItem,
  ArchiveType,
} from '@/app/core/models/repositorio.model';
import { PageHeaderComponent } from '@/app/shared/components/page-header/page-header.component';
import { PdfViewerService } from '@/app/shared/components/pdf-viewer-dialog/pdf-viewer.service';
import { FechaPePipe } from '@/app/shared/pipes/fecha-pe.pipe';
import { formatearTamano } from '@/app/shared/utils/pdf-validation.util';
import { PanelAcuerdosStore } from '../data-access/panel-acuerdos.store';
import { RepositorioService } from '../data-access/repositorio.service';
import { ETAPAS_REPOSITORIO } from './repositorio.util';

const TODOS = 'TODOS';

/**
 * Repositorio documental como el prototipo: un expediente por documento DSN con todos los PDF
 * de su trazabilidad en el orden del flujo (1 a 6), filtro por tipo, búsqueda y visor. Es de solo
 * consulta: los PDF se reemplazan desde la pantalla donde se registraron.
 */
@Component({
  selector: 'jnj-repositorio',
  imports: [
    FechaPePipe,
    MatButton,
    MatFormField,
    MatIcon,
    MatInput,
    MatOption,
    MatPrefix,
    MatProgressBar,
    MatSelect,
    PageHeaderComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'jnj-pagina' },
  template: `
    <jnj-page-header
      title="Repositorio Documental Agrupado por Documento DSN"
      subtitle="Cada documento emitido por la DSN muestra de manera cronológica y ordenada todos los documentos generados en su trazabilidad (Actas, Oficios, Memorandos y Ejecución)."
    >
      <mat-form-field
        class="w-60"
        subscriptSizing="dynamic"
      >
        <mat-icon
          matPrefix
          class="ml-3 size-4"
          svgIcon="search"
        />
        <input
          matInput
          type="search"
          autocomplete="off"
          aria-label="Buscar documento, oficio, acta"
          placeholder="Buscar documento, oficio, acta..."
          [value]="texto()"
          (input)="alBuscar($event)"
        />
      </mat-form-field>
      <mat-form-field
        class="w-48"
        subscriptSizing="dynamic"
      >
        <mat-select
          aria-label="Tipo de documento"
          [value]="tipo() ?? todos"
          (valueChange)="tipo.set($event === todos ? null : $event)"
        >
          <mat-option [value]="todos">Todos los tipos</mat-option>
          @for (codigo of tipos; track codigo) {
            <mat-option [value]="codigo"
              >{{ etapas[codigo].orden }}. {{ etapas[codigo].tipo }}</mat-option
            >
          }
        </mat-select>
      </mat-form-field>
    </jnj-page-header>

    @if (listado.isLoading()) {
      <mat-progress-bar
        mode="indeterminate"
        aria-label="Cargando repositorio"
      />
    }

    @if (listado.error()) {
      <div
        class="jnj-vacio"
        role="alert"
      >
        <span>No se pudo cargar el repositorio.</span>
        <button
          matButton="outlined"
          type="button"
          (click)="listado.reload()"
        >
          Reintentar
        </button>
      </div>
    } @else if (!listado.isLoading() && expedientes().length === 0) {
      <div class="jnj-vacio jnj-tarjeta text-[13px]">
        <mat-icon
          class="size-7"
          svgIcon="folder-open"
        />
        No se encontraron documentos para el filtro seleccionado.
      </div>
    }

    <div class="flex flex-col gap-4">
      @for (exp of expedientes(); track exp.documentId) {
        <article class="jnj-tarjeta">
          <header class="jnj-tarjeta-cabecera">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="jnj-tarjeta-titulo">{{ exp.documentNumber }}</span>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-2">
              <span class="jnj-contador-acuerdos">
                <mat-icon
                  class="size-3.5 align-middle text-red-600"
                  svgIcon="file-text"
                />
                {{ exp.files.length }} archivo(s) vinculado(s)
              </span>
              <button
                matButton
                type="button"
                [attr.aria-expanded]="estaAbierto(exp.documentId)"
                [attr.aria-controls]="'repo-' + exp.documentId"
                (click)="alternar(exp.documentId)"
              >
                <mat-icon [svgIcon]="estaAbierto(exp.documentId) ? 'chevron-up' : 'chevron-down'" />
                {{ estaAbierto(exp.documentId) ? 'contraer' : 'expandir' }}
              </button>
            </div>
          </header>

          <div
            class="overflow-x-auto"
            [id]="'repo-' + exp.documentId"
            [hidden]="!estaAbierto(exp.documentId)"
          >
            <table class="jnj-tabla-sesion jnj-tabla-repositorio">
              <thead>
                <tr>
                  <th class="w-[16%]">Etapa del flujo</th>
                  <th class="w-[28%]">Documento / Archivo PDF</th>
                  <th class="w-[12%]">Fecha</th>
                  <th class="w-[30%]">Referencia / Vinculación</th>
                  <th class="w-[14%] text-center">Acciones</th>
                </tr>
              </thead>
              <tbody>
                @for (item of exp.files; track item.fileId + item.type) {
                  <tr>
                    <td class="whitespace-nowrap">
                      <span
                        class="jnj-etapa-archivo"
                        [attr.data-etapa]="etapas[item.type].orden"
                        >{{ etapas[item.type].etapa }}</span
                      >
                    </td>
                    <td>
                      <p class="font-semibold">{{ referencia(item) }}</p>
                      <p class="text-xs text-slate-500">
                        <mat-icon
                          class="size-3 align-middle text-red-600"
                          svgIcon="file-text"
                        />
                        {{ item.originalName }}
                        @if (item.sizeBytes) {
                          ({{ tamano(item.sizeBytes) }})
                        }
                      </p>
                    </td>
                    <td class="whitespace-nowrap text-slate-600">
                      {{ item.date ? (item.date | jnjFecha) : '-' }}
                    </td>
                    <td class="text-slate-600">{{ etapas[item.type].tipo }}</td>
                    <td class="text-center whitespace-nowrap">
                      <button
                        matButton="filled"
                        type="button"
                        class="jnj-boton-celeste jnj-boton-chico"
                        (click)="ver(exp.documentNumber, item)"
                      >
                        <mat-icon svgIcon="eye" />
                        Visualizar
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td
                      colspan="5"
                      class="py-6! text-center text-slate-400"
                    >
                      Sin archivos para el filtro seleccionado.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </article>
      }
    </div>
  `,
})
export default class RepositorioComponent {
  private readonly servicio = inject(RepositorioService);
  private readonly panel = inject(PanelAcuerdosStore);
  private readonly visor = inject(PdfViewerService);

  protected readonly todos = TODOS;
  protected readonly tipos = ARCHIVE_TYPES;
  protected readonly etapas = ETAPAS_REPOSITORIO;
  protected readonly tamano = formatearTamano;

  protected readonly tipo = signal<ArchiveType | null>(null);
  protected readonly texto = signal('');
  private readonly q = toSignal(
    toObservable(this.texto).pipe(debounceTime(300), distinctUntilChanged()),
    { initialValue: '' }
  );
  protected readonly listado = rxResource({
    params: () => ({
      filtros: { type: this.tipo(), q: this.q() } satisfies ArchiveFilters,
      version: this.panel.version(),
    }),
    stream: ({ params }) => this.servicio.listar(params.filtros),
  });
  protected readonly expedientes = computed(() =>
    this.listado.hasValue() ? this.listado.value() : []
  );

  /**
   * Expedientes abiertos. Como el prototipo, al cargar solo se abre el primero; con un filtro o
   * una búsqueda activa se abren todos para no ocultar coincidencias.
   */
  private readonly abiertos = linkedSignal<ReadonlySet<string>>(() => {
    const ids = this.expedientes().map((exp) => exp.documentId);
    const filtrado = this.tipo() !== null || this.q().trim() !== '';
    return new Set(filtrado ? ids : ids.slice(0, 1));
  });

  /**
   * Si el grupo de archivos del documento está expandido.
   * @param documentoId Documento DSN del grupo.
   */
  protected estaAbierto(documentoId: string): boolean {
    return this.abiertos().has(documentoId);
  }

  /**
   * Expande o contrae el grupo de archivos de un documento.
   * @param documentoId Documento DSN del grupo.
   */
  protected alternar(documentoId: string): void {
    this.abiertos.update((actual) => {
      const siguiente = new Set(actual);
      if (!siguiente.delete(documentoId)) {
        siguiente.add(documentoId);
      }
      return siguiente;
    });
  }

  /** Actualiza el texto de búsqueda mientras se escribe. */
  protected alBuscar(evento: Event): void {
    this.texto.set((evento.target as HTMLInputElement).value);
  }

  /** Número del documento que contiene el PDF o, si no lo hay, el nombre del archivo. */
  protected referencia(item: ArchiveItem): string {
    return item.reference ?? item.originalName;
  }

  /**
   * Abre la vista previa con el archivo y el documento DSN del expediente.
   * @param documentoDsn Número del documento DSN que agrupa el archivo.
   * @param item Archivo a mostrar.
   */
  protected ver(documentoDsn: string, item: ArchiveItem): void {
    this.visor.abrir(item.fileId, item.reference ?? documentoDsn, item.originalName);
  }
}
