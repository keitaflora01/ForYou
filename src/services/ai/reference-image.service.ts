import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { GenerationStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { sniffImageType } from "@/lib/image-validation";
import { AIServiceError } from "./errors";
import type { StructuredGenerator } from "./gemini.service";
import { referenceAnalysisSchema } from "./schemas";
import { analyzeReferenceImage, type ReferenceDigestItem } from "./reference-analysis";

export { analyzeReferenceImage, formatReferenceDigest, selectReferencesForBrief, type ReferenceDigestItem } from "./reference-analysis";

/**
 * Bibliothèque de références artistiques.
 * - Les images vivent dans public/ (jamais déplacées ni modifiées).
 * - Chaque image est analysée UNE fois par Gemini ; l'analyse est mise en cache en base.
 * - Une image ajoutée ou modifiée (empreinte SHA-256 différente) est réanalysée.
 */

const PUBLIC_DIR = path.join(process.cwd(), "public");
const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export function getReferenceDirectories(): string[] {
  const raw = process.env.AI_REFERENCE_DIRS?.trim() || "cardsModel";
  return raw.split(",").map((d) => d.trim()).filter(Boolean);
}

export async function getAnalyzedReferences(): Promise<ReferenceDigestItem[]> {
  const rows = await prisma.referenceImage.findMany({
    where: { isActive: true, analysisStatus: GenerationStatus.COMPLETED },
    orderBy: { path: "asc" },
    select: { id: true, path: true, categories: true, styles: true, analysis: true },
  });
  const items: ReferenceDigestItem[] = [];
  for (const row of rows) {
    const parsed = referenceAnalysisSchema.safeParse(row.analysis);
    if (parsed.success) items.push({ id: row.id, path: row.path, categories: row.categories, styles: row.styles, analysis: parsed.data });
  }
  return items;
}

// ---------- Synchronisation et (ré)analyse ----------

async function listReferenceFiles(): Promise<{ relPath: string; absPath: string }[]> {
  const files: { relPath: string; absPath: string }[] = [];
  async function walk(dir: string) {
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(abs);
      else if (entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        files.push({ absPath: abs, relPath: path.relative(PUBLIC_DIR, abs).split(path.sep).join("/") });
      }
    }
  }
  for (const dir of getReferenceDirectories()) await walk(path.join(PUBLIC_DIR, dir));
  return files.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

export type SyncReport = {
  found: number;
  added: string[];
  changed: string[];
  deactivated: string[];
  analyzed: string[];
  failed: { path: string; code: string }[];
  skippedForQuota: number;
};

export async function syncReferenceLibrary(options: {
  generator?: StructuredGenerator;
  analyze: boolean;
  force?: boolean;
  delayMs?: number;
  log?: (line: string) => void;
}): Promise<SyncReport> {
  const log = options.log ?? (() => {});
  const report: SyncReport = { found: 0, added: [], changed: [], deactivated: [], analyzed: [], failed: [], skippedForQuota: 0 };
  const files = await listReferenceFiles();
  report.found = files.length;

  for (const file of files) {
    const bytes = await readFile(file.absPath);
    const mimeType = sniffImageType(bytes);
    if (!mimeType) {
      report.failed.push({ path: file.relPath, code: "UNSUPPORTED_FORMAT" });
      continue;
    }
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const meta = await sharp(bytes).metadata();
    const existing = await prisma.referenceImage.findUnique({ where: { path: file.relPath } });
    if (!existing) {
      await prisma.referenceImage.create({
        data: { path: file.relPath, sha256, mimeType, width: meta.width ?? 0, height: meta.height ?? 0, categories: [], styles: [] },
      });
      report.added.push(file.relPath);
    } else if (existing.sha256 !== sha256 || !existing.isActive) {
      await prisma.referenceImage.update({
        where: { id: existing.id },
        data: { sha256, mimeType, width: meta.width ?? 0, height: meta.height ?? 0, isActive: true, analysisStatus: GenerationStatus.PENDING },
      });
      report.changed.push(file.relPath);
    }
  }

  const present = new Set(files.map((f) => f.relPath));
  const active = await prisma.referenceImage.findMany({ where: { isActive: true }, select: { id: true, path: true } });
  for (const ref of active) {
    if (!present.has(ref.path)) {
      await prisma.referenceImage.update({ where: { id: ref.id }, data: { isActive: false } });
      report.deactivated.push(ref.path);
    }
  }

  if (!options.analyze) return report;
  if (!options.generator) throw new Error("Un générateur est requis pour analyser les références.");

  const toAnalyze = await prisma.referenceImage.findMany({
    where: options.force ? { isActive: true } : { isActive: true, analysisStatus: { not: GenerationStatus.COMPLETED } },
    orderBy: { path: "asc" },
  });

  for (let i = 0; i < toAnalyze.length; i++) {
    const ref = toAnalyze[i];
    if (i > 0 && options.delayMs) await new Promise((r) => setTimeout(r, options.delayMs));
    log(`Analyse ${i + 1}/${toAnalyze.length} : ${ref.path}`);
    await prisma.referenceImage.update({ where: { id: ref.id }, data: { analysisStatus: GenerationStatus.PROCESSING } });
    try {
      const bytes = await readFile(path.join(PUBLIC_DIR, ref.path));
      const analysis = await analyzeReferenceImage(bytes, options.generator);
      await prisma.referenceImage.update({
        where: { id: ref.id },
        data: {
          analysis,
          analysisModel: options.generator.model,
          analysisStatus: GenerationStatus.COMPLETED,
          analysisError: null,
          analyzedAt: new Date(),
          categories: analysis.occasionCategories.map((c) => c.toLowerCase()),
          styles: analysis.styles.map((s) => s.toLowerCase()),
        },
      });
      report.analyzed.push(ref.path);
    } catch (error) {
      const code = error instanceof AIServiceError ? error.code : "UNEXPECTED";
      await prisma.referenceImage.update({
        where: { id: ref.id },
        data: { analysisStatus: GenerationStatus.FAILED, analysisError: code },
      });
      report.failed.push({ path: ref.path, code });
      if (code === "PROVIDER_QUOTA" || code === "CONFIG_MISSING") {
        report.skippedForQuota = toAnalyze.length - i - 1;
        log(`Arrêt : ${code}. Les références restantes seront analysées au prochain lancement.`);
        break;
      }
    }
  }
  return report;
}
