"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Heart } from "lucide-react";

export type TemplateItem = {
  id: string;
  title: string;
  description: string | null;
  previewImageKey: string;
};

export default function TemplateCard({ template }: { template: TemplateItem }) {
  const [liked, setLiked] = useState(false);

  return (
    <div className="group relative">
      <Link href={`/edit/${template.id}`} className="block">
        <div className="relative aspect-3/4 overflow-hidden rounded-2xl bg-slate-100 shadow-sm transition duration-300 group-hover:-translate-y-1 group-hover:shadow-xl">
          <Image
            src={`/${template.previewImageKey}`}
            alt={template.title}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
            className="object-cover"
          />

          <span className="absolute inset-x-4 bottom-4 translate-y-2 rounded-full bg-red-600 py-2.5 text-center text-sm font-semibold text-white opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            Personnaliser
          </span>
        </div>

        <p className="mt-3 font-semibold text-slate-800">{template.title}</p>
      </Link>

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