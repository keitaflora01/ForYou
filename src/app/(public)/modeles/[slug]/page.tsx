import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChevronRight,
  Sparkles,
  Snowflake,
  PartyPopper,
  Heart,
  Cake,
  Flower2,
  Medal,
  type LucideIcon,
} from "lucide-react";
import { events } from "@/lib/events";
import { getActiveTemplates } from "@/services/template.service";
import TemplatesBrowser from "@/components/template/templates-browser";
import {Suspense} from "react";

const icons: Record<string, LucideIcon> = {
  noel: Snowflake,
  "nouvel-an": PartyPopper,
  amour: Heart,
  anniversaire: Cake,
  "fete-des-meres": Flower2,
  "fete-des-peres": Medal,
};

async function EventContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const event = events.find((e) => e.slug === slug);
  if (!event)notFound();

  const dbTemplates = await getActiveTemplates(slug);
  const eventTemplates = dbTemplates.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    previewImageKey: t.previewImageKey,
  }));

  const Icon = icons[slug] ?? Sparkles;
  const others = events.filter((e) => e.slug !== slug);

  return (
    <main>
      <div className="mx-auto w-full max-w-7xl px-6 pt-6">
        <nav className="flex items-center gap-2 text-sm text-slate-500">
          <Link href="/" className="hover:text-red-600">Accueil</Link>
          <ChevronRight className="size-4" />
          <span className="font-medium text-slate-800">{event.label}</span>
        </nav>

        <section className="mt-6 mb-10 flex items-center justify-between overflow-hidden rounded-3xl bg-linear-to-br from-red-50 via-white to-red-100 px-8 py-12 lg:px-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-xs font-semibold text-red-700 shadow-sm">
              <Sparkles className="size-3.5" />
              {eventTemplates.length} modèles à découvrir
            </span>
            <h1 className="mt-4 text-5xl font-extrabold tracking-tight text-slate-800 lg:text-6xl">
              {event.title}
            </h1>
            <p className="mt-3 max-w-md text-lg text-slate-500">{event.description}</p>
            <p className="mt-5 flex items-center gap-2 text-sm text-slate-600">
              <Sparkles className="size-4 text-red-600" />
              Télécharge ta carte pour <strong className="text-slate-800">100 FCFA</strong>
            </p>
          </div>

          <div className="hidden size-56 shrink-0 items-center justify-center rounded-full bg-white/70 md:flex">
            <Icon className="size-24 text-red-200" />
          </div>
        </section>
      </div>

      <TemplatesBrowser templates={eventTemplates} eventLabel={event.label} />

      <section className="mx-auto w-full max-w-7xl px-6 pb-20">
        <h2 className="text-3xl font-bold text-slate-800">Autres occasions</h2>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {others.map((other) => {
            const OtherIcon = icons[other.slug] ?? Sparkles;
            return (
              <Link
                key={other.slug}
                href={`/modeles/${other.slug}`}
                className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 p-6 text-center transition hover:-translate-y-1 hover:border-red-200 hover:shadow-md"
              >
                <span className="flex size-12 items-center justify-center rounded-full bg-red-50">
                  <OtherIcon className="size-6 text-red-600" />
                </span>
                <span className="font-semibold text-slate-800">{other.label}</span>
              </Link>
            );
          })}
        </div>
      </section>
    </main>
  );
}

export default function EventPage(props: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-6 py-12">
          <div className="h-48 animate-pulse rounded-3xl bg-slate-100" />
        </div>
      }
    >
      <EventContent {...props} />
    </Suspense>
  );
}