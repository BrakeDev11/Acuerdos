import { ArchiveDocument, ArchiveItem, ArchiveType } from '@/app/core/models/repositorio.model';

/** Etapa del flujo a la que pertenece cada tipo de archivo, con el número del prototipo. */
export const ETAPAS_REPOSITORIO: Record<
  ArchiveType,
  { orden: number; etapa: string; tipo: string }
> = {
  DSN_DOCUMENT: { orden: 1, etapa: '1. Origen DSN', tipo: 'Documento DSN' },
  CPSN_MINUTES: { orden: 2, etapa: '2. Sesión CPSN', tipo: 'Acta CPSN' },
  SG_REFERRAL: { orden: 3, etapa: '3. Remisión a SG', tipo: 'Oficio a SG' },
  PLENARY_MINUTES: { orden: 4, etapa: '4. Sesión Pleno', tipo: 'Acta Pleno' },
  SG_MEMO: { orden: 5, etapa: '5. Notificación SG', tipo: 'Memorando SG' },
  EXECUTION: { orden: 6, etapa: '6. Ejecución', tipo: 'Ejecución' },
};

/**
 * Ordena los archivos por etapa del flujo (1 a 6) y, dentro de cada etapa, por fecha.
 * @param archivos Archivos de un documento.
 * @returns Copia ordenada.
 */
export function ordenarArchivos(archivos: readonly ArchiveItem[]): ArchiveItem[] {
  return [...archivos].sort(
    (a, b) =>
      (a.typeOrder || ETAPAS_REPOSITORIO[a.type].orden) -
        (b.typeOrder || ETAPAS_REPOSITORIO[b.type].orden) ||
      (a.date ?? '').localeCompare(b.date ?? '')
  );
}

/**
 * Deja los archivos de cada expediente en el orden del flujo.
 * @param expedientes Respuesta de `GET /document-archive`.
 * @returns Expedientes en el orden en que llegan, con sus archivos ordenados.
 */
export function ordenarExpedientes(expedientes: readonly ArchiveDocument[]): ArchiveDocument[] {
  return expedientes.map((exp) => ({ ...exp, files: ordenarArchivos(exp.files ?? []) }));
}
