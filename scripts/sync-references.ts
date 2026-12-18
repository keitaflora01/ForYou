/**
 * Synchronise la bibliothèque de références artistiques et analyse les images nouvelles ou modifiées.
 *
 *   pnpm ai:references            → ajoute/détecte les changements et analyse ce qui ne l'est pas encore
 *   pnpm ai:references --scan     → inventaire seul, aucun appel IA
 *   pnpm ai:references --force    → réanalyse toutes les références actives
 *
 * Les analyses sont mises en cache en base : une génération de carte n'envoie jamais les images à Gemini.
 */
import { createGeminiGenerator } from "@/services/ai/gemini.service";
import { syncReferenceLibrary } from "@/services/ai/reference-image.service";
import { prisma } from "@/lib/prisma";

async function main() {
  const args = new Set(process.argv.slice(2));
  const analyze = !args.has("--scan");
  const report = await syncReferenceLibrary({
    analyze,
    force: args.has("--force"),
    generator: analyze ? createGeminiGenerator() : undefined,
    // Espacement des appels pour rester sous la limite de requêtes/minute du quota gratuit.
    delayMs: Number(process.env.AI_REFERENCE_DELAY_MS ?? 6000),
    log: (line) => console.log(line),
  });

  console.log("\nRésumé :");
  console.log(`  images trouvées     : ${report.found}`);
  console.log(`  nouvelles           : ${report.added.length}`);
  console.log(`  modifiées           : ${report.changed.length}`);
  console.log(`  désactivées         : ${report.deactivated.length}`);
  console.log(`  analysées           : ${report.analyzed.length}`);
  console.log(`  échecs              : ${report.failed.map((f) => `${f.path} (${f.code})`).join(", ") || "aucun"}`);
  if (report.skippedForQuota) console.log(`  reportées (quota)   : ${report.skippedForQuota}`);

  const rows = await prisma.referenceImage.findMany({ where: { isActive: true }, orderBy: { path: "asc" } });
  console.log("\nBibliothèque :");
  for (const r of rows) {
    console.log(`  ${r.analysisStatus.padEnd(10)} ${r.path} (${r.width}x${r.height}) [${r.categories.join(", ")}] {${r.styles.join(", ")}}`);
  }
}

main()
  .catch((error) => {
    console.error("Échec de la synchronisation :", error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
