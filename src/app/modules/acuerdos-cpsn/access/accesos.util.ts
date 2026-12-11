import { AccessUser } from '@/app/core/models/acceso.model';
import { ModuleRole } from '@/app/core/models/usuario-sesion.model';
import { TonoChip } from '../presentacion.util';

/** Mínimo de caracteres para buscar en Keycloak. */
export const MINIMO_BUSQUEDA = 3;

/** Rol del módulo con los textos para el usuario. */
export type RolModulo = {
  codigo: ModuleRole;
  etiqueta: string;
  descripcion: string;
  tono: TonoChip;
};

/** Roles que se pueden asignar, de menor a mayor permiso. */
export const ROLES_MODULO: readonly RolModulo[] = [
  {
    codigo: 'ACUERDOS_LECTOR',
    etiqueta: 'Lector',
    descripcion: 'Solo consulta: no registra ni modifica información.',
    tono: 'GRIS',
  },
  {
    codigo: 'ACUERDOS_REGISTRADOR',
    etiqueta: 'Registrador',
    descripcion: 'Registra y edita documentos, sesiones, acuerdos y ejecuciones.',
    tono: 'AZUL',
  },
  {
    codigo: 'ACUERDOS_ADMIN',
    etiqueta: 'Administrador',
    descripcion: 'Además administra los catálogos, la auditoría y los accesos.',
    tono: 'TEAL',
  },
];

/**
 * Texto que se envía a la búsqueda.
 * @param texto Texto escrito en el buscador.
 * @returns El texto sin espacios sobrantes, o `null` si no llega al mínimo de caracteres.
 */
export function terminoBusqueda(texto: string): string | null {
  const limpio = texto.trim();
  return limpio.length >= MINIMO_BUSQUEDA ? limpio : null;
}

/**
 * Nombre completo del usuario.
 * @param usuario Usuario de Keycloak.
 * @returns P. ej. "Juan Pérez", o su nombre de usuario si Keycloak no tiene sus nombres.
 */
export function nombreCompleto(usuario: AccessUser): string {
  return [usuario.firstName, usuario.lastName].filter(Boolean).join(' ') || usuario.username;
}

/**
 * Indica si la fila corresponde a quien inició sesión.
 * @param usuario Usuario de la fila.
 * @param username Usuario de la sesión.
 * @returns `true` si son el mismo (sin distinguir mayúsculas).
 */
export function esPropio(usuario: AccessUser, username: string | null | undefined): boolean {
  return !!username && usuario.username.toLowerCase() === username.toLowerCase();
}

/**
 * Motivo por el que no se puede marcar o desmarcar un rol (el backend vuelve a validarlo).
 * @param usuario Usuario a editar.
 * @param rol Rol de la casilla.
 * @param propio Si el usuario es quien inició sesión.
 * @returns Motivo para mostrar, o `null` si se puede cambiar.
 */
export function motivoRolBloqueado(
  usuario: AccessUser,
  rol: ModuleRole,
  propio: boolean
): string | null {
  if (propio && rol === 'ACUERDOS_ADMIN') {
    return 'No puedes quitarte tu propio rol de administrador.';
  }
  if (!usuario.enabled && !usuario.roles.includes(rol)) {
    return 'El usuario está deshabilitado: no se le pueden agregar roles.';
  }
  return null;
}

/**
 * Motivo por el que no se puede quitar todo el acceso.
 * @param usuario Usuario de la fila.
 * @param propio Si el usuario es quien inició sesión.
 * @returns Motivo para mostrar, o `null` si se puede quitar.
 */
export function motivoSinQuitar(usuario: AccessUser, propio: boolean): string | null {
  if (usuario.roles.length === 0) {
    return 'El usuario no tiene acceso al sistema.';
  }
  return propio && usuario.roles.includes('ACUERDOS_ADMIN')
    ? 'No puedes quitarte tu propio rol de administrador.'
    : null;
}

/**
 * Texto de la confirmación previa a quitar el acceso.
 * @param usuario Usuario afectado.
 * @returns Datos para `ConfirmService`.
 */
export function confirmacionQuitar(usuario: AccessUser) {
  return {
    titulo: 'Quitar acceso',
    mensaje:
      `¿Quitar a ${nombreCompleto(usuario)} (${usuario.username}) el acceso al sistema?` +
      '\n\nSu cuenta de Keycloak no se elimina. El cambio se aplica cuando vuelva a iniciar ' +
      'sesión o se renueve su token, y queda registrado en la auditoría.',
    textoConfirmar: 'Quitar acceso',
    tipo: 'peligro' as const,
  };
}
