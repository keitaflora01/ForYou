import { notFound } from "next/navigation";
import { getOrCreateGuestSession } from "@/lib/guest-session";
import { getCardById, getActiveTemplateById } from "@/services/card.service";
import { CardEditor } from "@/components/editor/card-editor";
import { RecipientType } from "@/generated/prisma/enums";

type EditorPageProps = {
  params: Promise<{ templateId: string }>;
  searchParams: Promise<{ cardId?: string | string[] }>;
};

export default async function EditorPage({ params, searchParams }: EditorPageProps) {
  const [{ templateId }, query] = await Promise.all([params, searchParams]);
  const template = await getActiveTemplateById(templateId);
  if (!template) notFound();

  const session = await getOrCreateGuestSession();
  const requestedCardId = Array.isArray(query.cardId) ? query.cardId[0] : query.cardId;
  const card = requestedCardId ? await getCardById(requestedCardId, session.id) : null;
  if (requestedCardId && (!card || card.templateId !== templateId || card.status !== "DRAFT")) notFound();

  const customization = card?.customization;
  const colors = customization && typeof customization === "object" && !Array.isArray(customization)
    ? customization as { backgroundColor?: unknown; textColor?: unknown; vertical?: unknown; horizontal?: unknown }
    : {};

  return (
    <main className="min-h-screen bg-red-50/40 px-4 py-6 sm:px-6">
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
    </main>
  );
}