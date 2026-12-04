import { AppConfig } from './app-config.model';

/** Ruta del archivo de configuración, relativa al base href (`/` o `/acuerdos-cpsn/`). */
export const APP_CONFIG_PATH = 'config/app-config.json';

/**
 * Descarga y valida la configuración de ejecución.
 *
 * Se ejecuta antes de `bootstrapApplication` porque Keycloak necesita su URL al construir los
 * providers.
 * @param fetchFn Implementación de `fetch` (se inyecta para las pruebas).
 * @param path Ruta del archivo de configuración.
 * @returns Configuración validada.
 * @throws Error con un mensaje en español si el archivo falta o está incompleto.
 */
export async function loadAppConfig(
  fetchFn: typeof fetch = fetch,
  path: string = APP_CONFIG_PATH
): Promise<AppConfig> {
  const response = await fetchFn(path, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error(
      `No se encontró la configuración (${path}, HTTP ${response.status}). ` +
        'Copie app-config.example.json como app-config.json.'
    );
  }
  return parseAppConfig(await response.json());
}

/**
 * Verifica que el JSON recibido tenga todos los campos obligatorios.
 * @param raw Contenido del archivo ya convertido desde JSON.
 * @returns Configuración tipada.
 * @throws Error indicando el primer campo faltante o inválido.
 */
export function parseAppConfig(raw: unknown): AppConfig {
  const value = asRecord(raw, 'raíz');
  const keycloak = asRecord(value['keycloak'], 'keycloak');

  return {
    apiUrl: requireString(value['apiUrl'], 'apiUrl').replace(/\/+$/, ''),
    keycloak: {
      url: requireString(keycloak['url'], 'keycloak.url').replace(/\/+$/, ''),
      realm: requireString(keycloak['realm'], 'keycloak.realm'),
      clientId: requireString(keycloak['clientId'], 'keycloak.clientId'),
    },
    pkce: value['pkce'] !== false,
    sessionTimeoutMinutes: optionalPositiveNumber(value['sessionTimeoutMinutes'], 30),
    maxPdfSizeBytes: optionalPositiveNumber(value['maxPdfSizeBytes'], 2 * 1024 * 1024),
  };
}

function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`Configuración inválida: "${field}" debe ser un objeto.`);
  }
  return value as Record<string, unknown>;
}

function requireString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Configuración inválida: falta "${field}".`);
  }
  return value.trim();
}

function optionalPositiveNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && value > 0 ? value : fallback;
}
