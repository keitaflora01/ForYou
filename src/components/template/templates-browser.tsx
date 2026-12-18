"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Search, RotateCcw, ChevronDown, WandSparkles, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import TemplateCard from "./template-card";
import type { CardColor, Tag, Template } from "@/lib/events";

const chips: { label: string; tag: Tag | null }[] = [
  { label: "Tous", tag: null },
  { label: "Avec photo", tag: "photo" },
  { label: "Animées", tag: "animee" },
  { label: "Minimalistes", tag: "minimaliste" },
  { label: "Familiales", tag: "familiale" },
];

const colors: { name: CardColor; label: string; dot: string }[] = [
  { name: "red", label: "Rouge", dot: "bg-red-600" },
  { name: "pink", label: "Rose", dot: "bg-pink-200" },
  { name: "white", label: "Blanc", dot: "bg-white border border-slate-300" },
  { name: "dark", label: "Foncé", dot: "bg-slate-800" },
];

export default function TemplatesBrowser({
  templates,
  eventLabel,
}: {
  templates: Template[];
  eventLabel: string;
}) {
  const [search, setSearch] = useState("");
  const [tag, setTag] = useState<Tag | null>(null);
  const [color, setColor] = useState<CardColor | null>(null);
  const [sort, setSort] = useState<"populaires" | "nouveautes">("populaires");

  const filtered = useMemo(() => {
    return templates
      .filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
      .filter((t) => !tag || t.tags.includes(tag))
      .filter((t) => !color || t.color === color)
      .sort((a, b) => (sort === "populaires" ? b.popularity - a.popularity : b.id - a.id));
  }, [templates, search, tag, color, sort]);

  function reset() {
    setSearch("");
    setTag(null);
    setColor(null);
    setSort("populaires");
  }

  return (
    <>
      {/* Barre de filtres (reste collée en haut quand on scrolle) */}
      <div className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-4 lg:flex-row lg:items-center">
          {/* Recherche */}
          <div className="relative w-full lg:w-64">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un modèle"
              className="h-10 rounded-full bg-slate-100 pl-10"
            />
          </div>

          {/* Chips */}
          <div className="flex gap-2 overflow-x-auto lg:flex-1">
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setTag(chip.tag)}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  tag === chip.tag
                    ? "border-slate-800 bg-slate-800 text-white"
                    : "border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Couleurs + tri */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-500">Couleur</span>
              {colors.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-label={c.label}
                  onClick={() => setColor(color === c.name ? null : c.name)}
                  className={`size-5 rounded-full ${c.dot} ${
                    color === c.name ? "ring-2 ring-slate-800 ring-offset-2" : ""
                  }`}
                />
              ))}
            </div>

            <div className="relative">
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as "populaires" | "nouveautes")}
                aria-label="Trier les modèles"
                className="h-10 appearance-none rounded-full border border-slate-200 bg-white pl-4 pr-9 text-sm font-medium text-slate-700"
              >
                <option value="populaires">Populaires</option>
                <option value="nouveautes">Nouveautés</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Grille */}
      <section className="mx-auto w-full max-w-7xl px-6 py-12">
        <h2 className="text-3xl font-bold text-slate-800">À personnaliser</h2>
        <p className="mt-1 text-sm text-slate-500">
          {filtered.length} modèle{filtered.length > 1 ? "s" : ""} pour {eventLabel}
        </p>

        {filtered.length === 0 ? (
          <div className="mt-12 flex flex-col items-center gap-4 rounded-3xl bg-slate-50 py-20 text-center">
            <Search className="size-10 text-slate-300" />
            <p className="text-lg font-semibold text-slate-800">Aucun modèle trouvé</p>
            <p className="text-slate-500">Essaie avec dautres filtres.</p>
            <Button onClick={reset} className="rounded-full bg-red-600 hover:bg-red-700">
              <RotateCcw className="size-4" />
              Réinitialiser les filtres
            </Button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
            {/* Carte spéciale IA */}
            <Link
              href="/edit"
              className="flex aspect-3/4 flex-col items-center justify-center gap-3 rounded-2xl bg-linear-to-br from-red-700 to-red-400 px-6 text-center text-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-white/20">
                <WandSparkles className="size-6" />
              </span>
              <span className="text-xl font-bold">Crée avec lIA</span>
              <span className="text-sm text-white/80">
                Décris ta carte, lIA la crée pour toi.
              </span>
              <span className="mt-2 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-red-700">
                Imaginer ma carte
                <ArrowRight className="size-4" />
              </span>
            </Link>

            {filtered.map((template, index) => (
              <motion.div
                key={template.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.4, delay: (index % 4) * 0.08 }}
              >
                <TemplateCard template={template} />
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}