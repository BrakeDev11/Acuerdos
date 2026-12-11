# acuerdos-cpsn-web

Frontend del módulo **Seguimiento de Acuerdos de la CPSN** (Intranet JNJ · DSN).
Angular 21.2 · Fuse 21 · Tailwind CSS 4.1.18 · Angular Material 3 · Keycloak (cliente `sn-frontend`).

## Requisitos

- Node.js 24.14.0 y npm 11
- Backend `acuerdos-cpsn-api` desplegado (WildFly) y accesible desde el equipo
- Acceso al Keycloak del entorno (realm `jnj-sn`); la URL se pide al equipo de infraestructura

## Primer uso

```bash
npm install
cp public/config/app-config.example.json public/config/app-config.json   # y completar keycloak.url
cp proxy.local.example.json proxy.local.json                              # host del backend
npm start                                                                 # http://localhost:4200
```

El proxy de `ng serve` ([proxy.conf.mjs](proxy.conf.mjs)) envía `/acuerdos-cpsn-api` al destino de
`proxy.local.json` (p. ej. `{ "target": "http://<host-backend>:<puerto>" }`) o de la variable
`API_TARGET`. Si no hay ninguno, `npm start` se detiene: no existe un destino por defecto.

`public/config/app-config.json` **no se versiona**: contiene la URL de Keycloak de cada entorno
(estándar OTIGD §3.2, sin IPs en el código). En QA y producción NGINX publica su propio archivo.

| Campo                                  | Descripción                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------- |
| `apiUrl`                               | Siempre `/acuerdos-cpsn-api/api/v1` (relativa; la redirige el proxy o NGINX) |
| `keycloak.url`                         | URL de Keycloak **con** `/auth`; debe coincidir con el issuer del backend    |
| `keycloak.realm` / `keycloak.clientId` | `jnj-sn` / `sn-frontend`                                                     |
| `pkce`                                 | `true`. Solo `false` al probar el SPA por HTTP desde una IP (sin Web Crypto) |
| `sessionTimeoutMinutes`                | Cierre de sesión por inactividad                                             |
| `maxPdfSizeBytes`                      | Tamaño máximo de PDF (2 MB)                                                  |

## Comandos

| Comando                              | Uso                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| `npm start`                          | Servidor de desarrollo en el puerto 4200 con proxy hacia el backend configurado |
| `npm test` / `npm run test:coverage` | Pruebas unitarias (Vitest) / con cobertura                                      |
| `npm run lint` / `npm run format`    | ESLint / Prettier                                                               |
| `npm run build:prod`                 | Build de producción con base href `/acuerdos-cpsn/`                             |

## Estructura

```
src/app/
├── core/        config (app-config.json), auth (Keycloak, /me, guard, *jnjIfPermission),
│                http (interceptor de errores), catalogs, files (subida y descarga de PDF),
│                i18n (fechas dd/MM/yyyy, paginador), notifications, models (JSON de la API v1.3);
│                icons, local-storage, media y theming vienen de la plantilla Fuse
├── layout/      cabecera, menú lateral y usuario (guía de estilos JNJ)
├── shared/      components (diálogos de confirmación y visor PDF, campo PDF, KPI, semáforo...),
│                pipes y utils (descargas, validación de PDF)
└── modules/acuerdos-cpsn/   pantallas del módulo (carga diferida)
    ├── data-access/         servicios HTTP y store del panel (KPIs, filtros, refresco)
    ├── documents/ cpsn-sessions/ plenary-sessions/ execution/
    ├── tracking/            matriz de seguimiento y traza del punto
    ├── maintenance/         pestaña Mantenimiento (solo ADMIN): agrupa admin/ y access/
    ├── access/              gestión de accesos (roles de los usuarios de Keycloak)
    ├── trash/               papelera de sesiones (ver y restaurar)
    ├── repository/ admin/ no-access/
src/styles/jnj/  tokens de color de la guía de estilos (claro / oscuro) y estructura
```

Convenciones (detalle en la especificación):

- Carpetas en inglés; archivos con sufijo de rol (`.component`, `.form`, `.util`, `.service`).
- Modelos y `formControlName` usan los mismos nombres que el JSON de la API.
- Todo lo exportado y los métodos usados por las plantillas llevan JSDoc en español. Las citas
  "especificación §x.y" del código se refieren a
  [ESPECIFICACION_FRONTEND_ACUERDOS_CPSN.md](../ESPECIFICACION_FRONTEND_ACUERDOS_CPSN.md).

## Seguridad

- Login con Authorization Code + PKCE S256 (`keycloak-angular`), renovación silenciosa del token.
- El token Bearer se envía **solo** a URLs que empiezan con `apiUrl`.
- Los permisos de interfaz salen de `GET /me`; ocultar botones no es seguridad, el backend valida
  cada operación.
- La IP de origen de la auditoría la obtiene el backend de la conexión; el frontend **nunca** la
  envía. Detrás de NGINX, el proxy debe fijar `proxy_set_header X-Forwarded-For $remote_addr;`
  para que el backend registre la IP del cliente y no la del proxy.
