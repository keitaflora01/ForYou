export type Tag = "photo" | "animee" | "minimaliste" | "familiale";
export type CardColor = "red" | "pink" | "white" | "dark";

export type Template = {
  id: number;
  title: string;
  event: string;
  color: CardColor;
  tags: Tag[];
  isNew?: boolean;
  popularity: number;
};

export const events = [
  { slug: "noel", label: "Noël", title: "Cartes de Noël", description: "Des mots doux, des voeux sincères et un peu de magie à partager." },
  { slug: "nouvel-an", label: "Nouvel An", title: "Cartes du Nouvel An", description: "Souhaite une belle année à ceux que tu aimes." },
  { slug: "saint-valentin", label: "Saint-Valentin", title: "Cartes de Saint-Valentin", description: "Des mots doux pour la personne qui compte." },
  { slug: "anniversaire", label: "Anniversaire", title: "Cartes d'anniversaire", description: "Fais plaisir à quelqu'un le jour de son anniversaire." },
  { slug: "fete-des-meres", label: "Fête des mères", title: "Cartes de la fête des mères", description: "Dis merci à ta maman avec une jolie carte." },
  { slug: "fete-des-peres", label: "Fête des pères", title: "Cartes de la fête des pères", description: "Une carte pour dire merci à ton papa." },
];

// Modèles de test (tu mettras les vrais plus tard)
export const templates: Template[] = [
  { id: 1, title: "Un Noël tout doux", event: "noel", color: "pink", tags: ["minimaliste"], isNew: true, popularity: 90 },
  { id: 2, title: "Les fêtes en famille", event: "noel", color: "red", tags: ["familiale"], isNew: true, popularity: 85 },
  { id: 3, title: "Une belle surprise", event: "noel", color: "white", tags: ["minimaliste"], isNew: true, popularity: 70 },
  { id: 4, title: "Sapin étoilé", event: "noel", color: "red", tags: ["animee"], popularity: 95 },
  { id: 5, title: "Neige et lumières", event: "noel", color: "dark", tags: ["animee"], popularity: 60 },
  { id: 6, title: "Joyeux Noël en photo", event: "noel", color: "white", tags: ["photo"], popularity: 75 },
  { id: 7, title: "Chapeau du Père Noël", event: "noel", color: "pink", tags: ["photo", "familiale"], popularity: 65 },
  { id: 8, title: "Noël rouge classique", event: "noel", color: "red", tags: [], popularity: 80 },

  { id: 9, title: "Bonne année dorée", event: "nouvel-an", color: "dark", tags: ["minimaliste"], popularity: 80 },
  { id: 10, title: "Feux d'artifice", event: "nouvel-an", color: "red", tags: ["animee"], isNew: true, popularity: 90 },
  { id: 11, title: "Nouveau départ", event: "nouvel-an", color: "white", tags: ["photo"], popularity: 60 },

  { id: 12, title: "Coeur rouge", event: "saint-valentin", color: "red", tags: [], popularity: 95 },
  { id: 13, title: "Mon amour", event: "saint-valentin", color: "pink", tags: ["photo"], isNew: true, popularity: 85 },
  { id: 14, title: "Toi et moi", event: "saint-valentin", color: "white", tags: ["minimaliste"], popularity: 70 },

  { id: 15, title: "Ballons de fête", event: "anniversaire", color: "pink", tags: ["animee"], popularity: 90 },
  { id: 16, title: "Joyeux anniversaire", event: "anniversaire", color: "red", tags: ["photo"], popularity: 85 },
  { id: 17, title: "Un an de plus", event: "anniversaire", color: "white", tags: ["minimaliste"], popularity: 60 },

  { id: 18, title: "Bonne fête maman", event: "fete-des-meres", color: "pink", tags: ["familiale"], popularity: 95 },
  { id: 19, title: "Merci maman", event: "fete-des-meres", color: "red", tags: ["photo"], popularity: 80 },
  { id: 20, title: "Fleurs pour toi", event: "fete-des-meres", color: "white", tags: ["minimaliste"], popularity: 70 },

  { id: 21, title: "Merci papa", event: "fete-des-peres", color: "dark", tags: ["familiale"], popularity: 90 },
  { id: 22, title: "Super papa", event: "fete-des-peres", color: "red", tags: ["animee"], popularity: 80 },
  { id: 23, title: "Mon héros", event: "fete-des-peres", color: "white", tags: ["photo"], popularity: 65 },
];