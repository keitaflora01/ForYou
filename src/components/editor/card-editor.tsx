"use client";

import { useState, useTransition } from "react";
import { saveCardDraft } from "@/app/actions/card";
import { RecipientType } from "@/generated/prisma/enums";

const recipientOptions: [RecipientType, string][] = [
  [RecipientType.PAPA, "Papa"], [RecipientType.MAMAN, "Maman"],
  [RecipientType.AMOUREUX, "Amoureux"], [RecipientType.AMOUREUSE, "Amoureuse"],
  [RecipientType.FRERE, "Frère"], [RecipientType.SOEUR, "Sœur"],
  [RecipientType.AMI, "Ami"], [RecipientType.AMIE, "Amie"],
  [RecipientType.ENFANT, "Enfant"], [RecipientType.COLLEGUE, "Collègue"], [RecipientType.AUTRE, "Autre"],
];

type Props = { templateId: string; templateTitle: string; templateDescription: string | null; category: string; cardId?: string; initialName?: string; initialType?: RecipientType; initialMessage?: string; initialBackground?: string; initialText?: string };

export function CardEditor(props: Props) {
  const [name, setName] = useState(props.initialName ?? "");
  const [type, setType] = useState<RecipientType>(props.initialType ?? RecipientType.AUTRE);
  const [message, setMessage] = useState(props.initialMessage ?? "");
  const [background, setBackground] = useState(props.initialBackground ?? "#fff7ed");
  const [text, setText] = useState(props.initialText ?? "#292524");
  const [cardId, setCardId] = useState(props.cardId);
  const [feedback, setFeedback] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    formData.set("recipientName", name);
    formData.set("recipientType", type);
    formData.set("customMessage", message);
    formData.set("backgroundColor", background);
    formData.set("textColor", text);
    startTransition(async () => {
      setFeedback("Enregistrement en cours…");
      const result = await saveCardDraft(formData, props.templateId, cardId);
      if (result.ok) {
        setCardId(result.cardId);
        setFeedback("Brouillon enregistré.");
        window.history.replaceState(null, "", `/edit/${props.templateId}?cardId=${result.cardId}`);
      } else setFeedback(result.error);
    });
  }

  return <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.1fr_0.9fr]">
    <section aria-label="Aperçu en direct" className="order-1 lg:sticky lg:top-8 lg:self-start">
      <div className="mx-auto flex aspect-[3/4] w-full max-w-md items-center justify-center rounded-3xl p-8 shadow-xl" style={{ backgroundColor: background }}>
        <div className="flex h-full w-full flex-col items-center justify-center rounded-2xl border border-current/10 px-8 text-center" style={{ color: text }}>
          <span className="text-xs font-semibold uppercase tracking-[0.2em] opacity-70">{props.category} · ForYou</span>
          <h2 className="mt-6 font-serif text-3xl font-semibold">{props.templateTitle}</h2>
          <p className="mt-8 text-lg font-medium">{name || "Nom du destinataire"}</p>
          <p className="mt-3 max-h-40 overflow-auto whitespace-pre-wrap text-base leading-7">{message || "Votre message personnalisé apparaîtra ici…"}</p>
        </div>
      </div>
      <p className="mx-auto mt-3 max-w-md text-center text-xs text-stone-500">Aperçu indicatif. Le rendu final haute résolution sera généré lors d’une étape ultérieure.</p>
    </section>

    <section className="order-2 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-green-700">{props.category}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-900">Personnalisez votre carte</h1>
      <p className="mt-2 text-stone-600">Modèle : {props.templateTitle}{props.templateDescription ? ` — ${props.templateDescription}` : ""}</p>
      <form action={submit} className="mt-7 space-y-5">
        <label className="block text-sm font-medium text-stone-800">Nom du destinataire<input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-stone-300 px-3 outline-none focus-visible:ring-2 focus-visible:ring-green-700" /></label>
        <label className="block text-sm font-medium text-stone-800">Destinataire<select value={type} onChange={(e) => setType(e.target.value as RecipientType)} className="mt-2 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 focus-visible:ring-2 focus-visible:ring-green-700">{recipientOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="block text-sm font-medium text-stone-800">Votre message<textarea required maxLength={500} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-2 block w-full resize-y rounded-lg border border-stone-300 p-3 outline-none focus-visible:ring-2 focus-visible:ring-green-700" /><span className="mt-1 block text-right text-xs text-stone-500">{message.length}/500</span></label>
        <fieldset className="grid grid-cols-2 gap-4"><legend className="mb-3 text-sm font-medium text-stone-800">Couleurs de l’aperçu</legend><label className="text-sm text-stone-600">Fond<input aria-label="Couleur de fond" type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="mt-2 block h-11 w-full cursor-pointer rounded border border-stone-300 p-1" /></label><label className="text-sm text-stone-600">Texte<input aria-label="Couleur du texte" type="color" value={text} onChange={(e) => setText(e.target.value)} className="mt-2 block h-11 w-full cursor-pointer rounded border border-stone-300 p-1" /></label></fieldset>
        <button disabled={pending} className="min-h-12 w-full rounded-xl bg-green-700 px-5 font-semibold text-white transition hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:opacity-60">{pending ? "Enregistrement…" : cardId ? "Enregistrer les modifications" : "Enregistrer mon brouillon"}</button>
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-stone-600">{feedback}</p>
      </form>
    </section>
  </div>;
}
