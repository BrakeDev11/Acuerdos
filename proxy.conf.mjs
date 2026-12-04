// Proxy de `ng serve`: redirige /acuerdos-cpsn-api al backend para evitar CORS.
//
// El destino se toma, en este orden, de:
//   1. la variable de entorno API_TARGET;
//   2. el archivo proxy.local.json (no se versiona), p. ej. { "target": "http://<host>:8081" };
//   3. http://localhost:8081.
// Así no quedan IPs en el repositorio (estándar OTIGD §3.2).
import { existsSync, readFileSync } from 'node:fs';

const localFile = new URL('./proxy.local.json', import.meta.url);
const localTarget = existsSync(localFile)
  ? JSON.parse(readFileSync(localFile, 'utf8')).target
  : undefined;

const target = process.env.API_TARGET ?? localTarget ?? 'http://localhost:8081';

console.log(`[proxy] /acuerdos-cpsn-api -> ${target}`);

export default {
  '/acuerdos-cpsn-api': {
    target,
    secure: false,
    changeOrigin: true,
    logLevel: 'info',
  },
};
