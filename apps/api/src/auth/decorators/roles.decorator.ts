import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Marks a route as requiring one or more user roles.
 *
 * Example:
 * @Roles(Role.SCHOOL_ADMIN)
 * @Roles(Role.TEACHER, Role.SCHOOL_ADMIN)
 */
export const Roles = (...roles: Role[]) =>
  SetMetadata(ROLES_KEY, roles);