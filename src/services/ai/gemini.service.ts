import { ApiError, GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { z } from "zod";
import { getGeminiConfig } from "./config";
import { AIServiceError } from "./errors";
import { toGeminiJsonSchema } from "./schemas";

/**
 * Gemini : compréhension, rédaction et direction artistique.
 * Toutes les sorties sont structurées (JSON Schema) puis revalidées par Zod.
 */

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export type StructuredRequest<T> = {
  systemInstruction: string;
  parts: GeminiPart[];
  schema: z.ZodType<T>;
  temperature?: number;
  /** Niveau de réflexion du modèle : plus bas = plus rapide et moins de jetons consommés. */
  thinkingLevel?: "MINIMAL" | "LOW" | "MEDIUM" | "HIGH";
};

export interface StructuredGenerator {
  readonly provider: string;
  readonly model: string;
  generate<T>(request: StructuredRequest<T>): Promise<T>;
}

type GenerateContentFn = (args: {
  model: string;
  contents: { role: "user"; parts: GeminiPart[] }[];
  config: Record<string, unknown>;
}) => Promise<{ text?: string | undefined }>;

export function mapGeminiError(error: unknown): AIServiceError {
  if (error instanceof AIServiceError) return error;
  const status = error instanceof ApiError
    ? error.status
    : typeof error === "object" && error && "status" in error ? Number((error as { status: unknown }).status) : undefined;
  if (status === 429) {
    const perMinute = error instanceof Error && /PerMinute/i.test(error.message);
    return new AIServiceError(
      "PROVIDER_QUOTA",
      perMinute ? "Le service IA reçoit trop de demandes en ce moment. Réessayez dans une minute." : undefined,
      { cause: error },
    );
  }
  if (status === 401 || status === 403) return new AIServiceError("CONFIG_MISSING", undefined, { cause: error });
  if (status === 400 && error instanceof Error && /api key/i.test(error.message)) {
    return new AIServiceError("CONFIG_MISSING", undefined, { cause: error });
  }
  return new AIServiceError("PROVIDER_ERROR", undefined, { cause: error });
}

/** Extrait et valide le JSON renvoyé par le modèle. */
export function parseStructuredOutput<T>(text: string | undefined, schema: z.ZodType<T>): T {
  if (!text) throw new AIServiceError("INVALID_OUTPUT");
  let json: unknown;
  try {
    json = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch (cause) {
    throw new AIServiceError("INVALID_OUTPUT", undefined, { cause });
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new AIServiceError("INVALID_OUTPUT", undefined, { cause: parsed.error });
  return parsed.data;
}

/**
 * Construit le générateur. `generateContent` est injectable pour les tests unitaires.
 * Lève CONFIG_MISSING si la clé est absente (aucun appel réseau dans ce cas).
 */
export function createGeminiGenerator(options?: { generateContent?: GenerateContentFn; model?: string; retryDelayMs?: number }): StructuredGenerator {
  let model = options?.model;
  const retryDelayMs = options?.retryDelayMs ?? 3000;
  let generateContent = options?.generateContent;
  let timeoutMs = 180_000;

  if (!generateContent) {
    const config = getGeminiConfig();
    model ??= config.model;
    timeoutMs = config.timeoutMs;
    const client = new GoogleGenAI({ apiKey: config.apiKey, httpOptions: { timeout: config.timeoutMs } });
    generateContent = (args) => client.models.generateContent(args);
  }
  const resolvedModel = model ?? "gemini-3.5-flash";
  const call = generateContent;

  return {
    provider: "gemini",
    model: resolvedModel,
    async generate<T>(request: StructuredRequest<T>): Promise<T> {
      let response: { text?: string | undefined } | undefined;
      // Une seule nouvelle tentative, uniquement si le service est surchargé (503) : jamais sur un quota (429).
      for (let attempt = 0; attempt < 2 && !response; attempt++) {
        try {
          response = await call({
          model: resolvedModel,
          contents: [{ role: "user", parts: request.parts }],
          config: {
            systemInstruction: request.systemInstruction,
            responseMimeType: "application/json",
            responseJsonSchema: toGeminiJsonSchema(request.schema),
            temperature: request.temperature ?? 0.9,
            ...(request.thinkingLevel ? { thinkingConfig: { thinkingLevel: ThinkingLevel[request.thinkingLevel] } } : {}),
            abortSignal: AbortSignal.timeout(timeoutMs),
          },
        });
        } catch (error) {
          const status = (error as { status?: unknown })?.status;
          if (attempt === 0 && status === 503) {
            await new Promise((r) => setTimeout(r, retryDelayMs));
            continue;
          }
          throw mapGeminiError(error);
        }
      }
      return parseStructuredOutput(response?.text, request.schema);
    },
  };
}
