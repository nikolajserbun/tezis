import {
  adminExercisePatchSchema,
  adminExpenseCreateSchema,
  adminPlanPatchSchema,
  adminPromoCreateSchema,
  adminPromoPatchSchema,
  adminUserPatchSchema,
  promoRedeemSchema,
  type AdminAuditDto,
  type AdminCourseDto,
  type AdminExpenseDto,
  type AdminFinanceDto,
  type AdminLoginResponse,
  type AdminOverviewDto,
  type AdminPlanDto,
  type AdminPromoDto,
  type AdminSubscriptionDto,
  type AdminUserDto,
  type PromoKind,
} from "@english-saas/shared";
import { formatValidationIssues, validationMessage, type ValidationIssue } from "./validation";

export const API_BASE_URL = String(
  (import.meta.env as Record<string, string | undefined>).VITE_API_BASE_URL ?? "",
).replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly issues: readonly ValidationIssue[];

  constructor(status: number, message: string, options: { code?: string; issues?: readonly ValidationIssue[] } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = options.code;
    this.issues = options.issues ?? [];
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return "Не удалось выполнить действие. Попробуйте ещё раз.";
}

function defaultStatusMessage(status: number): string {
  switch (status) {
    case 400:
      return "Некорректный запрос. Проверьте данные";
    case 401:
      return "Сессия истекла. Войдите по ссылке из Telegram-бота";
    case 403:
      return "Доступ запрещён";
    case 404:
      return "Запись не найдена";
    case 409:
      return "Конфликт: запись уже существует или изменена";
    case 429:
      return "Слишком много запросов. Попробуйте позже";
    default:
      return status >= 500 ? "Ошибка сервера. Попробуйте позже" : "Не удалось выполнить запрос";
  }
}

function withBase(path: string): string {
  return `${API_BASE_URL}${path}`;
}

function mergeHeaders(base: HeadersInit | undefined, extra: Record<string, string> | undefined): HeadersInit {
  const headers = new Headers(base);
  headers.set("X-Admin-Client", "english-saas-admin");
  for (const [key, value] of Object.entries(extra ?? {})) headers.set(key, value);
  return headers;
}

async function parseJson(response: Response): Promise<unknown> {
  if (response.status === 204) return null;
  return response.json().catch(() => null);
}

function serverMessage(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as Record<string, unknown>;
  for (const key of ["error", "message", "detail"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (value && typeof value === "object") {
      const nested = (value as Record<string, unknown>).message;
      if (typeof nested === "string" && nested.trim()) return nested.trim();
    }
  }
  return "";
}

function serverCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const value = (payload as Record<string, unknown>).code;
  return typeof value === "string" ? value : undefined;
}

/** Keep API errors in Russian even if the server replies with English text. */
function localizeServerMessage(message: string, status: number): string {
  if (/[А-Яа-яЁё]/.test(message)) return message;
  const lower = message.toLowerCase();
  if (/expired|invalid token|bad token|token/.test(lower)) return "Ссылка недействительна или устарела";
  if (/forbidden|denied|permission|not admin|role/.test(lower)) return "Доступ запрещён: недостаточно прав";
  if (/not found/.test(lower)) return "Запись не найдена";
  if (/rate limit|too many/.test(lower)) return "Слишком много запросов. Попробуйте позже";
  return defaultStatusMessage(status);
}

/** List responses may be a bare array or wrapped in { items/users/promos/... }. */
export function listFrom<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (!payload || typeof payload !== "object") return [];
  const record = payload as Record<string, unknown>;
  for (const candidate of [key, "items", "data", "results", "rows", "entries", "logs", "events", "records"]) {
    const value = record[candidate];
    if (Array.isArray(value)) return value as T[];
    if (value && typeof value === "object") {
      const nested = listFrom<T>(value, key);
      if (nested.length) return nested;
    }
  }
  if (record.data && typeof record.data === "object") return listFrom<T>(record.data, key);
  return [];
}

