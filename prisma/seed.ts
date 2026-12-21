
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL est absente.");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const categories = [
  {
    name: "Anniversaire",
    slug: "anniversaire",
    description: "Des cartes pour célébrer un anniversaire.",
    position: 1,
  },
  {
    name: "Amour",
    slug: "amour",
    description: "Des cartes pour exprimer ses sentiments.",
    position: 2,
  },
  {
    name: "Noël",
    slug: "noel",
    description: "Des cartes pour partager la magie de Noël.",
    position: 3,
  },
  {
    name: "Nouvel An",
    slug: "nouvel-an",
    description: "Des cartes pour souhaiter une excellente année.",
    position: 4,
  },
  {
    name: "Fête des Mères",
    slug: "fete-des-meres",
    description: "Des cartes pour célébrer les mamans.",
    position: 5,
  },
  {
    name: "Fête des Pères",
    slug: "fete-des-peres",
    description: "Des cartes pour célébrer les papas.",
    position: 6,
  },
  {
    name: "Félicitations",
    slug: "felicitations",
    description: "Des cartes pour célébrer les réussites.",
    position: 7,
  },
  {
    name: "Mariage",
    slug: "mariage",
    description: "Des cartes pour célébrer les unions.",
    position: 8,
  },
];

async function main() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        position: category.position,
      },
      create: category,
    });
  }

  console.log(`Catalogue initialisé : ${categories.length} catégories.`);

  const templates = [
    { title: "Joyeux Noël classique", slug: "noel-classique", category: "noel", image: "cardsModel/noel1.jpeg" },
    { title: "Noël en famille", slug: "noel-famille", category: "noel", image: "cardsModel/noel2.jpeg" },
    { title: "Anniversaire joyeux", slug: "anniversaire-joyeux", category: "anniversaire", image: "cardsModel/anniv1.jpeg" },
    { title: "Anniversaire en fête", slug: "anniversaire-fete", category: "anniversaire", image: "cardsModel/anniv2.jpeg" },
    { title: "Bonne année blanche", slug: "nouvel-an-blanc", category: "nouvel-an", image: "cardsModel/nouvel-an1.jpeg" },
    { title: "Bonne année élégante", slug: "nouvel-an-elegant", category: "nouvel-an", image: "cardsModel/nouvel-an2.jpeg" },
  ];

  for (const [index, t] of templates.entries()) {
    const category = await prisma.category.findUnique({ where: { slug: t.category } });
    if (!category) continue;

    await prisma.template.upsert({
      where: { slug: t.slug },
      update: { title: t.title, previewImageKey: t.image, isActive: true, position: index },
      create: {
        title: t.title,
        slug: t.slug,
        previewImageKey: t.image,
        baseDesign: {},
        isActive: true,
        position: index,
        categoryId: category.id,
      },
    });
  }
}

main()
  .catch((error) => {
    console.error("Erreur pendant le seed :", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
