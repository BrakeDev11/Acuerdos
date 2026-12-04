import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  CatalogoPorCodigo,
  Catalogos,
  ItemCatalogo,
  Materia,
  RutaCpsn,
  Semaforo,
} from '@/app/core/models/catalogos.model';

/**
 * Semáforo de respaldo (especificación §5.2), por si el catálogo aún no cargó o el backend
 * agrega un estado nuevo. Si el catálogo trae el estado, manda el color del backend.
 */
const SEMAFORO_RESPALDO: Readonly<Record<string, Semaforo>> = {
  IMPLEMENTADO: 'VERDE',
  OBSERVADO_CPSN: 'AMBAR',
  DIFERIDO_CPSN: 'AMBAR',
  POSTERGADO_PLENO: 'AMBAR',
  EN_PROCESO: 'AMBAR',
  PENDIENTE_CPSN: 'ROJO',
  PENDIENTE_REMITIR_SG: 'ROJO',
  PENDIENTE_PLENO: 'ROJO',
  PENDIENTE_EJECUCION: 'ROJO',
  NO_IMPLEMENTADO: 'ROJO',
  CIERRE_ACTA: 'GRIS',
  CONOCIMIENTO_SG: 'GRIS',
  CONOCIMIENTO_PLENO: 'GRIS',
  DESAPROBADO_PLENO: 'GRIS',
  NO_APLICA_EJECUCION: 'GRIS',
};

function activasOrdenadas<T extends { activo: boolean; orden: number }>(items: T[]): T[] {
  return items.filter((item) => item.activo).sort((a, b) => a.orden - b.orden);
}

/** Catálogos del módulo (`GET /catalogos`), consultados una sola vez por sesión. */
@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);

  private readonly catalogosState = signal<Catalogos | null>(null);
  private carga: Promise<Catalogos> | null = null;

  /** Catálogos cargados, o `null` mientras no llegan. */
  readonly catalogos = this.catalogosState.asReadonly();

  /** Todas las materias, incluidas las inactivas (para mostrar registros antiguos). */
  readonly materias = computed<Materia[]>(() => this.catalogosState()?.materias ?? []);

  /** Materias activas y ordenadas, para los selectores de formularios. */
  readonly materiasActivas = computed<Materia[]>(() => activasOrdenadas(this.materias()));

  /** Todas las rutas o destinos de los acuerdos CPSN. */
  readonly rutas = computed<RutaCpsn[]>(() => this.catalogosState()?.rutas ?? []);

  /** Rutas activas y ordenadas, para filtros y formularios. */
  readonly rutasActivas = computed<RutaCpsn[]>(() => activasOrdenadas(this.rutas()));

  /**
   * Carga los catálogos si aún no se cargaron. Si falla, la siguiente llamada reintenta.
   * @returns Catálogos completos.
   */
  cargar(): Promise<Catalogos> {
    this.carga ??= firstValueFrom(this.http.get<Catalogos>(`${this.config.apiUrl}/catalogos`)).then(
      (catalogos) => {
        this.catalogosState.set(catalogos);
        return catalogos;
      },
      (error: unknown) => {
        this.carga = null;
        throw error;
      }
    );
    return this.carga;
  }

  /**
   * Etiqueta visible de un código.
   * @param catalogo Catálogo donde buscar.
   * @param codigo Código recibido de la API.
   * @returns La etiqueta, el propio código si no está en el catálogo, o "—" si viene vacío.
   */
  etiqueta(catalogo: CatalogoPorCodigo, codigo: string | null | undefined): string {
    if (!codigo) {
      return '—';
    }
    const items: readonly ItemCatalogo[] = this.catalogosState()?.[catalogo] ?? [];
    return items.find((item) => item.codigo === codigo)?.etiqueta ?? codigo;
  }

  /**
   * Color de semáforo de un estado detallado.
   * @param estadoDetalle Código `estadoDetalle` de la fila.
   * @returns Color indicado por el backend o, en su defecto, el de la especificación.
   */
  semaforo(estadoDetalle: string | null | undefined): Semaforo {
    if (!estadoDetalle) {
      return 'GRIS';
    }
    const delCatalogo = this.catalogosState()?.estadosDetalle.find(
      (estado) => estado.codigo === estadoDetalle
    );
    return delCatalogo?.semaforo ?? SEMAFORO_RESPALDO[estadoDetalle] ?? 'GRIS';
  }
}
