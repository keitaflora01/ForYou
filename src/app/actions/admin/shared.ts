import "server-only";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { AdminError } from "@/services/admin/admin-common";

/** État renvoyé aux formulaires d'administration. */
export type AdminFormState = { ok: boolean; message?: string; fieldErrors?: Record<string, string> } | null;
export type AdminActionResult = { ok: true; message: string } | { ok: false; message: string };

export function toActionError(context: string, error: unknown): { ok: false; message: string; fieldErrors?: Record<string, string> } {
  if (error instanceof AdminError) return { ok: false, message: error.message };
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
      const key = issue.path.join(".");
      if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return { ok: false, message: error.issues[0]?.message ?? "Données invalides.", fieldErrors };
  }
  console.error(`[admin] ${context} failed:`, error instanceof Error ? error.name : typeof error);
  return { ok: false, message: "L’opération a échoué. Réessayez dans un instant." };
}

/** Rafraîchit le catalogue public après une modification de catégorie ou de modèle. */
export function revalidateCatalog() {
  revalidatePath("/");
  revalidatePath("/modeles");
  revalidatePath("/modeles/[slug]", "page");
  revalidatePath("/edit/[templateId]", "page");
  revalidatePath("/gestion_foryou", "layout");
}

export const str = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
export const bool = (form: FormData, key: string) => form.get(key) === "on" || form.get(key) === "true";
