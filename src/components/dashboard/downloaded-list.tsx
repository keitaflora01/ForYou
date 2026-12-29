import type { getSessionDownloads } from "@/services/dashboard.service";

type Props = { downloads: Awaited<ReturnType<typeof getSessionDownloads>> };

export function DownloadedList({ downloads }: Props) {
  if (downloads.length === 0) return <p className="text-sm text-gray-500">Aucun téléchargement pour le moment.</p>;

  return (
    <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white">
      {downloads.map((d) => (
        <li key={d.id} className="flex justify-between gap-3 p-4 text-sm">
          <span className="truncate text-gray-900">{d.card.title ?? "Carte"} pour {d.card.recipientName}</span>
          <span className="shrink-0 text-gray-500">{d.format}, {d.downloadedAt.toLocaleDateString("fr-FR")}</span>
        </li>
      ))}
    </ul>
  );
}