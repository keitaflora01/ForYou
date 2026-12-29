"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { createCategory, deleteCategory, setCategoryActive, updateCategory } from "@/services/admin/admin-category.service";
import { imageFromForm, storePublicImage } from "@/services/admin/admin-media";
import { bool, revalidateCatalog, str, toActionError, type AdminActionResult, type AdminFormState } from "./shared";

export async function saveCategoryAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const id = str(form, "id");
  let notice: string;
  try {
    const input = {
      name: str(form, "name"),
      slug: str(form, "slug") || undefined,
      description: str(form, "description") || undefined,
      position: Number(str(form, "position") || 0),
      isActive: bool(form, "isActive"),
    };
    const file = imageFromForm(form, "image");
    const imageKey = file ? await storePublicImage(file, "categories") : null;
    if (id) {
      await updateCategory(id, input, { key: imageKey, remove: bool(form, "removeImage") });
      notice = "Catégorie mise à jour.";
    } else {
      await createCategory(input, imageKey);
      notice = "Catégorie créée.";
    }
    revalidateCatalog();
  } catch (error) {
    return toActionError("save-category", error);
  }
  redirect(`/gestion_foryou/categories?notice=${encodeURIComponent(notice)}`);
}

export async function toggleCategoryAction(id: string, isActive: boolean): Promise<AdminActionResult> {
  await requireAdmin();
  try {
    await setCategoryActive(String(id), isActive === true);
    revalidateCatalog();
    return { ok: true, message: isActive ? "Catégorie activée." : "Catégorie désactivée : elle n’apparaît plus sur le site." };
  } catch (error) {
    return toActionError("toggle-category", error);
  }
}

export async function deleteCategoryAction(id: string, reassignToId?: string): Promise<AdminActionResult> {
  await requireAdmin();
  try {
    const { reassigned } = await deleteCategory(String(id), reassignToId ? String(reassignToId) : undefined);
    revalidateCatalog();
    return { ok: true, message: reassigned ? `Catégorie supprimée, ${reassigned} modèle(s) réaffecté(s).` : "Catégorie supprimée." };
  } catch (error) {
    return toActionError("delete-category", error);
  }
}
