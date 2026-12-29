"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, ChevronDown, Download, Pencil, Sparkles, User, Users, WandSparkles,
  AlignVerticalJustifyStart, AlignVerticalJustifyCenter, AlignVerticalJustifyEnd,
  AlignHorizontalJustifyStart, AlignHorizontalJustifyCenter, AlignHorizontalJustifyEnd,
  type LucideIcon,
} from "lucide-react";
import { saveCardDraft } from "@/app/actions/card";
import { generateBackgroundAction, generateConceptAction, saveAICardAction } from "@/app/actions/ai-card";
import { RecipientType } from "@/generated/prisma/enums";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { AILayerControls, AILayeredPreview, type AIEditorData } from "./ai-layers";

export const recipientOptions: [RecipientType, string][] = [
  [RecipientType.PAPA, "Papa"], [RecipientType.MAMAN, "Maman"],
  [RecipientType.AMOUREUX, "Amoureux"], [RecipientType.AMOUREUSE, "Amoureuse"],
  [RecipientType.FRERE, "Frère"], [RecipientType.SOEUR, "Sœur"],
  [RecipientType.AMI, "Ami"], [RecipientType.AMIE, "Amie"],
  [RecipientType.ENFANT, "Enfant"], [RecipientType.COLLEGUE, "Collègue"], [RecipientType.AUTRE, "Autre"],
];

type Vertical = "top" | "center" | "bottom";
type Horizontal = "left" | "center" | "right";

type TemplateProps = {
  templateId: string; templateTitle: string; templateDescription: string | null; category: string;
  categorySlug: string; previewImage: string;
  cardId?: string; initialName?: string; initialType?: RecipientType; initialMessage?: string;
  initialBackground?: string; initialText?: string;
  initialVertical?: Vertical; initialHorizontal?: Horizontal; ai?: undefined;
};
/** Mode « carte IA » : mêmes champs destinataire et couleurs, plus les calques (décor, photo, textes). */
type AIProps = { ai: AIEditorData; cardId: string; initialName: string; initialType: RecipientType };
type Props = TemplateProps | AIProps;

export function CardEditor(props: Props) {
  if (props.ai) return <AIModeEditor {...props} />;
  return <TemplateModeEditor {...props} />;
}

const verticalClass: Record<Vertical, string> = { top: "items-start", center: "items-center", bottom: "items-end" };
const horizontalClass: Record<Horizontal, string> = {
  left: "justify-start text-left", center: "justify-center text-center", right: "justify-end text-right",
};
const verticalOptions = [
  { value: "top", label: "Haut", Icon: AlignVerticalJustifyStart },
  { value: "center", label: "Centre", Icon: AlignVerticalJustifyCenter },
  { value: "bottom", label: "Bas", Icon: AlignVerticalJustifyEnd },
] as const;
const horizontalOptions = [
  { value: "left", label: "Gauche", Icon: AlignHorizontalJustifyStart },
  { value: "center", label: "Centre", Icon: AlignHorizontalJustifyCenter },
  { value: "right", label: "Droite", Icon: AlignHorizontalJustifyEnd },
] as const;

function StepTitle({ n, text }: { n: number; text: string }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-semibold text-slate-800">
      <span className="flex size-7 items-center justify-center rounded-full bg-red-600 text-sm font-bold text-white">{n}</span>
      {text}
    </h2>
  );
}

function PositionPicker<T extends string>({ options, value, onChange }: {
  options: readonly { value: T; label: string; Icon: LucideIcon }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {options.map(({ value: v, label, Icon }) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={`flex flex-col items-center gap-1 rounded-xl border py-2 text-xs font-medium transition-colors ${
            value === v ? "border-red-600 bg-red-50 text-red-700" : "border-slate-200 text-slate-600 hover:border-red-300"
          }`}
        >
          <Icon className="size-4" />
          {label}
        </button>
      ))}
    </div>
  );
}

