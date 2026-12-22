"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Search, RotateCcw, WandSparkles, ArrowRight } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import TemplateCard, { type TemplateItem } from "@/components/template/template-card";

export default function TemplatesBrowser({
  templates,
  eventLabel,
}: {
  templates: TemplateItem[];
  eventLabel: string;
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(
    () => templates.filter((t) => t.title.toLowerCase().includes(search.toLowerCase())),
    [templates, search],
  );

  return (
    <>
      <div className="sticky top-0 z-20 border-b border-slate-100 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center px-6 py-4">
          <div className="relative w-full lg:w-72">
            <Search className="absolute left-4 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un modèle"
              className="h-10 rounded-full bg-slate-100 pl-10"
            />
          </div>
        </div>
      </div>

      <section className="mx-auto w-full max-w-7xl px-6 py-12">
        <h2 className="text-3xl font-bold text-slate-800">À personnaliser</h2>
        <p className="mt-1 text-sm text-slate-500">
          {filtered.length} modèle{filtered.length > 1 ? "s" : ""} pour {eventLabel}
        </p>

        <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-4">
          <Link
            href="/creer"
            className="flex aspect-3/4 flex-col items-center justify-center gap-3 rounded-2xl bg-linear-to-br from-red-700 to-red-400 px-6 text-center text-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl"
          >
            <span className="flex size-12 items-center justify-center rounded-full bg-white/20">
              <WandSparkles className="size-6" />
            </span>
            <span className="text-xl font-bold">Crée avec lIA</span>
            <span className="text-sm text-white/80">Décris ta carte, lIA la crée pour toi.</span>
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

        {filtered.length === 0 && (
          <div className="mt-8 flex flex-col items-center gap-4 rounded-3xl bg-slate-50 py-16 text-center">
            <Search className="size-10 text-slate-300" />
            <p className="text-lg font-semibold text-slate-800">Aucun modèle trouvé</p>
            <Button onClick={() => setSearch("")} className="rounded-full bg-red-600 hover:bg-red-700">
              <RotateCcw className="size-4" />
              Effacer la recherche
            </Button>
          </div>
        )}
      </section>
    </>
  );
}