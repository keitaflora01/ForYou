import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, it } from "node:test";
import sharp from "sharp";
import { ImageValidationError, validateImageBytes, validateUploadedPhoto } from "@/lib/image-validation";
import { createLocalStorage } from "@/lib/storage";
import { composeCard } from "@/services/ai/image-composition.service";
import type { AICustomization } from "@/services/ai/schemas";
import { solidImage, tempDir } from "../helpers/fixtures";

describe("9. Validation des fichiers importés", () => {
  it("accepte JPEG / PNG / WebP réels et conserve les octets d'origine", async () => {
    for (const buf of [await solidImage("#abcdef"), await solidImage("#abcdef", 400, 500, "png"), await sharp({ create: { width: 300, height: 300, channels: 3, background: "#fff" } }).webp().toBuffer()]) {
      const v = await validateImageBytes(buf);
      assert.ok(v.bytes.equals(buf));
      assert.match(v.sha256, /^[a-f0-9]{64}$/);
    }
  });

  it("rejette un faux type MIME, un fichier corrompu, un GIF, trop gros, trop petit", async () => {
    const reject = (p: Promise<unknown>) => assert.rejects(p, ImageValidationError);
    await reject(validateImageBytes(Buffer.from("<script>alert(1)</script> pretending to be a jpeg")));
    await reject(validateImageBytes(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(500, 7)])));
    await reject(validateImageBytes(Buffer.from("GIF89a" + "x".repeat(100))));
    await reject(validateImageBytes(await solidImage("#000", 100, 100)));
    await reject(validateImageBytes(Buffer.alloc(6 * 1024 * 1024, 1)));
    // Le type déclaré par le navigateur est ignoré : seul le contenu compte.
    const spoofed = new File([Buffer.from("not an image, really not an image")], "photo.jpg", { type: "image/jpeg" });
    await reject(validateUploadedPhoto(spoofed));
  });

  it("une photo absente est acceptée (photo facultative)", async () => {
    assert.equal(await validateUploadedPhoto(null), null);
    assert.equal(await validateUploadedPhoto(new File([], "vide.jpg")), null);
  });

  it("le stockage refuse la traversée de chemin et n'écrase jamais un fichier", async () => {
    const dir = await tempDir("storage");
    const storage = createLocalStorage(dir);
    await assert.rejects(storage.put("../evil.txt", Buffer.from("x"), "text/plain"));
    await assert.rejects(storage.put("/etc/passwd", Buffer.from("x"), "text/plain"));
    await storage.put("cards/a/photo.jpg", Buffer.from("one"), "image/jpeg");
    await assert.rejects(storage.put("cards/a/photo.jpg", Buffer.from("two"), "image/jpeg"));
    assert.equal(String(await readFile(path.join(dir, "cards/a/photo.jpg"))), "one");
    assert.equal(await storage.get("cards/missing.jpg"), null);
  });
});

describe("Assemblage de la carte (calques séparés)", () => {
  const base: AICustomization = {
    kind: "ai-v1", backgroundColor: "#f4e9dc", textColor: "#2f2a26",
    brief: { description: "description de test", language: "fr", photoMode: "photo" },
    text: { title: "Joyeux anniversaire", mainMessage: "Merci pour tout & <toujours>.", closingMessage: "Ta sœur" },
    selectedVariant: 0, font: "serif", textZone: "bottom", overlayOpacity: 0, backgroundAssetId: null, photo: null,
  };

  it("8. la photo originale est intégrée sans être recréée : ses pixels sont préservés", async () => {
    const background = await solidImage("#c8643b", 1024, 1024);
    const photo = await solidImage("#1e5aa0", 600, 800);
    const png = await composeCard({
      width: 600, height: 800, background, photo,
      customization: { ...base, photo: { assetId: "p", x: 0.5, y: 0.3, width: 0.5, shape: "rounded", rotation: 0, focusX: 0.5, focusY: 0.5, visible: true } },
    });
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => { const i = (y * info.width + x) * info.channels; return [data[i], data[i + 1], data[i + 2]]; };
    const [r, g, b] = px(300, 240);
    assert.ok(Math.abs(r - 0x1e) < 12 && Math.abs(g - 0x5a) < 12 && Math.abs(b - 0xa0) < 12, `pixel photo attendu, obtenu ${r},${g},${b}`);
    const [br, bg] = px(10, 10);
    assert.ok(Math.abs(br - 0xc8) < 12 && Math.abs(bg - 0x64) < 12, "le décor est en dessous");
  });

  it("6. assemble une carte sans photo ni décor (fond uni + texte)", async () => {
    const png = await composeCard({ width: 300, height: 400, background: null, photo: null, customization: base, watermark: "APERÇU" });
    const meta = await sharp(png).metadata();
    assert.equal(meta.format, "png");
    assert.equal(meta.width, 300);
    assert.equal(meta.height, 400);
  });
});
