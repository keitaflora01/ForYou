import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getCurrentGuestSession } from "@/lib/guest-session";
import { getCardById, getActiveTemplateById } from "@/services/card.service";
import { CardEditor } from "@/components/editor/card-editor";
import { RecipientType } from "@/generated/prisma/enums";

type EditorPageProps = {
  params: Promise<{ templateId: string }>;
  searchParams: Promise<{ cardId?: string | string[] }>;
};

async function EditorContent({ params, searchParams }: EditorPageProps) {
  const [{ templateId }, query] = await Promise.all([params, searchParams]);
  const template = await getActiveTemplateById(templateId);
  if (!template) notFound();

  // On cherche un brouillon seulement si l'adresse contient ?cardId=...
  const requestedCardId = Array.isArray(query.cardId) ? query.cardId[0] : query.cardId;
  let card = null;
  if (requestedCardId) {
    const session = await getCurrentGuestSession();
    card = session ? await getCardById(requestedCardId, session.id) : null;
    if (!card || card.templateId !== templateId || card.status !== "DRAFT") notFound();
  }

  const customization = card?.customization;
  const colors = customization && typeof customization === "object" && !Array.isArray(customization)
    ? customization as { backgroundColor?: unknown; textColor?: unknown; vertical?: unknown; horizontal?: unknown }
    : {};

  return (
    <CardEditor
      templateId={template.id}
      templateTitle={template.title}
      templateDescription={template.description}
      category={template.category.name}
      categorySlug={template.category.slug}
      previewImage={template.previewImageKey}
      cardId={card?.id}
      initialName={card?.recipientName}
      initialType={card?.recipientType ?? RecipientType.AUTRE}
      initialMessage={card?.customMessage}
      initialBackground={typeof colors.backgroundColor === "string" ? colors.backgroundColor : undefined}
      initialText={typeof colors.textColor === "string" ? colors.textColor : undefined}
      initialVertical={colors.vertical === "top" || colors.vertical === "bottom" ? colors.vertical : "center"}
      initialHorizontal={colors.horizontal === "left" || colors.horizontal === "right" ? colors.horizontal : "center"}
    />
  );
}

export default function EditorPage(props: EditorPageProps) {
  return (
    <main className="min-h-screen bg-red-50/40 px-4 py-6 sm:px-6">
      <Suspense fallback={<p className="mx-auto max-w-6xl text-slate-500">Chargement de ta carte…</p>}>
        <EditorContent {...props} />
      </Suspense>
    </main>
  );
}