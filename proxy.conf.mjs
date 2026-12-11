// Proxy de `ng serve`: redirige /acuerdos-cpsn-api al backend para evitar CORS.
//
// El destino es externo al código (estándar OTIGD: sin IPs ni URLs quemadas) y se toma de:
//   1. la variable de entorno API_TARGET, o
//   2. el archivo proxy.local.json (no se versiona; copiar proxy.local.example.json).
// Si no hay ninguno, `ng serve` se detiene con un mensaje en lugar de usar un valor por defecto.
import { existsSync, readFileSync } from 'node:fs';

const localFile = new URL('./proxy.local.json', import.meta.url);
const localTarget = existsSync(localFile)
  ? JSON.parse(readFileSync(localFile, 'utf8')).target
  : undefined;

const target = process.env.API_TARGET ?? localTarget;

if (!target) {
  throw new Error(
    '[proxy] Falta el destino del backend: defina API_TARGET o cree proxy.local.json ' +
      'a partir de proxy.local.example.json.'
  );
}

console.log(`[proxy] /acuerdos-cpsn-api -> ${target}`);

export default {
  '/acuerdos-cpsn-api': {
    target,
    secure: false,
    changeOrigin: true,
    // Solo en desarrollo: el navegador envía `Origin: http://localhost:4200` en los POST/PUT/DELETE
    // y el backend lo rechaza por CORS ("Invalid CORS request"). Se reenvía con el origen del
    // propio backend, como ocurre en QA/producción, donde NGINX sirve SPA y API en el mismo host.
    headers: { origin: new URL(target).origin },
    logLevel: 'info',
  },
};
