"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createAICardAction } from "@/app/actions/ai-card";
import { recipientOptions } from "@/components/editor/card-editor";
import { RecipientType } from "@/generated/prisma/enums";

const MAX_PHOTO_MB = 5;
const field = "mt-2 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 outline-none focus-visible:ring-2 focus-visible:ring-green-700";

const languages = [["fr", "Français"], ["en", "Anglais"], ["es", "Espagnol"], ["pt", "Portugais"], ["de", "Allemand"], ["it", "Italien"], ["ar", "Arabe"]] as const;
const styles = ["Élégant et minimaliste", "Artistique", "Romantique", "Moderne", "Premium", "Floral", "Naturel", "Festif", "Éditorial", "Illustration traditionnelle", "Aquarelle", "Papier découpé", "Composition photographique"];
const photoModes = [
  ["none", "Sans photo", "Une carte entièrement illustrée."],
  ["photo", "Avec ma photo", "Votre photo est placée telle quelle dans la carte."],
  ["artistic", "Photo + composition artistique", "Le décor est pensé autour de votre photo."],
] as const;

export function AICreateForm() {
  const router = useRouter();
  const [photoMode, setPhotoMode] = useState<(typeof photoModes)[number][0]>("none");
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError("");
    const file = formData.get("photo");
    if (photoMode !== "none") {
      if (!(file instanceof File) || file.size === 0) return setError("Ajoutez une photo ou choisissez « Sans photo ».");
      if (file.size > MAX_PHOTO_MB * 1024 * 1024) return setError(`La photo dépasse ${MAX_PHOTO_MB} Mo.`);
    } else formData.delete("photo");
    formData.set("photoMode", photoMode);

    startTransition(async () => {
      const result = await createAICardAction(formData);
      if (!result.ok) return setError(result.error);
      router.push(`/creer/${result.cardId}`);
    });
  }

  return (
    <form action={submit} className="space-y-6">
      <label className="block text-sm font-medium text-stone-800">Décrivez votre carte
        <textarea name="description" required minLength={10} maxLength={1500} rows={6} className={`${field} py-2`}
          placeholder="Ex. : Je veux souhaiter joyeux anniversaire à ma grande sœur. Elle m’a beaucoup soutenue dans les moments difficiles. Je veux quelque chose de touchant, mais pas trop long." />
        <span className="mt-1 block text-xs text-stone-500">Occasion, relation, souvenirs, qualités, ton souhaité… Plus vous donnez de détails, plus la carte sera personnelle.</span>
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-stone-800">Nom du destinataire
          <input name="recipientName" required maxLength={100} className={field} />
        </label>
        <label className="block text-sm font-medium text-stone-800">Destinataire
          <select name="recipientType" defaultValue={RecipientType.AUTRE} className={field}>
            {recipientOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-stone-800">Langue du message
          <select name="language" defaultValue="fr" className={field}>
            {languages.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-stone-800">Style (facultatif)
          <select name="stylePreference" defaultValue="" className={field}>
            <option value="">Laisser l’IA choisir</option>
            {styles.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-stone-800">Photo personnelle (facultative)</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {photoModes.map(([value, label, hint]) => (
            <label key={value} className={`cursor-pointer rounded-xl border p-3 text-sm ${photoMode === value ? "border-green-700 bg-green-50" : "border-stone-200"}`}>
              <input type="radio" name="photoModeChoice" value={value} checked={photoMode === value} onChange={() => setPhotoMode(value)} className="sr-only" />
              <span className="font-semibold text-stone-900">{label}</span>
              <span className="mt-1 block text-stone-600">{hint}</span>
            </label>
          ))}
        </div>
        {photoMode !== "none" && (
          <label className="mt-3 block text-sm text-stone-700">Votre photo (JPEG, PNG ou WebP, {MAX_PHOTO_MB} Mo max)
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-2" />
            <span className="mt-1 block text-xs text-stone-500">Votre photo est conservée telle quelle : l’IA ne recrée ni ne modifie jamais votre visage.</span>
          </label>
        )}
      </fieldset>

      <button disabled={pending} className="min-h-12 w-full rounded-xl bg-green-700 px-5 font-semibold text-white transition hover:bg-green-800 disabled:opacity-60">
        {pending ? "Préparation de votre carte…" : "Créer ma carte avec l’IA"}
      </button>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-red-700">{error}</p>
    </form>
  );
}
