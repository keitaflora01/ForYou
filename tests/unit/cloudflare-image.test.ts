import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createCloudflareImageGenerator, MAX_IMAGE_PROMPT_LENGTH } from "@/services/ai/cloudflare-image.service";
import { AIServiceError } from "@/services/ai/errors";
import { solidImage } from "../helpers/fixtures";

const saved = { ...process.env };
beforeEach(() => {
  process.env.CLOUDFLARE_ACCOUNT_ID = "0123456789abcdef0123456789abcdef";
  process.env.CLOUDFLARE_API_TOKEN = "test-token";
  delete process.env.CLOUDFLARE_IMAGE_MODEL;
  delete process.env.CLOUDFLARE_IMAGE_STEPS;
});
afterEach(() => {
  for (const key of ["CLOUDFLARE_ACCOUNT_ID", "CLOUDFLARE_API_TOKEN"]) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("Cloudflare Workers AI (mock)", () => {
  it("5. génère un arrière-plan : requête conforme et Base64 converti en binaire", async () => {
    const png = await solidImage("#c8643b", 64, 64, "png");
    const requests: { url: string; init: RequestInit }[] = [];
    const generator = createCloudflareImageGenerator({
      fetchImpl: async (url, init) => {
        requests.push({ url: String(url), init: init! });
        return jsonResponse({ success: true, result: { image: png.toString("base64") }, errors: [] });
      },
    });
    const longPrompt = "paper cut foliage ".repeat(200);
    const image = await generator.generate(longPrompt);

    assert.equal(requests[0].url, "https://api.cloudflare.com/client/v4/accounts/0123456789abcdef0123456789abcdef/ai/run/@cf/black-forest-labs/flux-1-schnell");
    assert.equal((requests[0].init.headers as Record<string, string>).Authorization, "Bearer test-token");
    const body = JSON.parse(String(requests[0].init.body));
    assert.deepEqual(Object.keys(body).sort(), ["prompt", "steps"]);
    assert.equal(body.steps, 4);
    assert.ok(body.prompt.length <= MAX_IMAGE_PROMPT_LENGTH);
    assert.equal(image.mimeType, "image/png");
    assert.ok(image.bytes.equals(png));
  });

  it("accepte une réponse binaire directe", async () => {
    const jpg = await solidImage("#123456", 32, 32);
    const generator = createCloudflareImageGenerator({ fetchImpl: async () => new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg" } }) });
    const image = await generator.generate("test prompt");
    assert.equal(image.mimeType, "image/jpeg");
  });

  it("11. quota gratuit épuisé (429 ou code 3036) → PROVIDER_QUOTA", async () => {
    for (const res of [
      () => jsonResponse({ success: false, errors: [{ code: 3036, message: "daily free allocation exceeded" }] }, 429),
      () => jsonResponse({ success: false, errors: [{ code: 3036, message: "You have used up your daily free allocation of 10,000 neurons" }] }, 400),
    ]) {
      const generator = createCloudflareImageGenerator({ fetchImpl: async () => res() });
      await assert.rejects(generator.generate("x"), (e: unknown) => e instanceof AIServiceError && e.code === "PROVIDER_QUOTA");
    }
  });

  it("12. erreur fournisseur et réponse invalide", async () => {
    const g500 = createCloudflareImageGenerator({ fetchImpl: async () => jsonResponse({ success: false, errors: [{ code: 7000, message: "internal" }] }, 500) });
    await assert.rejects(g500.generate("x"), (e: unknown) => e instanceof AIServiceError && e.code === "PROVIDER_ERROR");
    const gNet = createCloudflareImageGenerator({ fetchImpl: async () => { throw new TypeError("fetch failed"); } });
    await assert.rejects(gNet.generate("x"), (e: unknown) => e instanceof AIServiceError && e.code === "PROVIDER_ERROR");
    const gBad = createCloudflareImageGenerator({ fetchImpl: async () => jsonResponse({ success: true, result: { image: Buffer.from("not an image at all, just text padding padding padding padding padding padding padding padding").toString("base64") } }) });
    await assert.rejects(gBad.generate("x"), (e: unknown) => e instanceof AIServiceError && e.code === "INVALID_OUTPUT");
    const gAuth = createCloudflareImageGenerator({ fetchImpl: async () => jsonResponse({ success: false, errors: [{ code: 10000, message: "Authentication error" }] }, 401) });
    await assert.rejects(gAuth.generate("x"), (e: unknown) => e instanceof AIServiceError && e.code === "CONFIG_MISSING");
  });

  it("10. identifiants Cloudflare absents → CONFIG_MISSING", () => {
    delete process.env.CLOUDFLARE_API_TOKEN;
    assert.throws(() => createCloudflareImageGenerator(), (e: unknown) => e instanceof AIServiceError && e.code === "CONFIG_MISSING");
  });
});
