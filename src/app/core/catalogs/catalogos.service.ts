import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { APP_CONFIG } from '@/app/core/config/app-config.token';
import {
  CatalogByCode,
  CatalogOption,
  Catalogs,
  Route,
  Topic,
  TrafficLight,
} from '@/app/core/models/catalogos.model';

/**
 * Semáforo de respaldo (especificación §5.2), por si el catálogo aún no cargó o el backend
 * agrega un estado nuevo. Si el catálogo trae el estado, manda el color del backend.
 */
const SEMAFORO_RESPALDO: Readonly<Record<string, TrafficLight>> = {
  IMPLEMENTED: 'GREEN',
  OBSERVED_CPSN: 'AMBER',
  DEFERRED_CPSN: 'AMBER',
  POSTPONED_PLENARY: 'AMBER',
  IN_PROGRESS: 'AMBER',
  PENDING_CPSN: 'RED',
  PENDING_SG_REFERRAL: 'RED',
  PENDING_PLENARY: 'RED',
  PENDING_EXECUTION: 'RED',
  NOT_IMPLEMENTED: 'RED',
  MINUTES_CLOSURE: 'GREY',
  SG_ACKNOWLEDGED: 'GREY',
  PLENARY_ACKNOWLEDGED: 'GREY',
  REJECTED_PLENARY: 'GREY',
  EXECUTION_NOT_APPLICABLE: 'GREY',
};

function activasOrdenadas<T extends { active: boolean; order: number }>(items: T[]): T[] {
  return items.filter((item) => item.active).sort((a, b) => a.order - b.order);
}

/** Catálogos del módulo (`GET /catalogs`), consultados una sola vez por sesión. */
@Injectable({ providedIn: 'root' })
export class CatalogosService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(APP_CONFIG);

  private readonly catalogosState = signal<Catalogs | null>(null);
  private carga: Promise<Catalogs> | null = null;

  /** Catálogos cargados, o `null` mientras no llegan. */
  readonly catalogos = this.catalogosState.asReadonly();

  /** Todas las materias, incluidas las inactivas (para mostrar registros antiguos). */
  readonly materias = computed<Topic[]>(() => this.catalogosState()?.topics ?? []);

  /** Materias activas y ordenadas, para los selectores de formularios. */
  readonly materiasActivas = computed<Topic[]>(() => activasOrdenadas(this.materias()));

  /** Todas las rutas o destinos de los acuerdos CPSN. */
  readonly rutas = computed<Route[]>(() => this.catalogosState()?.routes ?? []);

  /** Rutas activas y ordenadas, para filtros y formularios. */
  readonly rutasActivas = computed<Route[]>(() => activasOrdenadas(this.rutas()));

  /**
   * Ruta del catálogo por su código (incluye las inactivas, para registros antiguos).
   * @param codigo `routeCode` recibido de la API.
   * @returns La ruta, o `undefined` si no está en el catálogo.
   */
  ruta(codigo: string | null | undefined): Route | undefined {
    return codigo ? this.rutas().find((ruta) => ruta.code === codigo) : undefined;
  }

  /**
   * Carga los catálogos si aún no se cargaron. Si falla, la siguiente llamada reintenta.
   * @returns Catálogos completos.
   */
  cargar(): Promise<Catalogs> {
    this.carga ??= firstValueFrom(this.http.get<Catalogs>(`${this.config.apiUrl}/catalogs`)).then(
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
   * Vuelve a pedir los catálogos (tras un cambio en Administración), sin vaciar los actuales
   * mientras llegan.
   * @returns Catálogos actualizados.
   */
  recargar(): Promise<Catalogs> {
    this.carga = null;
    return this.cargar();
  }

  /**
   * Etiqueta visible de un código.
   * @param catalogo Catálogo donde buscar.
   * @param codigo Código recibido de la API.
   * @returns La etiqueta, el propio código si no está en el catálogo, o "—" si viene vacío.
   */
  etiqueta(catalogo: CatalogByCode, codigo: string | null | undefined): string {
    if (!codigo) {
      return '—';
    }
    const items: readonly CatalogOption[] = this.catalogosState()?.[catalogo] ?? [];
    return items.find((item) => item.code === codigo)?.label ?? codigo;
  }

  /**
   * Color de semáforo de un estado detallado.
   * @param estadoDetalle Código `statusDetail` de la fila.
   * @returns Color indicado por el backend o, en su defecto, el de la especificación.
   */
  semaforo(estadoDetalle: string | null | undefined): TrafficLight {
    if (!estadoDetalle) {
      return 'GREY';
    }
    const delCatalogo = this.catalogosState()?.statusDetails.find(
      (estado) => estado.code === estadoDetalle
    );
    return delCatalogo?.trafficLight ?? SEMAFORO_RESPALDO[estadoDetalle] ?? 'GREY';
  }
}
