/**
 * Completa `crypto.randomUUID` cuando el navegador no lo ofrece.
 *
 * El navegador solo lo habilita con HTTPS o `localhost`; `keycloak-js` lo necesita para iniciar
 * sesión, así que sin esto el entorno de pruebas (HTTP por IP) no arranca. Genera un UUID v4 con
 * `getRandomValues`, que también es criptográficamente seguro. Con HTTPS no cambia nada.
 * @param destino Objeto `crypto` del navegador (se inyecta en las pruebas).
 */
export function completarRandomUuid(destino: Crypto = globalThis.crypto): void {
  if (typeof destino.randomUUID === 'function') {
    return;
  }
  Object.defineProperty(destino, 'randomUUID', {
    configurable: true,
    value: () => {
      const bytes = destino.getRandomValues(new Uint8Array(16));
      // Versión 4 y variante RFC 4122.
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
      return [
        hex.slice(0, 8),
        hex.slice(8, 12),
        hex.slice(12, 16),
        hex.slice(16, 20),
        hex.slice(20),
      ].join('-');
    },
  });
}