function TemplateModeEditor(props: TemplateProps) {
  const [name, setName] = useState(props.initialName ?? "");
  const [type, setType] = useState<RecipientType>(props.initialType ?? RecipientType.AUTRE);
  const [message, setMessage] = useState(props.initialMessage ?? "");
  const [vertical, setVertical] = useState<Vertical>(props.initialVertical ?? "center");
  const [horizontal, setHorizontal] = useState<Horizontal>(props.initialHorizontal ?? "center");
  const [cardId, setCardId] = useState(props.cardId);
  const [feedback, setFeedback] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    formData.set("recipientName", name);
    formData.set("recipientType", type);
    formData.set("customMessage", message);
    formData.set("backgroundColor", props.initialBackground ?? "#fff7ed");
    formData.set("textColor", props.initialText ?? "#292524");
    formData.set("vertical", vertical);
    formData.set("horizontal", horizontal);
    startTransition(async () => {
      setFeedback("Enregistrement en cours…");
      const result = await saveCardDraft(formData, props.templateId, cardId);
      if (result.ok) {
        setCardId(result.cardId);
        // TODO : ici, lancer le paiement puis le téléchargement (pas encore fait côté backend)
        setFeedback("Brouillon enregistré.");
        window.history.replaceState(null, "", `/edit/${props.templateId}?cardId=${result.cardId}`);
      } else setFeedback(result.error);
    });
  }

  return (
    <div className="mx-auto max-w-6xl">
     <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href="/" className="text-3xl font-extrabold tracking-tight text-slate-800">
            foryou<span className="text-red-600">.</span>
          </Link>
          <Link
            href={`/modeles/${props.categorySlug}`}
            className="flex items-center gap-2 text-sm font-medium text-slate-700 hover:text-red-600"
          >
            <ArrowLeft className="size-4" />
            Retour aux modèles
          </Link>
        </div>
        <Button form="editor-form" type="submit" disabled={pending} className="rounded-full bg-red-600 px-6 hover:bg-red-700">
          <Download className="size-4" />
          Télécharger ma carte
        </Button>
      </header>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
        <section aria-label="Aperçu en direct" className="lg:sticky lg:top-8 lg:self-start">
          <div className="relative mx-auto aspect-3/4 w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-xl">
            <Image src={`/${props.previewImage}`} alt={props.templateTitle} fill sizes="448px" className="object-cover" priority />
            <div className={`absolute inset-0 flex p-8 ${verticalClass[vertical]} ${horizontalClass[horizontal]}`}>
              <div className="max-w-full rounded-xl bg-white/80 px-4 py-3 backdrop-blur">
                <p className="text-lg font-bold text-red-700">{name || "Nom du destinataire"}</p>
                <p className="mt-1 whitespace-pre-wrap text-base text-slate-800">
                  {message || "Ton message apparaîtra ici…"}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-start gap-3">
            <Sparkles className="size-8 shrink-0 text-red-600" />
            <div>
              <h1 className="text-2xl font-bold text-slate-800">Personnalise ta carte</h1>
              <p className="text-slate-500">Ajoute tes mots et donne vie à ton modèle.</p>
            </div>
          </div>

          <form id="editor-form" action={submit} className="mt-8 space-y-8">
            <div>
              <StepTitle n={1} text="À qui s'adresse ta carte ?" />
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Prénom du destinataire
                  <div className="relative mt-2">
                    <User className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <Input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="h-11 rounded-xl pl-10" />
                  </div>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Relation
                  <div className="relative mt-2">
                    <Users className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as RecipientType)}
                      className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-sm"
                    >
                      {recipientOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-500" />
                  </div>
                </label>
              </div>
            </div>

            <div>
              <StepTitle n={2} text="Comment veux-tu écrire ton message ?" />
              <div className="mt-4 grid grid-cols-2 gap-4">
                <div className="relative rounded-2xl border-2 border-red-600 bg-red-50 p-4 text-center">
                  <span className="absolute -top-2.5 right-3 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">Choisi</span>
                  <Pencil className="mx-auto size-5 text-red-600" />
                  <p className="mt-2 font-semibold text-slate-800">Écrire moi-même</p>
                  <p className="text-xs text-slate-500">Écris librement ton message.</p>
                </div>
                <Link href="/creer" className="rounded-2xl border border-slate-200 p-4 text-center transition-colors hover:border-red-300">
                  <WandSparkles className="mx-auto size-5 text-red-600" />
                  <p className="mt-2 font-semibold text-slate-800">Avec lIA</p>
                  <p className="text-xs text-slate-500">Laisse lIA créer ta carte.</p>
                </Link>
              </div>

              <label className="mt-5 block text-sm font-medium text-slate-700">
                Ton message
                <Textarea required maxLength={500} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-2 rounded-xl" />
                <span className="mt-1 block text-right text-xs text-slate-500">{message.length} / 500</span>
              </label>
            </div>

            <div>
              <StepTitle n={3} text="Position du texte" />
              <div className="mt-4 grid grid-cols-2 gap-4">
                <PositionPicker options={verticalOptions} value={vertical} onChange={setVertical} />
                <PositionPicker options={horizontalOptions} value={horizontal} onChange={setHorizontal} />
              </div>
            </div>

            <div>
              <Button type="submit" disabled={pending} className="h-12 w-full rounded-xl bg-red-600 text-base hover:bg-red-700">
                <Download className="size-5" />
                {pending ? "Enregistrement…" : "Télécharger ma carte"}
              </Button>
              <p className="mt-2 text-center text-xs text-slate-500">Format : PNG / PDF</p>
              <p role="status" aria-live="polite" className="mt-2 min-h-5 text-center text-sm text-slate-600">{feedback}</p>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}


