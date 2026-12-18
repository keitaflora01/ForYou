import { sniffImageType, type SupportedImageMime } from "@/lib/image-validation";
import { getCloudflareConfig } from "./config";
import { AIServiceError } from "./errors";

/**
 * Cloudflare Workers AI (API REST) : génération du décor de la carte.
 * Le prompt vient de la direction artistique Gemini. Aucune clé n'est exposée au navigateur.
 */

export type GeneratedImage = { bytes: Buffer; mimeType: SupportedImageMime; model: string };

export interface ImageGenerator {
  readonly provider: string;
  readonly model: string;
  generate(prompt: string): Promise<GeneratedImage>;
}

/** Limite du schéma flux-1-schnell : 2048 caractères. */
export const MAX_IMAGE_PROMPT_LENGTH = 2048;

export function clampPrompt(prompt: string, max = MAX_IMAGE_PROMPT_LENGTH): string {
  const clean = prompt.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.8 ? cut.slice(0, lastSpace) : cut).trim();
}

type CloudflareEnvelope = {
  success?: boolean;
  result?: { image?: unknown } | null;
  errors?: { code?: number; message?: string }[];
};

function isQuotaError(status: number, body: CloudflareEnvelope | null): boolean {
  if (status === 429) return true;
  // 3036 : allocation gratuite quotidienne de Workers AI épuisée.
  return Boolean(body?.errors?.some((e) => e.code === 3036 || /neurons|daily free allocation|quota/i.test(e.message ?? "")));
}

export function createCloudflareImageGenerator(options?: { fetchImpl?: typeof fetch }): ImageGenerator {
  const config = getCloudflareConfig();
  const fetchImpl = options?.fetchImpl ?? fetch;
  const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/ai/run/${config.model}`;

  return {
    provider: "cloudflare-workers-ai",
    model: config.model,
    async generate(prompt) {
      let response: Response;
      try {
        response = await fetchImpl(url, {
          method: "POST",
          headers: { Authorization: `Bearer ${config.apiToken}`, "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: clampPrompt(prompt), steps: config.steps }),
          signal: AbortSignal.timeout(config.timeoutMs),
        });
      } catch (cause) {
        throw new AIServiceError("PROVIDER_ERROR", undefined, { cause });
      }

      const contentType = response.headers.get("content-type") ?? "";

      // Certains modèles renvoient directement l'image binaire.
      if (response.ok && contentType.startsWith("image/")) {
        const bytes = Buffer.from(await response.arrayBuffer());
        const mimeType = sniffImageType(bytes);
        if (!mimeType) throw new AIServiceError("INVALID_OUTPUT");
        return { bytes, mimeType, model: config.model };
      }

      let body: CloudflareEnvelope | null = null;
      try {
        body = (await response.json()) as CloudflareEnvelope;
      } catch {
        body = null;
      }

      if (!response.ok || body?.success === false) {
        if (isQuotaError(response.status, body)) throw new AIServiceError("PROVIDER_QUOTA", undefined, { cause: { status: response.status } });
        if (response.status === 401 || response.status === 403) {
          throw new AIServiceError("CONFIG_MISSING", undefined, { cause: { status: response.status } });
        }
        throw new AIServiceError("PROVIDER_ERROR", undefined, { cause: { status: response.status } });
      }

      // flux-1-schnell : { result: { image: "<base64>" } }
      const encoded = body?.result?.image;
      if (typeof encoded !== "string" || encoded.length < 100) throw new AIServiceError("INVALID_OUTPUT");
      const bytes = Buffer.from(encoded.replace(/^data:image\/\w+;base64,/, ""), "base64");
      const mimeType = sniffImageType(bytes);
      if (!mimeType) throw new AIServiceError("INVALID_OUTPUT");
      return { bytes, mimeType, model: config.model };
    },
  };
}
