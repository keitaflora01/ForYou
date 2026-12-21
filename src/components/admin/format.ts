/** Formats d'affichage déterministes (même rendu serveur et client). */
const TZ = "Africa/Douala";

const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });
const dateOnly = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: TZ });
const integer = new Intl.NumberFormat("fr-FR");

export const fmtDateTime = (d: Date | string | null | undefined) => (d ? dateTime.format(new Date(d)) : "—");
export const fmtDate = (d: Date | string | null | undefined) => (d ? dateOnly.format(new Date(d)) : "—");
export const fmtInt = (n: number) => integer.format(n);
export const fmtMoney = (amount: number, currency: string) => `${integer.format(amount)} ${currency === "XAF" ? "FCFA" : currency}`;
export const fmtBytes = (n: number) => (n < 1024 * 1024 ? `${Math.round(n / 1024)} Ko` : `${(n / 1024 / 1024).toFixed(1)} Mo`);
export const shortId = (id: string) => `${id.slice(0, 8)}…`;

export const RECIPIENT_LABELS: Record<string, string> = {
  PAPA: "Papa", MAMAN: "Maman", AMOUREUX: "Amoureux", AMOUREUSE: "Amoureuse", FRERE: "Frère", SOEUR: "Sœur",
  AMI: "Ami", AMIE: "Amie", ENFANT: "Enfant", COLLEGUE: "Collègue", AUTRE: "Autre",
};

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Brouillon", READY: "Prête", ARCHIVED: "Archivée",
  PENDING: "En attente", PROCESSING: "En cours", COMPLETED: "Réussi", FAILED: "Échoué",
  EXPIRED: "Expiré", REFUNDED: "Remboursé",
  TEMPLATE: "Modèle", AI: "IA",
  CARD_CONCEPT: "Texte + direction", BACKGROUND_IMAGE: "Image de fond",
  PERSONAL_PHOTO: "Photo personnelle", AI_BACKGROUND: "Fond IA",
  ADMIN: "Administrateur", USER: "Utilisateur",
};
