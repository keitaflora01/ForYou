"use client";

import { useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { events, type CardColor, type Template } from "@/lib/events";

const styles: Record<CardColor, string> = {
  red: "bg-linear-to-br from-red-600 to-red-400 text-white",
  pink: "bg-linear-to-br from-pink-100 to-red-100 text-red-700",
  white: "border border-red-100 bg-white text-red-700",
  dark: "bg-linear-to-br from-slate-800 to-slate-600 text-white",
};

export default function TemplateCard({ template }: { template: Template }) {
  const [liked, setLiked] = useState(false);
  const eventLabel = events.find((e) => e.slug === template.event)?.label;

  return (
    <div className="group relative">
      <Link href={`/edit?modele=${template.id}`} className="block">
        {/* Aperçu de la carte */}
        <div
          className={`relative flex aspect-3/4 flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl px-6 text-center shadow-sm transition duration-300 group-hover:-translate-y-1 group-hover:shadow-xl ${styles[template.color]}`}
        >
          <span className="text-xs font-semibold uppercase tracking-widest opacity-70">
            {eventLabel}
          </span>
          <span className="text-xl font-bold leading-tight">{template.title}</span>
          <span className="h-px w-10 bg-current opacity-40" />
          <span className="text-xs opacity-70">Avec toute mon affection</span>

          {/* Badges */}
          <div className="absolute left-3 top-3 flex gap-1">
            {template.isNew && (
              <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
                Nouveau
              </span>
            )}
            {template.tags.includes("animee") && (
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-semibold text-white">
                Animée
              </span>
            )}
          </div>

          {/* Texte qui apparaît au survol */}
          <span className="absolute inset-x-4 bottom-4 translate-y-2 rounded-full bg-red-600 py-2.5 text-sm font-semibold text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            Personnaliser
          </span>
        </div>

        <p className="mt-3 font-semibold text-slate-800">{template.title}</p>
      </Link>

      {/* Coeur favori */}
      <button
        type="button"
        aria-label="Ajouter aux favoris"
        onClick={() => setLiked(!liked)}
        className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-white/90 shadow-sm transition-colors hover:bg-white"
      >
        <Heart className={`size-4 ${liked ? "fill-red-600 text-red-600" : "text-slate-500"}`} />
      </button>
    </div>
  );
}