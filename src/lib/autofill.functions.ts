import { createServerFn } from "@tanstack/react-start";
import type { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseMapsInfo } from "@/lib/maps";
import {
  AUTOFILL_LIMITS,
  AutofillInputSchema,
  AutofillOutputSchema,
  extractSafeScrapedLinks,
  parseAiGatewayAutofillResponse,
  pickSafeScrapedWebsite,
  ResolvedMapsOutputSchema,
  ResolveMapsInputSchema,
  sanitizeFallbackCoords,
  type AutofillInput,
  type AutofillOutput,
  type ResolvedMapsOutput,
  type ResolveMapsInput,
} from "@/lib/schemas/autofill";
import { parseWithSchema } from "@/lib/schemas/common";
import { isAllowedGoogleMapsUrl, isSafeExternalHttpUrl } from "@/lib/url-safety";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";
const FETCH_TIMEOUT_MS = 8000;

function htmlToText(html: string) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseOrThrow<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown,
): z.infer<TSchema> {
  const result = parseWithSchema(schema, input);
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.data;
}

function createSchemaValidator<TSchema extends z.ZodTypeAny>(schema: TSchema) {
  return (input: unknown): z.infer<TSchema> => parseOrThrow(schema, input);
}

async function fetchGoogleMapsHtml(
  mapsUrl: string,
  maxChars: number,
): Promise<{ resolvedUrl: string; html: string }> {
  let resolvedUrl = mapsUrl;
  let html = "";
  try {
    const response = await fetch(mapsUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { "User-Agent": UA, "Accept-Language": "id-ID,id" },
    });
    if (response.url && isAllowedGoogleMapsUrl(response.url)) {
      resolvedUrl = response.url;
      html = (await response.text()).slice(0, maxChars);
    }
  } catch {
    /* abaikan kegagalan jaringan */
  }
  return { resolvedUrl, html };
}

export async function resolveMapsLinkHandler(
  rawInput: ResolveMapsInput,
): Promise<ResolvedMapsOutput> {
  const data = parseOrThrow(ResolveMapsInputSchema, rawInput);
  const { resolvedUrl, html: mapsHtml } = await fetchGoogleMapsHtml(data.mapsUrl, 50000);

  const info = parseMapsInfo(resolvedUrl);
  let lat = info.lat;
  let lng = info.lng;
  let placeName = info.placeName ? info.placeName.slice(0, AUTOFILL_LIMITS.placeMetadataMax) : null;
  const placeId = info.placeId ? info.placeId.slice(0, AUTOFILL_LIMITS.placeMetadataMax) : null;

  if (!placeName && mapsHtml) {
    const ogTitle =
      mapsHtml.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i) ||
      mapsHtml.match(/<title>([^<]+)<\/title>/i);
    if (ogTitle?.[1]) {
      const cleanedTitle = ogTitle[1]
        .replace(/ - Google Maps$/i, "")
        .replace(/ – Google Maps$/i, "")
        .trim()
        .slice(0, AUTOFILL_LIMITS.placeMetadataMax);
      placeName = cleanedTitle || null;
    }
  }

  if ((lat == null || lng == null) && mapsHtml) {
    const centerMatch =
      mapsHtml.match(/center=(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)/i) ||
      mapsHtml.match(/ll=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/i) ||
      mapsHtml.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
    if (centerMatch?.[1] && centerMatch?.[2]) {
      const fallbackCoords = sanitizeFallbackCoords(centerMatch[1], centerMatch[2]);
      if (fallbackCoords) {
        lat = fallbackCoords.lat;
        lng = fallbackCoords.lng;
      }
    }
  }

  return parseOrThrow(ResolvedMapsOutputSchema, {
    resolvedUrl,
    lat,
    lng,
    placeName,
    placeId,
  });
}

