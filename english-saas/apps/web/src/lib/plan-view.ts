import { starsForRubles } from "@english-saas/shared";

type PlanView = { priceMinor: number; limits: unknown };

export function planStars(priceMinor: number): number {
  return priceMinor > 0 ? starsForRubles(priceMinor / 100) : 0;
}

/** Features are edited in the admin panel; fall back to limits if empty. */
export function planFeatures(value: unknown, plan: PlanView): string[] {
  const fromAdmin = Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
    : [];
  if (fromAdmin.length) return fromAdmin;

  const limits = (plan.limits ?? {}) as { lessonsPerDay?: number | null; neuronsPerDay?: number };
  const stars = planStars(plan.priceMinor);
  return [
    limits.lessonsPerDay === null ? "Безлимитные уроки" : `${limits.lessonsPerDay ?? 0} уроков в день`,
    `${limits.neuronsPerDay ?? 0} нейронов в день`,
    ...(stars > 0 ? [`${stars} ⭐/мес`] : []),
  ];
}
