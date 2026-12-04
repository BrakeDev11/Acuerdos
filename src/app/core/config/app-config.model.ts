/**
 * Configuración de ejecución del SPA.
 *
 * Se lee al arrancar desde `config/app-config.json` (relativo al base href) para que el mismo
 * build sirva en local, QA y producción sin URLs ni IPs fijas en el código
 * (estándar OTIGD §3.2, antipatrón Hard-Coding).
 */
export type AppConfig = {
  /** Base relativa de la API; NGINX o el proxy de `ng serve` la redirigen a WildFly. */
  apiUrl: string;
  keycloak: KeycloakSettings;

  /**
   * PKCE S256. Solo se desactiva al probar el SPA servido por HTTP desde una IP, donde el
   * navegador no habilita Web Crypto. En producción (HTTPS) siempre va en `true`.
   */
  pkce: boolean;
  /** Minutos de inactividad antes de cerrar la sesión. */
  sessionTimeoutMinutes: number;
  /** Tamaño máximo de los PDF que se suben. */
  maxPdfSizeBytes: number;
};

/** Datos públicos del cliente Keycloak (sin secretos: es un cliente público con PKCE). */
export type KeycloakSettings = {
  /** URL base de Keycloak con el prefijo `/auth`; debe coincidir con el issuer del backend. */
  url: string;
  realm: string;
  clientId: string;
};