export function totalFrom(payload: unknown, fallback: number): number {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  for (const key of ["total", "count", "totalCount"]) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  }
  if (record.data && typeof record.data === "object" && record.data !== record) return totalFrom(record.data, fallback);
  return fallback;
}

export function objectFrom<T>(payload: unknown, key: string): T {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const nested = record[key];
    if (nested && typeof nested === "object") return nested as T;
    const wrapped = record.data;
    if (wrapped && typeof wrapped === "object") return objectFrom<T>(wrapped, key);
  }
  return payload as T;
}

let accessToken: string | null = null;
let tokenExpiresAt: string | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function getTokenExpiresAt(): string | null {
  return tokenExpiresAt;
}

export function setAccessToken(token: string, expiresAt?: string | null): void {
  accessToken = token;
  tokenExpiresAt = expiresAt ?? null;
}

export function clearSession(): void {
  accessToken = null;
  tokenExpiresAt = null;
  refreshInFlight = null;
}

function applyTokens(payload: unknown): boolean {
  if (!payload || typeof payload !== "object") return false;
  const record = payload as Record<string, unknown>;
  const token = record.accessToken;
  if (typeof token !== "string" || !token) return false;
  setAccessToken(token, typeof record.expiresAt === "string" ? record.expiresAt : null);
  return true;
}

/** Refresh cookies live on the API origin; one request at a time. */
export function refreshAccessToken(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const response = await fetch(withBase("/api/auth/admin-refresh"), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });
        if (!response.ok) {
          clearSession();
          return false;
        }
        const payload = await parseJson(response);
        if (!applyTokens(payload)) {
          clearSession();
          return false;
        }
        return true;
      } catch {
        clearSession();
        return false;
      }
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

/** Restore a session after page reload using the http-only refresh cookie. */
export function restoreSession(): Promise<boolean> {
  return refreshAccessToken();
}

type RequestOptions = {
  auth?: boolean;
  retryOnUnauthorized?: boolean;
};

async function request<T>(path: string, init: RequestInit = {}, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  const retry = options.retryOnUnauthorized ?? auth;
  const send = () =>
    fetch(withBase(path), {
      ...init,
      credentials: "include",
      headers: mergeHeaders(init.headers, auth && accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined),
    });

  let response: Response;
  try {
    response = await send();
  } catch {
    throw new ApiError(0, "Не удалось связаться с сервером. Проверьте соединение");
  }

  if (response.status === 401 && auth && retry) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      try {
        response = await send();
      } catch {
        throw new ApiError(0, "Не удалось связаться с сервером. Проверьте соединение");
      }
    }
  }

  if (!response.ok) {
    const payload = await parseJson(response);
    const message = serverMessage(payload);
    throw new ApiError(
      response.status,
      message ? localizeServerMessage(message, response.status) : defaultStatusMessage(response.status),
      { code: serverCode(payload) },
    );
  }

  return (await parseJson(response)) as T;
}

