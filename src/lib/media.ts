/**
 * Séparation des fichiers dans le stockage :
 *  - public/templates/…   images publiques des modèles     → servies à tous via /api/media/…
 *  - public/categories/…  visuels publics des catégories    → servies à tous via /api/media/…
 *  - cards/<id>/photo-…   photos personnelles des clients   → session propriétaire ou admin uniquement
 *  - cards/<id>/background-… fonds générés par l'IA         → session propriétaire ou admin uniquement
 *  - downloads/…          fichiers finaux (à venir)         → admin / propriétaire après paiement
 */
export const PUBLIC_MEDIA_PREFIXES = ["public/templates/", "public/categories/"] as const;

export function isPublicMediaKey(key: string): boolean {
  return PUBLIC_MEDIA_PREFIXES.some((p) => key.startsWith(p)) && !key.includes("..");
}

/** URL d'affichage d'une image publique (clé de stockage ou chemin déjà présent dans public/). */
export function mediaUrl(key: string | null | undefined): string | null {
  if (!key) return null;
  if (isPublicMediaKey(key)) return `/api/media/${key}`;
  if (key.startsWith("/") && !key.startsWith("//")) return key;
  return null;
}
