import Image from "next/image";
import Link from "next/link";
import { getActiveCategories } from "@/services/category.service";

export const metadata = {
  title: "Nos modèles de cartes | ForYou",
  description: "Découvrez nos modèles de cartes personnalisables pour toutes les occasions.",
};

export default async function ModelesPage() {
  const categories = await getActiveCategories();

  return (
    <main className="min-h-screen bg-white px-5 py-12">
      <div className="mx-auto max-w-7xl">
        <header className="mb-12 text-center">
          <span className="text-sm font-semibold uppercase tracking-widest text-red-600">
            Le catalogue ForYou
          </span>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900">
            Des cartes pour chaque occasion
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-gray-500">
            Découvrez nos modèles et créez des cartes uniques pour les personnes qui comptent pour vous.
          </p>
        </header>

        {categories.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-12 text-center">
            <h2 className="text-xl font-semibold text-gray-800">Notre catalogue arrive bientôt</h2>
            <p className="mt-2 text-gray-500">Nous préparons de beaux modèles pour vous.</p>
          </div>
        ) : (
          <div className="space-y-14">
            {categories.map((category) => (
              <section key={category.id}>
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h2 className="text-2xl font-bold text-gray-900">{category.name}</h2>
                    {category.description && (
                      <p className="mt-1 text-sm text-gray-500">{category.description}</p>
                    )}
                  </div>
                  <Link href={`/modeles/${category.slug}`} className="text-sm text-red-600 hover:underline">
                    {category.templates.length} modèle(s) · Voir tout
                  </Link>
                </div>

                {category.templates.length === 0 ? (
                  <p className="text-sm text-gray-400">Les modèles de cette catégorie arrivent bientôt.</p>
                ) : (
                  <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
                    {category.templates.map((template) => (
                      <Link
                        key={template.id}
                        href={`/edit/${template.id}`}
                        className="group overflow-hidden rounded-2xl border border-gray-100 bg-white transition hover:-translate-y-1 hover:shadow-lg"
                      >
                        <div className="relative aspect-[3/4] bg-gray-100">
                          <Image
                            src={`/${template.previewImageKey}`}
                            alt={template.title}
                            fill
                            sizes="(min-width: 1024px) 25vw, 50vw"
                            className="object-cover"
                          />
                        </div>
                        <div className="p-4">
                          <h3 className="font-semibold text-gray-900 group-hover:text-red-600">
                            {template.title}
                          </h3>
                          {template.description && (
                            <p className="mt-1 line-clamp-2 text-sm text-gray-500">{template.description}</p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}