import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import { Permission } from '@/app/core/models/usuario-sesion.model';
import { AuthService } from './auth.service';

/**
 * Muestra el contenido solo si el usuario tiene el permiso indicado.
 *
 * Uso: `&lt;button *jnjIfPermission="'canRegister'">Registrar&lt;/button>`.
 * Es solo presentación: la autorización real la aplica el backend.
 */
@Directive({
  selector: '[jnjIfPermission]',
})
export class IfPermissionDirective {
  private readonly auth = inject(AuthService);
  private readonly templateRef = inject(TemplateRef<unknown>);
  private readonly viewContainer = inject(ViewContainerRef);

  /** Permiso requerido para mostrar el contenido. */
  readonly jnjIfPermission = input.required<Permission>();

  constructor() {
    effect(() => {
      // Leer el usuario hace que el efecto se reevalúe cuando cambia la sesión.
      this.auth.usuario();
      const visible = this.auth.tienePermiso(this.jnjIfPermission());

      if (visible && this.viewContainer.length === 0) {
        this.viewContainer.createEmbeddedView(this.templateRef);
      } else if (!visible) {
        this.viewContainer.clear();
      }
    });
  }
}
