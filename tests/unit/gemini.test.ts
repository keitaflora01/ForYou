import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiError } from "@google/genai";
import { generateCardConcept } from "@/services/ai/art-direction.service";
import { AIServiceError } from "@/services/ai/errors";
import { createGeminiGenerator } from "@/services/ai/gemini.service";
import { cardConceptSchema } from "@/services/ai/schemas";
import { sampleConcept } from "../helpers/fixtures";

const brief = {
  description: "Je veux souhaiter joyeux anniversaire à ma grande sœur. Elle m'a beaucoup soutenue dans les moments difficiles. Je veux quelque chose de touchant, mais pas trop long.",
  recipientName: "Awa",
  recipientLabel: "sa sœur",
  language: "fr" as const,
  photoMode: "none" as const,
};

function mockedGenerator(reply: () => Promise<{ text?: string }>) {
  const calls: Parameters<NonNullable<Parameters<typeof createGeminiGenerator>[0]>["generateContent"] & object>[0][] = [];
  const generator = createGeminiGenerator({
    model: "test-model",
    generateContent: async (args) => {
      calls.push(args);
      return reply();
    },
  });
  return { generator, calls };
}

describe("Gemini — génération de texte (mock)", () => {
  it("1. génère un texte structuré à partir d'une description libre", async () => {
    const { generator, calls } = mockedGenerator(async () => ({ text: JSON.stringify(sampleConcept()) }));
    const concept = await generateCardConcept(brief, [], null, generator);

    assert.equal(calls.length, 1);
    const call = calls[0];
    assert.equal(call.model, "test-model");
    assert.equal(call.config.responseMimeType, "application/json");
    assert.ok(call.config.responseJsonSchema, "un JSON Schema est transmis à Gemini");
    const userText = call.contents[0].parts.map((p) => ("text" in p ? p.text : "")).join("\n");
    assert.match(userText, /grande sœur/);
    assert.match(userText, /Langue des textes : français/);
    assert.ok(cardConceptSchema.safeParse(concept).success);
    for (const v of concept.variants) {
      assert.ok(v.title && v.mainMessage && v.closingMessage && v.tone && v.shortDescription);
      assert.equal(v.language, "fr", "la langue demandée est imposée");
    }
  });

  it("2. produit trois variantes distinctes, ordonnées émotionnelle / élégante / simple", async () => {
    const { generator } = mockedGenerator(async () => ({ text: JSON.stringify(sampleConcept()) }));
    const concept = await generateCardConcept(brief, [], null, generator);
    assert.deepEqual(concept.variants.map((v) => v.style), ["emotional", "elegant", "simple"]);
    assert.equal(new Set(concept.variants.map((v) => v.mainMessage)).size, 3);
  });

  it("rejette des variantes en double", async () => {
    const dup = sampleConcept();
    dup.variants[1] = { ...dup.variants[0] };
    const { generator } = mockedGenerator(async () => ({ text: JSON.stringify(dup) }));
    await assert.rejects(generateCardConcept(brief, [], null, generator), (e: unknown) => e instanceof AIServiceError && e.code === "INVALID_OUTPUT");
  });

  it("rejette une sortie non conforme au schéma (validation serveur)", async () => {
    const { generator } = mockedGenerator(async () => ({ text: JSON.stringify({ variants: [] }) }));
    await assert.rejects(generateCardConcept(brief, [], null, generator), (e: unknown) => e instanceof AIServiceError && e.code === "INVALID_OUTPUT");
    const { generator: g2 } = mockedGenerator(async () => ({ text: "pas du json" }));
    await assert.rejects(generateCardConcept(brief, [], null, g2), (e: unknown) => e instanceof AIServiceError && e.code === "INVALID_OUTPUT");
  });

  it("11. quota Gemini épuisé (429) → PROVIDER_QUOTA avec message clair", async () => {
    const { generator } = mockedGenerator(async () => { throw new ApiError({ message: "Resource exhausted", status: 429 }); });
    await assert.rejects(generateCardConcept(brief, [], null, generator), (e: unknown) => {
      assert.ok(e instanceof AIServiceError);
      assert.equal(e.code, "PROVIDER_QUOTA");
      assert.match(e.userMessage, /quota gratuit/);
      return true;
    });
  });

  it("12. erreur fournisseur (500) → PROVIDER_ERROR sans détail brut", async () => {
    const { generator } = mockedGenerator(async () => { throw new ApiError({ message: "internal: secret stack trace", status: 500 }); });
    await assert.rejects(generateCardConcept(brief, [], null, generator), (e: unknown) => {
      assert.ok(e instanceof AIServiceError);
      assert.equal(e.code, "PROVIDER_ERROR");
      assert.doesNotMatch(e.userMessage, /secret|stack/);
      return true;
    });
  });

  it("10. clé API absente → CONFIG_MISSING, aucun appel réseau", () => {
    const saved = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      assert.throws(() => createGeminiGenerator(), (e: unknown) => e instanceof AIServiceError && e.code === "CONFIG_MISSING");
      process.env.GEMINI_API_KEY = "   ";
      assert.throws(() => createGeminiGenerator(), (e: unknown) => e instanceof AIServiceError && e.code === "CONFIG_MISSING");
    } finally {
      if (saved === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = saved;
    }
  });
});

describe("Gemini — surcharge du service", () => {
  it("réessaie une seule fois sur 503, jamais sur 429", async () => {
    let calls = 0;
    const ok = createGeminiGenerator({ model: "m", retryDelayMs: 1, generateContent: async () => {
      calls++;
      if (calls === 1) throw new ApiError({ message: "overloaded", status: 503 });
      return { text: JSON.stringify(sampleConcept()) };
    } });
    await generateCardConcept(brief, [], null, ok);
    assert.equal(calls, 2);

    let quotaCalls = 0;
    const quota = createGeminiGenerator({ model: "m", retryDelayMs: 1, generateContent: async () => { quotaCalls++; throw new ApiError({ message: "quota", status: 429 }); } });
    await assert.rejects(generateCardConcept(brief, [], null, quota));
    assert.equal(quotaCalls, 1);
  });
});

describe("Gemini — distinction des quotas", () => {
  it("limite par minute ≠ quota quotidien épuisé", async () => {
    const perMinute = createGeminiGenerator({ model: "m", generateContent: async () => { throw new ApiError({ message: '{"quotaId":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}', status: 429 }); } });
    await assert.rejects(generateCardConcept(brief, [], null, perMinute), (e: unknown) => e instanceof AIServiceError && /une minute/.test(e.userMessage));
    const perDay = createGeminiGenerator({ model: "m", generateContent: async () => { throw new ApiError({ message: '{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}', status: 429 }); } });
    await assert.rejects(generateCardConcept(brief, [], null, perDay), (e: unknown) => e instanceof AIServiceError && /pour aujourd’hui/.test(e.userMessage));
  });
});
