import sharp from "sharp";
import { sniffImageType } from "@/lib/image-validation";
import { AIServiceError } from "./errors";
import type { StructuredGenerator } from "./gemini.service";
import { referenceAnalysisSchema, type ReferenceAnalysis } from "./schemas";

/** Analyse, sélection et résumé des références (fonctions pures, sans accès base de données). */

const REFERENCE_SYSTEM_INSTRUCTION = `Tu es directeur artistique spécialisé dans les cartes de vœux et la papeterie haut de gamme.
On te montre une carte existante qui sert de RÉFÉRENCE D'INSPIRATION pour une plateforme de création de cartes.
Analyse sa conception visuelle : composition, palette (couleurs hexadécimales réelles observées), textures, disposition et hiérarchie des textes, illustrations, décorations, ambiance, et ce qui la rend professionnelle et naturelle.
Règles :
- Décris des principes de conception transférables, jamais une recette pour copier cette carte.
- Ne recopie pas le texte écrit sur la carte ; décris seulement sa place et sa hiérarchie.
- Ne mentionne aucune marque, signature ni personne identifiable.
- Réponds en français, de façon concise et concrète.`;

/** Analyse une image de référence (aucun accès base de données). */
export async function analyzeReferenceImage(bytes: Buffer, generator: StructuredGenerator): Promise<ReferenceAnalysis> {
  if (!sniffImageType(bytes)) throw new AIServiceError("INVALID_INPUT", "Image de référence illisible.");
  // Copie réduite uniquement pour l'analyse (économie de jetons) ; le fichier d'origine n'est pas touché.
  const preview = await sharp(bytes).rotate().resize({ width: 768, height: 768, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  return generator.generate({
    systemInstruction: REFERENCE_SYSTEM_INSTRUCTION,
    temperature: 0.3,
    thinkingLevel: "LOW",
    schema: referenceAnalysisSchema,
    parts: [
      { inlineData: { mimeType: "image/jpeg", data: preview.toString("base64") } },
      { text: "Analyse cette carte de référence selon le schéma demandé." },
    ],
  });
}

export type ReferenceDigestItem = {
  id: string;
  path: string;
  categories: string[];
  styles: string[];
  analysis: ReferenceAnalysis;
};

function normalize(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

const CATEGORY_SYNONYMS: Record<string, string[]> = {
  anniversaire: ["anniversaire", "birthday", "ans", "fete ses", "souffle"],
  mariage: ["mariage", "wedding", "noces", "union", "fiancailles"],
  amour: ["amour", "love", "cherie", "cheri", "saint-valentin", "valentin", "couple", "amoureux", "amoureuse"],
  "félicitations": ["felicitations", "bravo", "reussite", "diplome", "examen", "promotion", "succes"],
  remerciements: ["merci", "remerci", "gratitude", "reconnaissance"],
  "condoléances": ["condoleances", "deuil", "deces", "sympathie", "disparu"],
  professionnel: ["professionnel", "entreprise", "client", "collegue", "equipe", "hotel", "societe"],
  "noël": ["noel", "christmas", "fetes de fin"],
  "nouvel an": ["nouvel an", "bonne annee", "new year", "voeux", "annee"],
  naissance: ["naissance", "bebe", "bapteme", "nouveau-ne"],
  "fête des mères": ["fete des meres", "maman", "mere"],
  "fête des pères": ["fete des peres", "papa", "pere"],
};

/** Classe les références selon leur pertinence pour la description (pure, testable). */
export function selectReferencesForBrief<T extends { categories: string[]; styles: string[] }>(
  references: T[],
  brief: string,
  max = 12,
): T[] {
  const text = normalize(brief);
  const scored = references.map((ref, index) => {
    let score = 0;
    for (const category of ref.categories) {
      const key = normalize(category);
      const synonyms = CATEGORY_SYNONYMS[category] ?? CATEGORY_SYNONYMS[key] ?? [key];
      if (synonyms.some((s) => text.includes(s))) score += 3;
    }
    for (const style of ref.styles) if (text.includes(normalize(style))) score += 2;
    return { ref, score, index };
  });
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.slice(0, max).map((s) => s.ref);
}

/** Résumé compact injecté dans le prompt de direction artistique (pas d'image renvoyée). */
export function formatReferenceDigest(references: ReferenceDigestItem[]): string {
  if (references.length === 0) return "Aucune référence analysée disponible.";
  return references.map((r) => {
    const a = r.analysis;
    return [
      `[${r.id}] occasions: ${r.categories.join(", ")} | styles: ${r.styles.join(", ")}`,
      `  ambiance: ${a.mood}`,
      `  composition: ${a.composition}`,
      `  palette: ${a.palette.map((p) => p.hex).join(" ")}`,
      `  principes: ${a.designPrinciples.join(" ; ")}`,
      `  finitions: ${a.professionalTouches.slice(0, 3).join(" ; ")}`,
    ].join("\n");
  }).join("\n");
}

