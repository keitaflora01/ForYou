"use client";

import Image from "next/image";
import { useRef, type CSSProperties, type Dispatch, type SetStateAction } from "react";
import type { AICustomization, TextVariant } from "@/services/ai/schemas";

/** Données sérialisables d'une carte IA transmises par le serveur à l'éditeur. */
export type AIEditorData = {
  cardId: string;
  customization: AICustomization;
  variants: TextVariant[];
  artSummary: { concept: string; style: string; palette: string[] } | null;
  conceptStatus: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | null;
  backgroundStatus: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED" | null;
};

type Custom = AICustomization;
type Photo = NonNullable<Custom["photo"]>;

export const assetUrl = (cardId: string, assetId: string) => `/api/cards/${cardId}/assets/${assetId}`;

const FONT_STACKS: Record<Custom["font"], string> = {
  serif: "Georgia, 'Times New Roman', serif",
  sans: "var(--font-inter-tight), Arial, sans-serif",
  script: "'Brush Script MT', 'Segoe Script', cursive",
  handwritten: "var(--font-gochi), cursive",
};
const ZONES: Record<Custom["textZone"], [number, number]> = { top: [7, 40], center: [30, 70], bottom: [58, 95] };
const SHAPE_RADIUS: Record<Photo["shape"], string> = { rect: "0", rounded: "8% / 6.4%", circle: "50%", arch: "50% 50% 0 0 / 40% 40% 0 0" };
const VARIANT_LABELS: Record<TextVariant["style"], string> = { emotional: "Émotionnelle", elegant: "Élégante", simple: "Simple et naturelle" };

function clamp(v: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, v));
}

/** Aperçu en calques : décor généré, voile, photo originale (déplaçable), texte rendu par ForYou. */
export function AILayeredPreview({ cardId, custom, backgroundColor, textColor, onPhotoChange }: {
  cardId: string;
  custom: Custom;
  backgroundColor: string;
  textColor: string;
  onPhotoChange: (patch: Partial<Photo>) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startY: number; x: number; y: number } | null>(null);
  const photo = custom.photo;
  const [zTop, zBottom] = ZONES[custom.textZone];
  const photoHeight = photo ? photo.width * (photo.shape === "circle" ? 1 : 1.25) * 0.75 : 0;

  return (
    <div ref={frame} className="relative mx-auto aspect-[3/4] w-full max-w-md overflow-hidden rounded-3xl shadow-xl select-none" style={{ backgroundColor, containerType: "inline-size" } as CSSProperties}>
      {custom.backgroundAssetId && (
        <Image unoptimized fill priority src={assetUrl(cardId, custom.backgroundAssetId)} alt="" className="object-cover" sizes="448px" />
      )}
      {custom.overlayOpacity > 0 && <div aria-hidden className="absolute inset-0" style={{ backgroundColor, opacity: custom.overlayOpacity }} />}

      {photo?.visible && (
        <div
          role="img"
          aria-label="Votre photo — glissez pour la déplacer"
          className="absolute cursor-grab touch-none overflow-hidden shadow-lg active:cursor-grabbing"
          style={{
            left: `${(photo.x - photo.width / 2) * 100}%`,
            top: `${(photo.y - photoHeight / 2) * 100}%`,
            width: `${photo.width * 100}%`,
            aspectRatio: photo.shape === "circle" ? "1 / 1" : "4 / 5",
            borderRadius: SHAPE_RADIUS[photo.shape],
            transform: `rotate(${photo.rotation}deg)`,
          }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { startX: e.clientX, startY: e.clientY, x: photo.x, y: photo.y };
          }}
          onPointerMove={(e) => {
            const rect = frame.current?.getBoundingClientRect();
            if (!drag.current || !rect) return;
            onPhotoChange({
              x: clamp(drag.current.x + (e.clientX - drag.current.startX) / rect.width),
              y: clamp(drag.current.y + (e.clientY - drag.current.startY) / rect.height),
            });
          }}
          onPointerUp={() => { drag.current = null; }}
        >
          <Image unoptimized fill draggable={false} src={assetUrl(cardId, photo.assetId)} alt="" className="pointer-events-none object-cover" style={{ objectPosition: `${photo.focusX * 100}% ${photo.focusY * 100}%` }} sizes="300px" />
        </div>
      )}

      <div className="absolute inset-x-[11%] flex flex-col items-center justify-center text-center" style={{ top: `${zTop}%`, bottom: `${100 - zBottom}%`, color: textColor, fontFamily: FONT_STACKS[custom.font] }}>
        <h2 className="font-semibold leading-tight" style={{ fontSize: "7cqw" }}>{custom.text.title || "Titre"}</h2>
        <p className="mt-[3cqw] whitespace-pre-wrap leading-snug" style={{ fontSize: "3.6cqw" }}>{custom.text.mainMessage || "Votre message apparaîtra ici…"}</p>
        {custom.text.closingMessage && <p className="mt-[3cqw] font-medium" style={{ fontSize: "3.4cqw" }}>{custom.text.closingMessage}</p>}
      </div>
    </div>
  );
}