function jsonRequest<T>(path: string, method: string, body: unknown, options?: RequestOptions): Promise<T> {
  return request<T>(
    path,
    { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    options,
  );
}

function validated<T>(result: { success: true; data: T } | { success: false; error: { issues: readonly ValidationIssue[] } }): T {
  if (result.success) return result.data;
  throw new ApiError(400, validationMessage(result.error.issues), { issues: result.error.issues });
}

export type AdminUserPatchInput = {
  status?: "ACTIVE" | "BLOCKED";
  neuronBonus?: number;
  planCode?: "FREE" | "START" | "PRO";
};

export type AdminPromoCreateInput = {
  code: string;
  kind: PromoKind;
  planCode?: "START" | "PRO";
  neurons?: number;
  maxUses?: number;
  expiresAt?: string;
};

export type AdminPromoPatchInput = {
  isActive?: boolean;
  maxUses?: number;
  expiresAt?: string | null;
};

export type AdminPlanPatchInput = {
  name?: string;
  description?: string | null;
  priceMinor?: number;
  isActive?: boolean;
  features?: string[];
  limits?: { lessonsPerDay: number | null; neuronsPerDay: number };
};

export type AdminPlanCreateInput = {
  code: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currency: string;
  interval: string;
  isActive: boolean;
  features: string[];
  limits: { lessonsPerDay: number | null; neuronsPerDay: number };
};

export type AdminExpenseCreateInput = {
  amount: number;
  category: string;
  note?: string;
  spentAt?: string;
};

export type AdminExercisePatchInput = {
  prompt?: string;
  points?: number;
  payload?: Record<string, unknown>;
};

export type AdminCourseCreateInput = {
  title: string;
  slug?: string;
  level?: string;
  published?: boolean;
};

export type AdminModuleCreateInput = {
  courseId: string;
  title: string;
  order?: number;
};

export type AdminLessonCreateInput = {
  moduleId: string;
  title: string;
  order?: number;
  published?: boolean;
};

function assertLocal(value: boolean, message: string): void {
  if (!value) throw new ApiError(400, message);
}

export type Paginated<T> = { items: T[]; total: number };

function queryString(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export const api = {
  auth: {
    /** Exchange the one-time Telegram link token for an access token. */
    async loginWithToken(token: string): Promise<AdminLoginResponse> {
      assertLocal(Boolean(token), "Ссылка недействительна: токен отсутствует");
      const payload = await request<unknown>(
        "/api/auth/login-link",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        },
        { auth: false, retryOnUnauthorized: false },
      );
      // The login endpoint returns the full envelope { accessToken, expiresAt, user }.
      // Do not unwrap `user` here — that would discard the access token.
      const response = payload as AdminLoginResponse;
      if (!response || typeof response !== "object" || !response.user || !applyTokens(response)) {
        throw new ApiError(401, "Ссылка недействительна или устарела");
      }
      return response;
    },
    restoreSession,
    async me(): Promise<AdminLoginResponse["user"]> {
      const payload = await request<unknown>("/api/admin/me");
      return objectFrom<AdminLoginResponse["user"]>(payload, "user");
    },
    clear: clearSession,
  },
  admin: {
    async overview(): Promise<AdminOverviewDto> {
      return objectFrom<AdminOverviewDto>(await request<unknown>("/api/admin/overview"), "overview");
    },
    async users(params: { query?: string; limit?: number; offset?: number } = {}): Promise<Paginated<AdminUserDto>> {
      const payload = await request<unknown>(`/api/admin/users${queryString(params)}`);
      const items = listFrom<AdminUserDto>(payload, "users");
      return { items, total: totalFrom(payload, items.length) };
    },
    updateUser(id: string, input: AdminUserPatchInput): Promise<AdminUserDto> {
      const patch = validated(adminUserPatchSchema.safeParse(input));
      return jsonRequest<AdminUserDto>(`/api/admin/users/${encodeURIComponent(id)}`, "PATCH", patch);
    },

    promos: {
      async list(): Promise<AdminPromoDto[]> {
        return listFrom<AdminPromoDto>(await request<unknown>("/api/admin/promos"), "promos");
      },
      create(input: AdminPromoCreateInput): Promise<AdminPromoDto> {
        const payload = validated(adminPromoCreateSchema.safeParse(input));
        return jsonRequest<AdminPromoDto>("/api/admin/promos", "POST", payload);
      },
      update(id: string, input: AdminPromoPatchInput): Promise<AdminPromoDto> {
        const payload = validated(adminPromoPatchSchema.safeParse(input));
        return jsonRequest<AdminPromoDto>(`/api/admin/promos/${encodeURIComponent(id)}`, "PATCH", payload);
      },
      remove(id: string): Promise<void> {
        return request<void>(`/api/admin/promos/${encodeURIComponent(id)}`, { method: "DELETE" });
      },
    },

    plans: {
      async list(): Promise<AdminPlanDto[]> {
        return listFrom<AdminPlanDto>(await request<unknown>("/api/admin/plans"), "plans");
      },
      create(input: AdminPlanCreateInput): Promise<AdminPlanDto> {
        assertLocal(Boolean(input.code.trim()) && Boolean(input.name.trim()), "Укажите код и название тарифа");
        assertLocal(input.priceMinor >= 0, "Цена не может быть отрицательной");
        return jsonRequest<AdminPlanDto>("/api/admin/plans", "POST", input);
      },
      update(id: string, input: AdminPlanPatchInput): Promise<AdminPlanDto> {
        const payload = validated(adminPlanPatchSchema.safeParse(input));
        return jsonRequest<AdminPlanDto>(`/api/admin/plans/${encodeURIComponent(id)}`, "PATCH", payload);
      },
      remove(id: string): Promise<void> {
        return request<void>(`/api/admin/plans/${encodeURIComponent(id)}`, { method: "DELETE" });
      },
    },

    subscriptions: {
      async list(): Promise<AdminSubscriptionDto[]> {
        return listFrom<AdminSubscriptionDto>(await request<unknown>("/api/admin/subscriptions"), "subscriptions");
      },
      cancel(id: string): Promise<AdminSubscriptionDto> {
        return jsonRequest<AdminSubscriptionDto>(`/api/admin/subscriptions/${encodeURIComponent(id)}/cancel`, "POST", {});
      },
      revoke(id: string): Promise<void> {
        return request<void>(`/api/admin/subscriptions/${encodeURIComponent(id)}`, { method: "DELETE" });
      },
    },

    async finance(days = 30): Promise<AdminFinanceDto> {
      const payload = await request<unknown>(`/api/admin/finance${queryString({ days })}`);
      return objectFrom<AdminFinanceDto>(payload, "finance");
    },

    expenses: {
      async list(): Promise<AdminExpenseDto[]> {
        return listFrom<AdminExpenseDto>(await request<unknown>("/api/admin/expenses"), "expenses");
      },
      create(input: AdminExpenseCreateInput): Promise<AdminExpenseDto> {
        const payload = validated(adminExpenseCreateSchema.safeParse(input));
        return jsonRequest<AdminExpenseDto>("/api/admin/expenses", "POST", payload);
      },
      remove(id: string): Promise<void> {
        return request<void>(`/api/admin/expenses/${encodeURIComponent(id)}`, { method: "DELETE" });
      },
    },

    async audit(): Promise<AdminAuditDto[]> {
      return listFrom<AdminAuditDto>(await request<unknown>("/api/admin/audit"), "audit");
    },

    async content(): Promise<AdminCourseDto[]> {
      return listFrom<AdminCourseDto>(await request<unknown>("/api/admin/content"), "courses");
    },
    courses: {
      create(input: AdminCourseCreateInput): Promise<AdminCourseDto> {
        assertLocal(Boolean(input.title.trim()), "Укажите название курса");
        return jsonRequest<AdminCourseDto>("/api/admin/courses", "POST", input);
      },
    },
    modules: {
      create(input: AdminModuleCreateInput): Promise<unknown> {
        assertLocal(Boolean(input.courseId) && Boolean(input.title.trim()), "Укажите курс и название модуля");
        return jsonRequest<unknown>("/api/admin/modules", "POST", input);
      },
    },
    lessons: {
      create(input: AdminLessonCreateInput): Promise<unknown> {
        assertLocal(Boolean(input.moduleId) && Boolean(input.title.trim()), "Укажите модуль и название урока");
        return jsonRequest<unknown>("/api/admin/lessons", "POST", input);
      },
    },
    exercises: {
      update(id: string, input: AdminExercisePatchInput): Promise<unknown> {
        const payload = validated(adminExercisePatchSchema.safeParse(input));
        return jsonRequest<unknown>(`/api/admin/exercises/${encodeURIComponent(id)}`, "PATCH", payload);
      },
      remove(id: string): Promise<void> {
        return request<void>(`/api/admin/exercises/${encodeURIComponent(id)}`, { method: "DELETE" });
      },
    },

    /** Test-redeem a promo code for the logged-in admin account. */
    async redeem(code: string): Promise<unknown> {
      const payload = validated(promoRedeemSchema.safeParse({ code }));
      return jsonRequest<unknown>("/api/promos/redeem", "POST", payload);
    },
  },
};

export { formatValidationIssues };
