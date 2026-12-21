import "server-only";

import { z } from "zod";

/** Outils communs aux listes d'administration : pagination, recherche et dates côté serveur. */

export type SearchParams = Record<string, string | string[] | undefined>;

export function param(params: SearchParams, key: string): string {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function pageFrom(params: SearchParams): number {
  const n = Number.parseInt(param(params, "page"), 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000) : 1;
}

export function enumParam<T extends string>(params: SearchParams, key: string, values: readonly T[]): T | undefined {
  const v = param(params, key);
  return (values as readonly string[]).includes(v) ? (v as T) : undefined;
}

/** Intervalle de dates (inclusif) à partir de ?from=AAAA-MM-JJ&to=AAAA-MM-JJ. */
export function dateRange(params: SearchParams): { gte?: Date; lt?: Date } | undefined {
  const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
  const from = day.safeParse(param(params, "from"));
  const to = day.safeParse(param(params, "to"));
  if (!from.success && !to.success) return undefined;
  const range: { gte?: Date; lt?: Date } = {};
  if (from.success) range.gte = new Date(`${from.data}T00:00:00`);
  if (to.success) {
    const end = new Date(`${to.data}T00:00:00`);
    end.setDate(end.getDate() + 1);
    range.lt = end;
  }
  return range;
}

export type Paginated<T> = { items: T[]; total: number; page: number; pageSize: number; pageCount: number };

export function paginate<T>(items: T[], total: number, page: number, pageSize: number): Paginated<T> {
  return { items, total, page, pageSize, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Slug URL : minuscules, sans accents, tirets. */
export function slugify(text: string): string {
  return text
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "-")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const slugSchema = z.string().trim().min(2, "Le slug doit contenir au moins 2 caractères.").max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug invalide : lettres minuscules, chiffres et tirets uniquement.");

/** Erreur métier affichable telle quelle à l'administrateur. */
export class AdminError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminError";
  }
}
