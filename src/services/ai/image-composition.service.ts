import sharp from "sharp";
import type { AICustomization, PHOTO_SHAPES } from "./schemas";

/**
 * Assemblage d'une carte à partir de ses calques séparés :
 * décor généré + photo originale (non modifiée, seulement recadrée/placée) + texte + voile.
 * Les calques restent stockés séparément ; ce rendu ne les fusionne jamais en base.
 */

export type CompositionInput = {
  width: number;
  height: number;
  background: Buffer | null;
  photo: Buffer | null;
  customization: AICustomization;
  recipientName?: string;
  watermark?: string;
};

/** Ratio hauteur/largeur de la photo selon sa forme (identique à l'éditeur). */
export function photoAspect(shape: (typeof PHOTO_SHAPES)[number]): number {
  return shape === "circle" ? 1 : 1.25;
}

const FONT_FAMILIES: Record<AICustomization["font"], string> = {
  serif: "Georgia, 'DejaVu Serif', serif",
  sans: "'Inter Tight', Arial, 'DejaVu Sans', sans-serif",
  script: "'Brush Script MT', 'URW Chancery L', cursive",
  handwritten: "'Gochi Hand', 'Comic Neue', cursive",
};

function escapeXml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

export function wrapText(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\n+/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && (line + " " + word).length > maxChars) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
  }
  return lines;
}

function shapeMask(shape: NonNullable<AICustomization["photo"]>["shape"], w: number, h: number): Buffer {
  const body =
    shape === "circle" ? `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}"/>`
    : shape === "rounded" ? `<rect width="${w}" height="${h}" rx="${Math.round(w * 0.08)}"/>`
    : shape === "arch" ? `<path d="M0 ${w / 2} A ${w / 2} ${w / 2} 0 0 1 ${w} ${w / 2} L ${w} ${h} L 0 ${h} Z"/>`
    : `<rect width="${w}" height="${h}"/>`;
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g fill="#fff">${body}</g></svg>`);
}

/** Recadre la photo autour du point d'intérêt, sans altérer ses pixels autrement que par le redimensionnement. */
async function placePhoto(bytes: Buffer, p: NonNullable<AICustomization["photo"]>, cardW: number) {
  const oriented = await sharp(bytes).rotate().toBuffer({ resolveWithObject: true });
  const sw = oriented.info.width;
  const sh = oriented.info.height;
  const pw = Math.max(10, Math.round(p.width * cardW));
  const ph = Math.round(pw * photoAspect(p.shape));
  const aspect = pw / ph;
  let cw = sw, ch = sh, left = 0, top = 0;
  if (sw / sh > aspect) {
    cw = Math.round(sh * aspect);
    left = Math.min(sw - cw, Math.max(0, Math.round(p.focusX * sw - cw / 2)));
  } else {
    ch = Math.round(sw / aspect);
    top = Math.min(sh - ch, Math.max(0, Math.round(p.focusY * sh - ch / 2)));
  }
  let img = await sharp(oriented.data)
    .extract({ left, top, width: cw, height: ch })
    .resize(pw, ph)
    .ensureAlpha()
    .composite([{ input: shapeMask(p.shape, pw, ph), blend: "dest-in" }])
    .png()
    .toBuffer();
  if (p.rotation !== 0) {
    img = await sharp(img).rotate(p.rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  }
  const meta = await sharp(img).metadata();
  return { img, w: meta.width ?? pw, h: meta.height ?? ph };
}

function textLayer(input: CompositionInput): Buffer {
  const { width: W, height: H, customization: c } = input;
  const zone = c.textZone === "top" ? [0.07, 0.4] : c.textZone === "center" ? [0.3, 0.7] : [0.58, 0.95];
  const family = FONT_FAMILIES[c.font];
  const titleSize = Math.round(W * 0.07);
  const bodySize = Math.round(W * 0.036);
  const closingSize = Math.round(W * 0.034);
  const blockWidth = W * 0.78;
  const charsFor = (size: number) => Math.max(10, Math.floor(blockWidth / (size * 0.52)));

  const rows: { text: string; size: number; weight: number; gap: number }[] = [];
  for (const l of wrapText(c.text.title, charsFor(titleSize))) rows.push({ text: l, size: titleSize, weight: 600, gap: titleSize * 1.15 });
  const body = wrapText(c.text.mainMessage, charsFor(bodySize));
  body.forEach((l, i) => rows.push({ text: l, size: bodySize, weight: 400, gap: bodySize * (i === 0 ? 2 : 1.45) }));
  wrapText(c.text.closingMessage, charsFor(closingSize)).forEach((l, i) =>
    rows.push({ text: l, size: closingSize, weight: 500, gap: closingSize * (i === 0 ? 2 : 1.4) }));

  const total = rows.reduce((sum, r) => sum + r.gap, 0);
  let y = H * zone[0] + Math.max(0, (H * (zone[1] - zone[0]) - total) / 2);
  const tspans = rows.map((r) => {
    y += r.gap;
    return `<text x="${W / 2}" y="${Math.round(y)}" font-size="${r.size}" font-weight="${r.weight}">${escapeXml(r.text)}</text>`;
  }).join("");

  const watermark = input.watermark
    ? `<g opacity="0.22" fill="#000" font-size="${Math.round(W * 0.09)}" font-weight="700" transform="rotate(-30 ${W / 2} ${H / 2})">${
      [0.25, 0.5, 0.75].map((f) => `<text x="${W / 2}" y="${Math.round(H * f)}">${escapeXml(input.watermark!)}</text>`).join("")}</g>`
    : "";

  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g fill="${c.textColor}" font-family="${escapeXml(family)}" text-anchor="middle">${tspans}</g>${watermark}</svg>`,
  );
}

export async function composeCard(input: CompositionInput): Promise<Buffer> {
  const { width: W, height: H, customization: c } = input;
  const base = input.background
    ? sharp(input.background).resize(W, H, { fit: "cover", position: "centre" })
    : sharp({ create: { width: W, height: H, channels: 4, background: c.backgroundColor } });

  const layers: NonNullable<Parameters<ReturnType<typeof sharp>["composite"]>[0]> = [];
  if (c.overlayOpacity > 0) {
    layers.push({
      input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="${c.backgroundColor}" fill-opacity="${c.overlayOpacity}"/></svg>`),
      top: 0,
      left: 0,
    });
  }
  if (input.photo && c.photo?.visible) {
    const placed = await placePhoto(input.photo, c.photo, W);
    let img = placed.img, w = placed.w, h = placed.h;
    if (w > W || h > H) {
      img = await sharp(img).resize(Math.min(w, W), Math.min(h, H), { fit: "inside" }).png().toBuffer();
      const m = await sharp(img).metadata();
      w = m.width ?? w; h = m.height ?? h;
    }
    layers.push({
      input: img,
      left: Math.min(W - w, Math.max(0, Math.round(c.photo.x * W - w / 2))),
      top: Math.min(H - h, Math.max(0, Math.round(c.photo.y * H - h / 2))),
    });
  }
  layers.push({ input: textLayer(input), top: 0, left: 0 });
  return base.composite(layers).png().toBuffer();
}
