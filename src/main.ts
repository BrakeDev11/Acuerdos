import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { createAppConfig } from './app/app.config';
import { completarRandomUuid } from './app/core/config/crypto-http.util';
import { loadAppConfig } from './app/core/config/load-app-config.util';

completarRandomUuid();

loadAppConfig()
  .then((config) => bootstrapApplication(App, createAppConfig(config)))
  .catch((error: unknown) => {
    console.error(error);
    mostrarErrorDeArranque(error instanceof Error ? error.message : String(error));
  });

/**
 * Muestra un mensaje legible cuando la aplicaciÃ³n no puede iniciar (sin configuraciÃ³n o sin
 * conexiÃ³n con Keycloak), en lugar de dejar la pantalla en blanco.
 * @param detalle Mensaje tÃ©cnico del error.
 */
function mostrarErrorDeArranque(detalle: string): void {
  const contenedor = document.createElement('div');
  contenedor.className = 'jnj-error-arranque';

  const titulo = document.createElement('h1');
  titulo.textContent = 'No se pudo iniciar el mÃ³dulo de Seguimiento de Acuerdos';

  const texto = document.createElement('p');
  texto.textContent =
    'Verifique su conexiÃ³n con la intranet e intente nuevamente. Si el problema continÃºa, ' +
    'comunÃ­quese con la mesa de ayuda de OTIGD.';

  const tecnico = document.createElement('code');
  tecnico.textContent = detalle;

  contenedor.append(titulo, texto, tecnico);
  document.body.replaceChildren(contenedor);
}