export async function autofillFromMapsHandler(rawInput: AutofillInput): Promise<AutofillOutput> {
  const data = parseOrThrow(AutofillInputSchema, rawInput);

  // Catatan konfigurasi AI Autofill:
  // Saat ini menggunakan LOVABLE_API_KEY; untuk deployment mandiri non-Lovable,
  // ganti endpoint & key di bawah dengan penyedia AI pilihan (mis. Google Gemini API).
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    throw new Error("Layanan AI Autofill belum dikonfigurasi pada server ini.");
  }

  // 1. Buka link Google Maps (link pendek ikut diarahkan ke link panjang)
  const { resolvedUrl, html: mapsText } = await fetchGoogleMapsHtml(data.mapsUrl, 200000);

  // 2. Cari website bengkel (validasi URL publik untuk mencegah SSRF)
  let website = data.website ?? pickSafeScrapedWebsite(mapsText);

  let siteText = "";
  let links = { instagram: "", facebook: "", youtube: "", tiktok: "", whatsapp: "" };
  if (website && isSafeExternalHttpUrl(website)) {
    try {
      const r = await fetch(website, {
        redirect: "follow",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: { "User-Agent": UA },
      });
      if (!r.url || isSafeExternalHttpUrl(r.url)) {
        const html = await r.text();
        links = extractSafeScrapedLinks(html);
        siteText = htmlToText(html).slice(0, 12000);
      } else {
        website = "";
      }
    } catch {
      website = "";
    }
  } else {
    website = "";
  }

  const titleMatch = mapsText.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
  const descMatch = mapsText.match(/<meta[^>]+property="og:description"[^>]+content="([^"]+)"/i);

  // 3. Minta AI menyusun isian profil
  const prompt = `Susun profil bengkel dalam Bahasa Indonesia dari data berikut. Jangan mengarang data faktual (telepon, alamat, jam) yang tidak ada; kosongkan jika tidak ada.
Link Google Maps: ${resolvedUrl}
Judul Maps: ${titleMatch?.[1] ?? ""}
Deskripsi Maps: ${descMatch?.[1] ?? ""}
Website: ${website || "(tidak ada)"}
Isi website: ${siteText || "(tidak ada)"}`;

  const ai = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [{ role: "user", content: prompt }],
      tools: [
        {
          type: "function",
          function: {
            name: "isi_profil",
            parameters: {
              type: "object",
              properties: {
                name: { type: "string" },
                address: { type: "string" },
                phone: { type: "string" },
                hours: { type: "string" },
                services: { type: "array", items: { type: "string" } },
                benefits: { type: "array", items: { type: "string" } },
                organization_profile: { type: "string" },
                description: { type: "string" },
                profile_article: { type: "string", description: "Artikel profil 2-4 paragraf" },
                promo_title: { type: "string" },
                promo_text: { type: "string" },
              },
              required: ["name"],
            },
          },
        },
      ],
      tool_choice: { type: "function", function: { name: "isi_profil" } },
    }),
  });
  if (ai.status === 429) throw new Error("Terlalu banyak permintaan, coba lagi sebentar.");
  if (ai.status === 402) throw new Error("Kuota AI habis.");
  if (!ai.ok) throw new Error(`AI gagal [${ai.status}]: ${await ai.text()}`);

  let gatewayJson: unknown = null;
  try {
    gatewayJson = await ai.json();
  } catch {
    gatewayJson = null;
  }
  const sanitizedAiFields = parseAiGatewayAutofillResponse(gatewayJson);

  return parseOrThrow(AutofillOutputSchema, {
    ...sanitizedAiFields,
    website,
    ...links,
    resolvedUrl,
  });
}

/**
 * Resolusi instan URL Google Maps (termasuk link pendek maps.app.goo.gl)
 * untuk mendapatkan koordinat titik bisnis, nama tempat, dan place_id tanpa bergantung pada kuota AI.
 */
export const resolveMapsLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(createSchemaValidator(ResolveMapsInputSchema))
  .handler(async ({ data }) => resolveMapsLinkHandler(data));

export const autofillFromMaps = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(createSchemaValidator(AutofillInputSchema))
  .handler(async ({ data }) => autofillFromMapsHandler(data));
