"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/admin-auth";
import { AdminError } from "@/services/admin/admin-common";
import { imageFromForm, storePublicImage } from "@/services/admin/admin-media";
import { createTemplate, deleteTemplate, setTemplateActive, updateTemplate, type TemplateInput } from "@/services/admin/admin-template.service";
import { bool, revalidateCatalog, str, toActionError, type AdminActionResult, type AdminFormState } from "./shared";

function readTemplateForm(form: FormData): TemplateInput {
  const audience = str(form, "targetAudience");
  return {
    title: str(form, "title"),
    slug: str(form, "slug") || undefined,
    description: str(form, "description") || undefined,
    categoryId: str(form, "categoryId"),
    targetAudience: (audience || null) as TemplateInput["targetAudience"],
    position: Number(str(form, "position") || 0),
    isActive: bool(form, "isActive"),
    baseDesign: {
      version: 1,
      backgroundColor: str(form, "backgroundColor"),
      textColor: str(form, "textColor"),
      accentColor: str(form, "accentColor"),
      fontFamily: str(form, "fontFamily") as TemplateInput["baseDesign"]["fontFamily"],
      layout: str(form, "layout") as TemplateInput["baseDesign"]["layout"],
      defaultMessage: str(form, "defaultMessage") || undefined,
    },
  };
}

export async function saveTemplateAction(_prev: AdminFormState, form: FormData): Promise<AdminFormState> {
  await requireAdmin();
  const id = str(form, "id");
  let target: string;
  try {
    const input = readTemplateForm(form);
    const file = imageFromForm(form, "image");
    if (!id && !file) throw new AdminError("Ajoutez une image de prévisualisation.");
    const imageKey = file ? await storePublicImage(file, "templates") : null;
    if (id) {
      await updateTemplate(id, input, imageKey);
      target = `/gestion_foryou/templates/${id}?notice=${encodeURIComponent("Modèle mis à jour. Les cartes déjà créées conservent leur design.")}`;
    } else {
      const created = await createTemplate(input, imageKey!);
      target = `/gestion_foryou/templates/${created.id}?notice=${encodeURIComponent(input.isActive ? "Modèle créé et publié sur le site." : "Modèle créé (inactif : non visible sur le site).")}`;
    }
    revalidateCatalog();
  } catch (error) {
    return toActionError("save-template", error);
  }
  redirect(target);
}

export async function toggleTemplateAction(id: string, isActive: boolean): Promise<AdminActionResult> {
  await requireAdmin();
  try {
    await setTemplateActive(String(id), isActive === true);
    revalidateCatalog();
    return { ok: true, message: isActive ? "Modèle publié sur le site." : "Modèle désactivé : il n’apparaît plus sur le site." };
  } catch (error) {
    return toActionError("toggle-template", error);
  }
}

export async function deleteTemplateAction(id: string): Promise<AdminActionResult> {
  await requireAdmin();
  try {
    await deleteTemplate(String(id));
    revalidateCatalog();
  } catch (error) {
    return toActionError("delete-template", error);
  }
  redirect(`/gestion_foryou/templates?notice=${encodeURIComponent("Modèle supprimé.")}`);
}
