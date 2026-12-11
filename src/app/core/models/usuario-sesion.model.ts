/** Roles de aplicación definidos en Keycloak para el módulo (prefijo ACUERDOS_). */
export type ModuleRole = 'ACUERDOS_LECTOR' | 'ACUERDOS_REGISTRADOR' | 'ACUERDOS_ADMIN';

/** Permisos de interfaz calculados por el backend a partir de los roles. */
export type Permissions = {
  canRegister: boolean;
  canForceDelete: boolean;
  canAdminister: boolean;
};

/** Nombre de un permiso, para la directiva `*jnjIfPermission`. */
export type Permission = keyof Permissions;

/** Respuesta de `GET /me` (`UserDto`). */
export type CurrentUser = {
  username: string;
  name: string;
  area: string | null;
  roles: ModuleRole[];
  permissions: Permissions;
};
