import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTemplateBySlug } from "@/services/template.service";

type ModelPageProps = {
  params: Promise<{ slug: string }>;
};

const audienceLabels: Record<string, string> = {
  PAPA: "Papa",
  MAMAN: "Maman",
  AMOUREUX: "Amoureux",
  AMOUREUSE: "Amoureuse",
  FRERE: "Frère",
  SOEUR: "Sœur",
  AMI: "Ami",
  AMIE: "Amie",
  ENFANT: "Enfant",
  COLLEGUE: "Collègue",
  AUTRE: "Tout public",
};

export async function generateMetadata({ params }: ModelPageProps): Promise<Metadata> {
  const { slug } = await params;
  const template = await getTemplateBySlug(slug);

  if (!template) return { title: "Modèle introuvable | ForYou" };

  return {
    title: `${template.title} | ForYou`,
    description: template.description ?? `Découvrez le modèle ${template.title} et personnalisez votre carte sur ForYou.`,
  };
}

export default async function TemplateDetailPage({ params }: ModelPageProps) {
  const { slug } = await params;
  const template = await getTemplateBySlug(slug);

  if (!template) notFound();

  return (
    <main className="min-h-screen bg-white px-5 py-10 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <Link href="/modeles" className="inline-flex rounded text-sm font-medium text-green-700 hover:text-green-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-700">
          <span aria-hidden="true" className="mr-2">←</span> Retour aux modèles
        </Link>

        <div className="mt-8 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="mx-auto w-full max-w-md">
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-3xl border border-stone-200 bg-gradient-to-br from-rose-50 via-amber-50 to-emerald-50 p-8 shadow-xl shadow-stone-200/60">
              <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-white/80 bg-white/60 px-8 text-center backdrop-blur-sm">
                <span className="text-xs font-semibold uppercase tracking-[0.22em] text-green-800">ForYou · {template.category.name}</span>
                <span className="mt-5 max-w-xs font-serif text-3xl font-semibold leading-tight text-stone-800">{template.title}</span>
                <span className="mt-6 h-px w-12 bg-green-700/50" />
                <span className="mt-5 text-sm text-stone-500">Aperçu bientôt disponible</span>
              </div>
            </div>
          </div>

          <section className="py-2">
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-green-700">{template.category.name}</p>
            <h1 className="mt-3 text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl">{template.title}</h1>
            <p className="mt-5 whitespace-pre-line text-lg leading-8 text-stone-600">
              {template.description || "Personnalisez ce modèle pour créer une carte qui vous ressemble."}
            </p>

            {template.targetAudience && (
              <div className="mt-7">
                <h2 className="text-sm font-semibold text-stone-900">Idéal pour</h2>
                <p className="mt-2 inline-flex rounded-full bg-green-50 px-4 py-2 text-sm font-medium text-green-800">
                  {audienceLabels[template.targetAudience] ?? "Tout public"}
                </p>
              </div>
            )}

            <Link
              href={`/edit/${template.id}`}
              className="mt-9 inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-green-700 px-6 py-3 text-center font-semibold text-white transition hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-green-700 sm:w-auto"
            >
              Personnaliser cette carte
            </Link>
            <p className="mt-3 text-sm text-stone-500">La personnalisation commence tout de suite, sans créer de compte.</p>
          </section>
        </div>
      </div>
    </main>
  );
}
