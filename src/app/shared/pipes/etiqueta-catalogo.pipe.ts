import { inject, Pipe, PipeTransform } from '@angular/core';
import { CatalogosService } from '@/app/core/catalogos/catalogos.service';
import { CatalogoPorCodigo } from '@/app/core/models/catalogos.model';

/**
 * Traduce un código de la API a su etiqueta visible.
 *
 * Uso: `{{ fila.cpsnSentido | jnjEtiqueta: 'sentidosCpsn' }}`.
 * Es impuro para actualizarse cuando llegan los catálogos; la búsqueda es en memoria.
 */
@Pipe({ name: 'jnjEtiqueta', pure: false })
export class EtiquetaCatalogoPipe implements PipeTransform {
  private readonly catalogos = inject(CatalogosService);

  /**
   * @param codigo Código recibido de la API.
   * @param catalogo Catálogo donde buscarlo.
   * @returns Etiqueta, el código si no existe en el catálogo, o "—" si viene vacío.
   */
  transform(codigo: string | null | undefined, catalogo: CatalogoPorCodigo): string {
    return this.catalogos.etiqueta(catalogo, codigo);
  }
}
