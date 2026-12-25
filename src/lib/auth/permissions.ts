import type { UserRole } from "@/lib/types";

export const ALL_ROLES: readonly UserRole[] = [
  "OWNER",
  "ADMIN",
  "TEACHER",
  "STUDENT",
  "PARENT",
] as const;

export type Permission =
  | "portal:admin"
  | "portal:teacher"
  | "portal:student"
  | "portal:parent"
  | "users:manage_privileged"
  | "students:manage"
  | "students:view_assigned"
  | "teachers:manage"
  | "parents:manage"
  | "fees:manage"
  | "fees:view_own"
  | "fees:view_linked_children"
  | "catalog:manage"
  | "timetable:manage"
  | "timetable:view_assigned"
  | "attendance:manage_assigned"
  | "attendance:view_own"
  | "attendance:view_linked_children"
  | "materials:manage_assigned"
  | "materials:view_assigned"
  | "announcements:manage"
  | "schedules:manage"
  | "website:manage"
  | "audit:view";

/**
 * Centralized, deny-by-default RBAC permission matrix.
 * Existing ADMIN accounts retain full institute management access.
 * Only OWNER can manage other privileged OWNER/ADMIN roles.
 */
const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  OWNER: new Set<Permission>([
    "portal:admin",
    "users:manage_privileged",
    "students:manage",
    "teachers:manage",
    "parents:manage",
    "fees:manage",
    "catalog:manage",
    "timetable:manage",
    "attendance:manage_assigned",
    "materials:manage_assigned",
    "announcements:manage",
    "schedules:manage",
    "website:manage",
    "audit:view",
  ]),
  ADMIN: new Set<Permission>([
    "portal:admin",
    "students:manage",
    "teachers:manage",
    "parents:manage",
    "fees:manage",
    "catalog:manage",
    "timetable:manage",
    "attendance:manage_assigned",
    "materials:manage_assigned",
    "announcements:manage",
    "schedules:manage",
    "website:manage",
    "audit:view",
  ]),
  TEACHER: new Set<Permission>([
    "portal:teacher",
    "students:view_assigned",
    "timetable:view_assigned",
    "attendance:manage_assigned",
    "materials:manage_assigned",
    "materials:view_assigned",
  ]),
  STUDENT: new Set<Permission>([
    "portal:student",
    "fees:view_own",
    "timetable:view_assigned",
    "attendance:view_own",
    "materials:view_assigned",
  ]),
  PARENT: new Set<Permission>([
    "portal:parent",
    "fees:view_linked_children",
    "attendance:view_linked_children",
    "timetable:view_assigned",
  ]),
};

export const ROLE_HOME_PATH: Record<UserRole, string> = {
  OWNER: "/admin",
  ADMIN: "/admin",
  TEACHER: "/teacher",
  STUDENT: "/student",
  PARENT: "/parent",
};

export function hasPermission(role: UserRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "OWNER" || role === "ADMIN";
}

export function getPortalHome(role: UserRole | null | undefined): string {
  if (!role) return "/login";
  return ROLE_HOME_PATH[role] ?? "/login";
}

export function canAssignRole(actorRole: UserRole, targetRole: UserRole): boolean {
  if (actorRole === "OWNER") return true;
  if (actorRole === "ADMIN") {
    return targetRole === "TEACHER" || targetRole === "STUDENT" || targetRole === "PARENT";
  }
  return false;
}
