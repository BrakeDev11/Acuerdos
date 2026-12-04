/** Roles de aplicación definidos en Keycloak para el módulo (prefijo ACUERDOS_). */
export type RolAcuerdos = 'ACUERDOS_LECTOR' | 'ACUERDOS_REGISTRADOR' | 'ACUERDOS_ADMIN';

/** Permisos de interfaz calculados por el backend a partir de los roles. */
export type PermisosUsuario = {
  puedeRegistrar: boolean;
  puedeEliminarConDependencias: boolean;
  puedeAdministrar: boolean;
};

/** Nombre de un permiso, para la directiva `*jnjIfPermission`. */
export type Permiso = keyof PermisosUsuario;

/** Respuesta de `GET /me`. */
export type UsuarioSesion = {
  username: string;
  nombre: string;
  area: string | null;
  roles: RolAcuerdos[];
  permisos: PermisosUsuario;
};