const field = "mt-2 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 outline-none focus-visible:ring-2 focus-visible:ring-green-700";

/** Réglages des calques : textes, variantes, typographie, voile, photo. */
export function AILayerControls({ data, custom, setCustom }: {
  data: AIEditorData;
  custom: Custom;
  setCustom: Dispatch<SetStateAction<Custom>>;
}) {
  const setText = (patch: Partial<Custom["text"]>) => setCustom((c) => ({ ...c, text: { ...c.text, ...patch } }));
  const setPhoto = (patch: Partial<Photo>) => setCustom((c) => (c.photo ? { ...c, photo: { ...c.photo, ...patch } } : c));
  const photo = custom.photo;

  return (
    <div className="space-y-5">
      {data.variants.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-stone-800">Propositions de l’IA</legend>
          <div className="grid gap-2">
            {data.variants.map((v, i) => (
              <button
                key={`${v.style}-${v.title}`}
                type="button"
                onClick={() => {
                  setText({ title: v.title, mainMessage: v.mainMessage, closingMessage: v.closingMessage });
                  setCustom((c) => ({ ...c, selectedVariant: i }));
                }}
                className={`rounded-xl border p-3 text-left text-sm transition ${custom.selectedVariant === i ? "border-green-700 bg-green-50" : "border-stone-200 hover:border-stone-400"}`}
              >
                <span className="font-semibold text-stone-900">{VARIANT_LABELS[v.style]}</span>
                <span className="block text-stone-600">{v.shortDescription}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <label className="block text-sm font-medium text-stone-800">Titre
        <input maxLength={60} value={custom.text.title} onChange={(e) => setText({ title: e.target.value })} className={field} />
      </label>
      <label className="block text-sm font-medium text-stone-800">Message principal
        <textarea required maxLength={500} rows={5} value={custom.text.mainMessage} onChange={(e) => setText({ mainMessage: e.target.value })} className={`${field} py-2`} />
        <span className="mt-1 block text-right text-xs text-stone-500">{custom.text.mainMessage.length}/500</span>
      </label>
      <label className="block text-sm font-medium text-stone-800">Formule finale
        <input maxLength={120} value={custom.text.closingMessage} onChange={(e) => setText({ closingMessage: e.target.value })} className={field} />
      </label>

      <div className="grid grid-cols-2 gap-4">
        <label className="text-sm font-medium text-stone-800">Typographie
          <select value={custom.font} onChange={(e) => setCustom((c) => ({ ...c, font: e.target.value as Custom["font"] }))} className={field}>
            <option value="serif">Serif élégante</option><option value="sans">Moderne</option>
            <option value="script">Calligraphie</option><option value="handwritten">Manuscrite</option>
          </select>
        </label>
        <label className="text-sm font-medium text-stone-800">Position du texte
          <select value={custom.textZone} onChange={(e) => setCustom((c) => ({ ...c, textZone: e.target.value as Custom["textZone"] }))} className={field}>
            <option value="top">En haut</option><option value="center">Au centre</option><option value="bottom">En bas</option>
          </select>
        </label>
      </div>
      <label className="block text-sm font-medium text-stone-800">Voile de lisibilité ({Math.round(custom.overlayOpacity * 100)} %)
        <input type="range" min={0} max={0.85} step={0.05} value={custom.overlayOpacity} onChange={(e) => setCustom((c) => ({ ...c, overlayOpacity: Number(e.target.value) }))} className="mt-2 block w-full accent-green-700" />
      </label>

      {photo && (
        <fieldset className="space-y-3 rounded-2xl border border-stone-200 p-4">
          <legend className="px-1 text-sm font-medium text-stone-800">Votre photo (originale, jamais modifiée)</legend>
          <label className="flex items-center gap-2 text-sm text-stone-700">
            <input type="checkbox" checked={photo.visible} onChange={(e) => setPhoto({ visible: e.target.checked })} className="size-4 accent-green-700" /> Afficher la photo
          </label>
          <p className="text-xs text-stone-500">Glissez la photo dans l’aperçu pour la déplacer.</p>
          <label className="block text-sm text-stone-700">Forme
            <select value={photo.shape} onChange={(e) => setPhoto({ shape: e.target.value as Photo["shape"] })} className={field}>
              <option value="rounded">Coins arrondis</option><option value="rect">Rectangle</option>
              <option value="circle">Cercle</option><option value="arch">Arche</option>
            </select>
          </label>
          {([
            ["Taille", "width", 0.15, 0.95, 0.01],
            ["Rotation", "rotation", -15, 15, 1],
            ["Cadrage horizontal", "focusX", 0, 1, 0.01],
            ["Cadrage vertical", "focusY", 0, 1, 0.01],
          ] as const).map(([label, key, min, max, step]) => (
            <label key={key} className="block text-sm text-stone-700">{label}
              <input type="range" min={min} max={max} step={step} value={photo[key]} onChange={(e) => setPhoto({ [key]: Number(e.target.value) })} className="mt-1 block w-full accent-green-700" />
            </label>
          ))}
        </fieldset>
      )}
    </div>
  );
}
