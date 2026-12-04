# acuerdos-cpsn-web

Frontend del módulo **Seguimiento de Acuerdos de la CPSN** (Intranet JNJ · DSN).
Angular 21.2 · Fuse 21 · Tailwind CSS 4.1.18 · Angular Material 3 · Keycloak (cliente `sn-frontend`).

## Requisitos

- Node.js 24.14.0 y npm 11
- Backend `acuerdos-cpsn-api` levantado en `http://localhost:8081`
- Acceso a Keycloak de pruebas (`http://192.168.0.179/auth`, realm `jnj-sn`)

## Primer uso

```bash
npm install
cp public/config/app-config.example.json public/config/app-config.json   # y completar keycloak.url
cp proxy.local.example.json proxy.local.json                              # host del backend
npm start                                                                 # http://localhost:4200
```

El proxy de `ng serve` ([proxy.conf.mjs](proxy.conf.mjs)) envía `/acuerdos-cpsn-api` al destino de
`proxy.local.json` (o de la variable `API_TARGET`; por defecto `http://localhost:8081`).

`public/config/app-config.json` **no se versiona**: contiene la URL de Keycloak de cada entorno
(estándar OTIGD §3.2, sin IPs en el código). En QA y producción NGINX publica su propio archivo.

| Campo | Descripción |
|---|---|
| `apiUrl` | Siempre `/acuerdos-cpsn-api/api/v1` (relativa; la redirige el proxy o NGINX) |
| `keycloak.url` | URL de Keycloak **con** `/auth`; debe coincidir con el issuer del backend |
| `keycloak.realm` / `keycloak.clientId` | `jnj-sn` / `sn-frontend` |
| `pkce` | `true`. Solo `false` al probar el SPA por HTTP desde una IP (sin Web Crypto) |
| `sessionTimeoutMinutes` | Cierre de sesión por inactividad |
| `maxPdfSizeBytes` | Tamaño máximo de PDF (2 MB) |

## Comandos

| Comando | Uso |
|---|---|
| `npm start` | Servidor de desarrollo en el puerto 4200 con proxy hacia `localhost:8081` |
| `npm test` / `npm run test:coverage` | Pruebas unitarias (Vitest) / con cobertura |
| `npm run lint` / `npm run format` | ESLint / Prettier |
| `npm run build:prod` | Build de producción con base href `/acuerdos-cpsn/` |

## Estructura

```
src/app/
├── core/        config (app-config.json), auth (Keycloak, /me, guard, *jnjIfPermission),
│                http (interceptor de errores), notifications, models; icons/theming/media de Fuse
├── layout/      cabecera, menú lateral y usuario (guía de estilos JNJ)
├── shared/      componentes reutilizables (jnj-page-header, ...)
└── modules/acuerdos-cpsn/   pantallas del módulo (carga diferida)
src/styles/jnj/  tokens de color de la guía de estilos (claro / oscuro) y estructura
```

## Seguridad

- Login con Authorization Code + PKCE S256 (`keycloak-angular`), renovación silenciosa del token.
- El token Bearer se envía **solo** a URLs que empiezan con `apiUrl`.
- Los permisos de interfaz salen de `GET /me`; ocultar botones no es seguridad, el backend valida
  cada operación.
