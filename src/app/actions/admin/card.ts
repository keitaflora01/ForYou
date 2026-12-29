"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { setCardArchived } from "@/services/admin/admin-card.service";
import { toActionError, type AdminActionResult } from "./shared";

/** Archivage / restauration d'une carte (aucune suppression, historique commercial conservé). */
export async function setCardArchivedAction(id: string, archived: boolean): Promise<AdminActionResult> {
  await requireAdmin();
  try {
    await setCardArchived(String(id), archived === true);
    revalidatePath("/gestion_foryou/cards");
    revalidatePath(`/gestion_foryou/cards/${id}`);
    return { ok: true, message: archived ? "Carte archivée." : "Carte restaurée en brouillon." };
  } catch (error) {
    return toActionError("archive-card", error);
  }
}
