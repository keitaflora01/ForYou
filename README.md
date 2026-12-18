This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.


keita@nfs-server:~/Bureau/projet_solution/ForYou$ pnpm exec prisma migrate dev --name init_foryou --config prisma7.config.ts
Loaded Prisma config from prisma7.config.ts.

Prisma schema loaded from prisma/schema.prisma.
Datasource "db": PostgreSQL database "foryou_db", schema "public" at "localhost:5432"

Already in sync, no schema change or pending migration was found.

keita@nfs-server:~/Bureau/projet_solution/ForYou$ pnpm exec prisma studio --config prisma7.config.ts
Loaded Prisma config from prisma7.config.ts.


## Prisma Studio is running at
pnpm exec prisma studio --config prisma7.config.ts



## Génération IA des cartes

Parcours : `/creer` (description, destinataire, langue, photo facultative) → `/creer/[cardId]` (éditeur en calques).

| Rôle | Fournisseur | Modèle (variable) |
| --- | --- | --- |
| Compréhension, textes (3 variantes), analyse photo, direction artistique | Gemini (`@google/genai`) | `GEMINI_MODEL` (défaut `gemini-3.5-flash`) |
| Décor de la carte (sans texte, sans visage) | Cloudflare Workers AI (REST) | `CLOUDFLARE_IMAGE_MODEL` (défaut `@cf/black-forest-labs/flux-1-schnell`) |

Variables requises : `GEMINI_API_KEY`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`.
Variables optionnelles : `GEMINI_TIMEOUT_MS`, `GEMINI_CONCEPT_THINKING` (`LOW` par défaut), `CLOUDFLARE_IMAGE_STEPS` (4, max 8),
`AI_SESSION_CONCEPTS_PER_DAY` (3), `AI_SESSION_IMAGES_PER_DAY` (6), `AI_GLOBAL_CONCEPTS_PER_DAY` (18), `AI_GLOBAL_IMAGES_PER_DAY` (50),
`AI_REFERENCE_DIRS` (`cardsModel`), `STORAGE_LOCAL_DIR` (`.storage`).

> Quota gratuit Gemini constaté : **20 requêtes / jour / modèle**. L'analyse des références consomme ce même quota.

Commandes :

```bash
pnpm ai:references          # inventorie public/cardsModel et analyse les images nouvelles ou modifiées (cache en base)
pnpm ai:references --scan   # inventaire seul, sans appel IA
pnpm ai:references --force  # réanalyse toutes les références
pnpm test                   # tests unitaires (fournisseurs simulés)
pnpm test:integration       # base PostgreSQL réelle + fournisseurs simulés (nettoie ses propres données)
pnpm test:live              # appels RÉELS Gemini + Cloudflare (consomme le quota gratuit)
```

Les photos personnelles et les décors générés sont stockés hors de `public/` (pilote local `.storage/`) et servis
uniquement à la session propriétaire via `/api/cards/[cardId]/assets/[assetId]`.
