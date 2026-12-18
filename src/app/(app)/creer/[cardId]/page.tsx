import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CardEditor } from "@/components/editor/card-editor";
import { getCurrentGuestSession } from "@/lib/guest-session";
import { getAICardForEditor } from "@/services/ai/ai-card-orchestrator.service";

type Props = { params: Promise<{ cardId: string }> };

async function AIEditorContent({ params }: Props) {
  const { cardId } = await params;
  const session = await getCurrentGuestSession();
  if (!session) notFound();
  const card = await getAICardForEditor(cardId, session.id);
  if (!card) notFound();

  return (
    <CardEditor
      cardId={card.id}
      initialName={card.recipientName}
      initialType={card.recipientType}
      ai={{
        cardId: card.id,
        customization: card.customization,
        variants: card.variants,
        artSummary: card.artSummary,
        conceptStatus: card.conceptStatus,
        backgroundStatus: card.backgroundStatus,
      }}
    />
  );
}

export default function AICardEditorPage(props: Props) {
  return (
    <main className="min-h-screen bg-stone-50 px-4 py-8 sm:px-6 sm:py-12">
      <Suspense fallback={<p className="mx-auto max-w-6xl text-stone-500">Chargement de votre carte…</p>}>
        <AIEditorContent {...props} />
      </Suspense>
    </main>
  );
}
