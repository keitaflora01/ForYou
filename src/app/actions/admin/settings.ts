"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { updatePlatformSettings } from "@/services/settings.service";
import { bool, str, toActionError, type AdminFormState } from "./shared";

export async function saveSettingsAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  try {
    await updatePlatformSettings({
      siteName: str(form, "siteName"),
      siteDescription: str(form, "siteDescription"),
      showTemplateCount: bool(form, "showTemplateCount"),
      adminPageSize: Number(str(form, "adminPageSize")),
      newTemplatesActiveByDefault: bool(form, "newTemplatesActiveByDefault"),
      newCategoriesActiveByDefault: bool(form, "newCategoriesActiveByDefault"),
    }, admin.email);
    revalidatePath("/modeles");
    revalidatePath("/gestion_foryou", "layout");
    return { ok: true, message: "Paramètres enregistrés." };
  } catch (error) {
    return toActionError("save-settings", error);
  }
}
