import { ModuleRole } from './usuario-sesion.model';

/** Usuario de Keycloak con sus roles del módulo (`/admin/users`). */
export type AccessUser = {
  id: string;
  username: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  /** `false` si la cuenta está deshabilitada en Keycloak: solo se le pueden quitar roles. */
  enabled: boolean;
  roles: ModuleRole[];
};

/** Cuerpo de `PUT /admin/users/{id}/roles`: los roles con los que queda el usuario. */
export type UserRolesRequest = {
  roles: ModuleRole[];
};