function AIModeEditor({ ai, cardId, initialName, initialType }: AIProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [type, setType] = useState<RecipientType>(initialType);
  const [background, setBackground] = useState(ai.customization.backgroundColor);
  const [text, setText] = useState(ai.customization.textColor);
  const [custom, setCustom] = useState(ai.customization);
  const [feedback, setFeedback] = useState(
    ai.variants.length === 0 && ai.conceptStatus === "FAILED" ? "La dernière génération IA a échoué. Vous pouvez la relancer."
      : ai.variants.length === 0 && ai.conceptStatus === "PROCESSING" ? "Une génération est déjà en cours pour cette carte. Actualisez la page dans un instant."
      : "");
  const [busy, setBusy] = useState<"" | "save" | "background" | "concept">("");
  const [, startTransition] = useTransition();
  const autoStarted = useRef(false);
  const hasConcept = ai.variants.length > 0;

  function runBackground(force: boolean) {
    setBusy("background");
    setFeedback(force ? "Création d’un nouveau décor…" : "Création du décor de votre carte…");
    startTransition(async () => {
      const result = await generateBackgroundAction(cardId, force);
      if (result.ok) {
        setCustom((c) => ({ ...c, backgroundAssetId: result.assetId }));
        setFeedback("Décor prêt.");
      } else setFeedback(result.error);
      setBusy("");
    });
  }

  // Lancement automatique, une seule fois et uniquement si aucune tentative n'a encore eu lieu
  // (une simple actualisation ne relance donc jamais une génération déjà faite ou échouée).
  useEffect(() => {
    const timer = setTimeout(() => {
      if (autoStarted.current) return;
      if (!hasConcept && ai.conceptStatus === null) {
        autoStarted.current = true;
        generateConcept();
      } else if (hasConcept && !custom.backgroundAssetId && ai.backgroundStatus === null) {
        autoStarted.current = true;
        runBackground(false);
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function generateConcept() {
    setBusy("concept");
    setFeedback(hasConcept ? "Rédaction de nouvelles propositions…" : "L’IA analyse votre demande, rédige trois messages et prépare la direction artistique… Cela peut prendre une à deux minutes.");
    startTransition(async () => {
      const result = await generateConceptAction(cardId, hasConcept);
      if (!result.ok) { setFeedback(result.error); setBusy(""); return; }
      if (!hasConcept) { window.location.reload(); return; }
      setFeedback("Nouvelles propositions disponibles ci-dessous.");
      setBusy("");
      router.refresh();
    });
  }

  function save() {
    setBusy("save");
    setFeedback("Enregistrement en cours…");
    startTransition(async () => {
      const result = await saveAICardAction(cardId, {
        recipientName: name,
        recipientType: type,
        customization: { ...custom, backgroundColor: background, textColor: text },
      });
      setFeedback(result.ok ? "Brouillon enregistré." : result.error);
      setBusy("");
    });
  }

  return <div className="grid grid-cols-1 gap-8 *:min-w-0 lg:grid-cols-[1.1fr_0.9fr]">
    <section aria-label="Aperçu en direct" className="order-1 lg:sticky lg:top-8 lg:self-start">
      <AILayeredPreview cardId={cardId} custom={custom} backgroundColor={background} textColor={text}
        onPhotoChange={(patch) => setCustom((c) => (c.photo ? { ...c, photo: { ...c.photo, ...patch } } : c))} />
      {!custom.backgroundAssetId && <p className="mx-auto mt-3 max-w-md text-center text-xs text-stone-500">{busy === "background" ? "Le décor est en cours de création (environ 10 secondes)…" : "Aucun décor généré pour l’instant."}</p>}
      {ai.artSummary && <p className="mx-auto mt-3 max-w-md text-center text-xs text-stone-500">Direction artistique : {ai.artSummary.style} — {ai.artSummary.concept}</p>}
      <div className="mx-auto mt-4 grid max-w-md gap-2 sm:grid-cols-2">
        <button type="button" disabled={!hasConcept || busy !== ""} onClick={() => runBackground(true)} className="min-h-11 rounded-xl border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 hover:border-stone-500 disabled:opacity-50">{custom.backgroundAssetId ? "Régénérer le décor" : "Générer le décor"}</button>
        <button type="button" disabled={busy !== ""} onClick={generateConcept} className="min-h-11 rounded-xl border border-stone-300 bg-white px-4 text-sm font-medium text-stone-800 hover:border-stone-500 disabled:opacity-50">{hasConcept ? "Nouvelles propositions de texte" : "Lancer la génération IA"}</button>
      </div>
      <p className="mx-auto mt-3 max-w-md text-center text-xs text-stone-500">
        <a href={`/api/cards/${cardId}/preview`} target="_blank" rel="noopener" className="underline hover:text-stone-800">Voir le rendu assemblé (aperçu filigrané, version enregistrée)</a>
      </p>
    </section>

    <section className="order-2 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-widest text-green-700">Création IA</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-900">Personnalisez votre carte</h1>
      <p className="mt-2 text-stone-600">Les textes, la photo et les couleurs restent entièrement modifiables.</p>
      <form action={save} className="mt-7 space-y-5">
        <label className="block text-sm font-medium text-stone-800">Nom du destinataire<input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-stone-300 px-3 outline-none focus-visible:ring-2 focus-visible:ring-green-700" /></label>
        <label className="block text-sm font-medium text-stone-800">Destinataire<select value={type} onChange={(e) => setType(e.target.value as RecipientType)} className="mt-2 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 focus-visible:ring-2 focus-visible:ring-green-700">{recipientOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <AILayerControls data={ai} custom={custom} setCustom={setCustom} />
        <fieldset className="grid grid-cols-2 gap-4"><legend className="mb-3 text-sm font-medium text-stone-800">Couleurs</legend><label className="text-sm text-stone-600">Fond et voile<input aria-label="Couleur de fond et du voile" type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="mt-2 block h-11 w-full cursor-pointer rounded border border-stone-300 p-1" /></label><label className="text-sm text-stone-600">Texte<input aria-label="Couleur du texte" type="color" value={text} onChange={(e) => setText(e.target.value)} className="mt-2 block h-11 w-full cursor-pointer rounded border border-stone-300 p-1" /></label></fieldset>
        <button disabled={busy !== ""} className="min-h-12 w-full rounded-xl bg-green-700 px-5 font-semibold text-white transition hover:bg-green-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 disabled:opacity-60">{busy === "save" ? "Enregistrement…" : "Enregistrer les modifications"}</button>
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-stone-600">{feedback}</p>
      </form>
    </section>
  </div>;
}