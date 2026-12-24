import { Suspense } from "react";
import Link from "next/link";
import { DownloadedList } from "@/components/dashboard/downloaded-list";
import { DraftList } from "@/components/dashboard/draft-list";
import { getCurrentGuestSession } from "@/lib/guest-session";
import { getSessionCards, getSessionDownloads } from "@/services/dashboard.service";

export const metadata = { title: "Mes cartes | ForYou" };

async function DashboardContent() {
  const session = await getCurrentGuestSession();
  const [cards, downloads] = session
    ? await Promise.all([getSessionCards(session.id), getSessionDownloads(session.id)])
    : [[], []];

  return (
    <>
      <section>
        <h2 className="mb-5 text-xl font-bold text-gray-900">Mes créations</h2>
        <DraftList cards={cards} />
      </section>
      <section className="mt-12">
        <h2 className="mb-5 text-xl font-bold text-gray-900">Mes téléchargements</h2>
        <DownloadedList downloads={downloads} />
      </section>
    </>
  );
}

export default function DashboardPage() {
  return (
    <main className="min-h-screen bg-white px-5 py-12">
      <div className="mx-auto max-w-6xl">
        <header className="mb-10 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-bold text-gray-900">Mes cartes</h1>
          <Link href="/modeles" className="rounded-full bg-red-600 px-5 py-3 text-sm font-semibold text-white hover:bg-red-700">Nouvelle carte</Link>
        </header>
        <Suspense fallback={<p className="text-gray-500">Chargement de tes cartes…</p>}>
          <DashboardContent />
        </Suspense>
      </div>
    </main>
  );
}