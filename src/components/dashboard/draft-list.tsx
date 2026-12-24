import Link from "next/link";
import { mediaUrl } from "@/lib/media";
import type { getSessionCards } from "@/services/dashboard.service";

type Props = { cards: Awaited<ReturnType<typeof getSessionCards>> };

export function DraftList({ cards }: Props) {
  if (cards.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-gray-300 p-10 text-center">
        <p className="text-gray-500">Tu n’as pas encore de carte.</p>
        <Link href="/modeles" className="mt-4 inline-block rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white">Choisir un modèle</Link>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
      {cards.map((card) => {
        const isAI = card.origin === "AI";
        const href = isAI ? `/creer/${card.id}` : card.templateId ? `/edit/${card.templateId}?cardId=${card.id}` : null;
        const image = isAI ? `/api/cards/${card.id}/preview` : card.previewImageKey ? (mediaUrl(card.previewImageKey) ?? `/${card.previewImageKey}`) : null;

        return (
          <li key={card.id} className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="aspect-[3/4] bg-gray-100">
              {image && <img src={image} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="p-4">
              <h3 className="truncate font-semibold text-gray-900">{card.title ?? "Carte sans titre"}</h3>
              <p className="truncate text-sm text-gray-500">Pour {card.recipientName}</p>
              {card.status === "DRAFT" && href && (
                <Link href={href} className="mt-2 inline-block text-sm font-semibold text-red-600 hover:underline">Continuer</Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}