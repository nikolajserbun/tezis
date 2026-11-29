import { z } from "zod";

export const Role = {
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  CONTENT_MANAGER: "CONTENT_MANAGER",
  SUPPORT: "SUPPORT",
  STUDENT: "STUDENT",
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const UserStatus = {
  ACTIVE: "ACTIVE",
  BLOCKED: "BLOCKED",
  PENDING: "PENDING",
  DELETED: "DELETED",
} as const;

export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const roleSchema = z.enum(["OWNER", "ADMIN", "CONTENT_MANAGER", "SUPPORT", "STUDENT"]);

export const permissionSchema = z.enum([
  "users:read",
  "users:write",
  "content:read",
  "content:write",
  "billing:read",
  "billing:write",
  "support:read",
  "support:write",
  "analytics:read",
  "ai:manage",
  "system:manage",
]);

export type Permission = z.infer<typeof permissionSchema>;

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  OWNER: [
    "users:read",
    "users:write",
    "content:read",
    "content:write",
    "billing:read",
    "billing:write",
    "support:read",
    "support:write",
    "analytics:read",
    "ai:manage",
    "system:manage",
  ],
  ADMIN: [
    "users:read",
    "users:write",
    "content:read",
    "content:write",
    "billing:read",
    "billing:write",
    "support:read",
    "support:write",
    "analytics:read",
    "ai:manage",
  ],
  CONTENT_MANAGER: ["content:read", "content:write", "analytics:read"],
  SUPPORT: ["users:read", "billing:read", "support:read", "support:write"],
  STUDENT: [],
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export const telegramInitDataSchema = z.object({
  query_id: z.string().optional(),
  user: z.string().min(1),
  auth_date: z.string().min(1),
  hash: z.string().min(1),
  signature: z.string().optional(),
  start_param: z.string().optional(),
});

export type TelegramInitData = z.infer<typeof telegramInitDataSchema>;
