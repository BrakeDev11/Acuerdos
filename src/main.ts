import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { createAppConfig } from './app/app.config';
import { loadAppConfig } from './app/core/config/load-app-config';

loadAppConfig()
  .then((config) => bootstrapApplication(App, createAppConfig(config)))
  .catch((error: unknown) => {
    console.error(error);
    mostrarErrorDeArranque(error instanceof Error ? error.message : String(error));
  });

/**
 * Muestra un mensaje legible cuando la aplicación no puede iniciar (sin configuración o sin
 * conexión con Keycloak), en lugar de dejar la pantalla en blanco.
 * @param detalle Mensaje técnico del error.
 */
function mostrarErrorDeArranque(detalle: string): void {
  const contenedor = document.createElement('div');
  contenedor.className = 'jnj-error-arranque';

  const titulo = document.createElement('h1');
  titulo.textContent = 'No se pudo iniciar el módulo de Seguimiento de Acuerdos';

  const texto = document.createElement('p');
  texto.textContent =
    'Verifique su conexión con la intranet e intente nuevamente. Si el problema continúa, ' +
    'comuníquese con la mesa de ayuda de OTIGD.';

  const tecnico = document.createElement('code');
  tecnico.textContent = detalle;

  contenedor.append(titulo, texto, tecnico);
  document.body.replaceChildren(contenedor);
}
