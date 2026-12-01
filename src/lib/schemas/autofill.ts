import { z } from "zod";
import {
  CoordinatePairSchema,
  GoogleMapsUrlSchema,
  LatitudeSchema,
  LongitudeSchema,
  SafeHttpUrlSchema,
  extractErrorMessage,
  parseWithSchema,
  type ValidationResult,
} from "@/lib/schemas/common";
import { isSafeExternalHttpUrl } from "@/lib/url-safety";

export const AUTOFILL_LIMITS = {
  nameMax: 120,
  addressMax: 300,
  phoneMax: 30,
  hoursMax: 200,
  listMaxItems: 25,
  listItemMaxLen: 60,
  organizationProfileMax: 2000,
  descriptionMax: 500,
  profileArticleMax: 10000,
  promoTitleMax: 100,
  promoTextMax: 500,
  websiteMax: 500,
  placeMetadataMax: 200,
} as const;

const OptionalAutofillWebsiteSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z
    .string({ invalid_type_error: "URL website harus berupa teks." })
    .trim()
    .max(AUTOFILL_LIMITS.websiteMax, `URL website maksimal ${AUTOFILL_LIMITS.websiteMax} karakter.`)
    .refine(
      isSafeExternalHttpUrl,
      "URL website harus menggunakan http:// atau https:// yang valid dan aman.",
    )
    .optional(),
);

export const ResolveMapsInputSchema = z.object({
  mapsUrl: GoogleMapsUrlSchema,
});

export const ResolvedMapsOutputSchema = z.object({
  resolvedUrl: GoogleMapsUrlSchema,
  lat: LatitudeSchema.nullable(),
  lng: LongitudeSchema.nullable(),
  placeName: z.string().trim().max(AUTOFILL_LIMITS.placeMetadataMax).nullable(),
  placeId: z.string().trim().max(AUTOFILL_LIMITS.placeMetadataMax).nullable(),
});

export const AutofillInputSchema = z.object({
  mapsUrl: GoogleMapsUrlSchema,
  website: OptionalAutofillWebsiteSchema,
});

export const AiGatewayResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z
          .object({
            tool_calls: z
              .array(
                z.object({
                  function: z
                    .object({
                      arguments: z.union([z.string(), z.record(z.unknown())]).optional(),
                    })
                    .optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

export interface SanitizedAiAutofillFields {
  name?: string;
  address?: string;
  phone?: string;
  hours?: string;
  services?: string[];
  benefits?: string[];
  organization_profile?: string;
  description?: string;
  profile_article?: string;
  promo_title?: string;
  promo_text?: string;
}

export interface ScrapedSocialLinks {
  instagram: string;
  facebook: string;
  youtube: string;
  tiktok: string;
  whatsapp: string;
}

const OptionalSafeLinkOutputSchema = z.union([z.literal(""), SafeHttpUrlSchema]);

export const AutofillOutputSchema = z.object({
  name: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  hours: z.string().optional(),
  services: z.array(z.string()).optional(),
  benefits: z.array(z.string()).optional(),
  organization_profile: z.string().optional(),
  description: z.string().optional(),
  profile_article: z.string().optional(),
  promo_title: z.string().optional(),
  promo_text: z.string().optional(),
  website: OptionalSafeLinkOutputSchema,
  instagram: OptionalSafeLinkOutputSchema,
  facebook: OptionalSafeLinkOutputSchema,
  youtube: OptionalSafeLinkOutputSchema,
  tiktok: OptionalSafeLinkOutputSchema,
  whatsapp: OptionalSafeLinkOutputSchema,
  resolvedUrl: GoogleMapsUrlSchema,
});

export type ResolveMapsInput = z.infer<typeof ResolveMapsInputSchema>;
export type ResolvedMapsOutput = z.infer<typeof ResolvedMapsOutputSchema>;
export type AutofillInput = z.infer<typeof AutofillInputSchema>;
export type AutofillOutput = z.infer<typeof AutofillOutputSchema>;

/**
 * Normalizes a raw website field entered in the UI by prepending `https://` when
 * no URI scheme is present (including schemeless `host:port`), while preserving
 * explicit schemes so unsafe ones fail validation.
 */
export function normalizeAutofillWebsiteInput(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const isSchemelessHostPort = /^[a-zA-Z0-9.-]+:\d+(?:[/?#]|$)/.test(trimmed);
  if (!isSchemelessHostPort && /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Validates a Google Maps link and runs the server resolution callback, returning a
 * uniform `ValidationResult` with `fieldErrors.mapsUrl` for inline UI feedback.
 */
export async function executeResolveMaps(
  rawUrl: string,
  runResolveMaps: (input: { data: ResolveMapsInput }) => Promise<ResolvedMapsOutput>,
  fallbackMessage = "Gagal memeriksa link Google Maps.",
): Promise<ValidationResult<ResolvedMapsOutput>> {
  const validation = parseWithSchema(ResolveMapsInputSchema, { mapsUrl: rawUrl });
  if (!validation.ok) return validation;

  try {
    const data = await runResolveMaps({ data: validation.data });
    return { ok: true, data };
  } catch (err) {
    const message = extractErrorMessage(err, fallbackMessage);
    return { ok: false, message, fieldErrors: { mapsUrl: message } };
  }
}

/**
 * Validates fallback HTML coordinates against finite Earth bounds `[-90, 90]` and `[-180, 180]`.
 */
export function sanitizeFallbackCoords(
  rawLat: unknown,
  rawLng: unknown,
): { lat: number; lng: number } | null {
  if (
    (typeof rawLat !== "number" && (typeof rawLat !== "string" || !rawLat.trim())) ||
    (typeof rawLng !== "number" && (typeof rawLng !== "string" || !rawLng.trim()))
  ) {
    return null;
  }
  const parsed = CoordinatePairSchema.safeParse({
    lat: Number(rawLat),
    lng: Number(rawLng),
  });
  return parsed.success ? parsed.data : null;
}

/**
 * Parses a JSON string without throwing on malformed or truncated payloads.
 */
export function safeJsonParse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const STRING_FIELD_MAX_LENGTHS = {
  name: AUTOFILL_LIMITS.nameMax,
  address: AUTOFILL_LIMITS.addressMax,
  phone: AUTOFILL_LIMITS.phoneMax,
  hours: AUTOFILL_LIMITS.hoursMax,
  organization_profile: AUTOFILL_LIMITS.organizationProfileMax,
  description: AUTOFILL_LIMITS.descriptionMax,
  profile_article: AUTOFILL_LIMITS.profileArticleMax,
  promo_title: AUTOFILL_LIMITS.promoTitleMax,
  promo_text: AUTOFILL_LIMITS.promoTextMax,
} as const;

function pickValidString(value: unknown, maxLen: number): string | undefined {
  const parsed = z.string().trim().min(1).max(maxLen).safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function pickValidStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const itemSchema = z.string().trim().min(1).max(AUTOFILL_LIMITS.listItemMaxLen);
  const seen = new Set<string>();
  const items: string[] = [];

  for (const entry of value) {
    const parsed = itemSchema.safeParse(entry);
    if (!parsed.success || seen.has(parsed.data)) continue;
    seen.add(parsed.data);
    items.push(parsed.data);
    if (items.length >= AUTOFILL_LIMITS.listMaxItems) break;
  }

  return items.length > 0 ? items : undefined;
}

/**
 * Partially sanitizes AI tool call arguments per-field: valid fields are retained
 * while wrong-typed or oversized fields are dropped without throwing runtime errors.
 */
export function sanitizeAiAutofillFields(raw: unknown): SanitizedAiAutofillFields {
  if (raw == null || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const record = raw as Record<string, unknown>;
  const result: SanitizedAiAutofillFields = {};

  for (const [key, maxLen] of Object.entries(STRING_FIELD_MAX_LENGTHS) as Array<
    [keyof typeof STRING_FIELD_MAX_LENGTHS, number]
  >) {
    const cleaned = pickValidString(record[key], maxLen);
    if (cleaned !== undefined) {
      result[key] = cleaned;
    }
  }

  const services = pickValidStringArray(record["services"]);
  if (services) {
    result.services = services;
  }

  const benefits = pickValidStringArray(record["benefits"]);
  if (benefits) {
    result.benefits = benefits;
  }

  return result;
}

/**
 * Safely parses an AI gateway response envelope and its tool call JSON arguments
 * using partial per-field sanitization.
 */
export function parseAiGatewayAutofillResponse(gatewayJson: unknown): SanitizedAiAutofillFields {
  const envelope = AiGatewayResponseSchema.safeParse(gatewayJson);
  if (!envelope.success) {
    return {};
  }

  const rawArgs = envelope.data.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  if (!rawArgs) {
    return {};
  }

  const decoded = typeof rawArgs === "string" ? safeJsonParse(rawArgs) : rawArgs;
  return sanitizeAiAutofillFields(decoded);
}

const EXCLUDED_SCRAPED_WEBSITE_DOMAINS_RE =
  /google|gstatic|ggpht|googleapis|schema\.org|w3\.org|youtube\.com|facebook\.com|instagram\.com/i;

/**
 * Extracts and validates the first safe external HTTP/HTTPS website URL found in Google Maps HTML.
 */
export function pickSafeScrapedWebsite(mapsHtml: string): string {
  const candidates =
    mapsHtml.match(/https?:\/\/(?:www\.)?[a-z0-9.-]+\.[a-z]{2,}[^\s"'\\<>]*/gi) ?? [];

  for (const candidate of candidates) {
    if (EXCLUDED_SCRAPED_WEBSITE_DOMAINS_RE.test(candidate)) continue;
    const unescaped = candidate.replace(/\\u003d/g, "=").replace(/\\u0026/g, "&");
    const parsed = SafeHttpUrlSchema.safeParse(unescaped);
    if (parsed.success && parsed.data.length <= AUTOFILL_LIMITS.websiteMax) {
      return parsed.data;
    }
  }

  return "";
}

function isMatchingSocialCandidate(
  rawUrl: string,
  allowedHosts: ReadonlySet<string>,
  pathPredicate: (pathname: string) => boolean,
): string | null {
  const parsed = SafeHttpUrlSchema.safeParse(rawUrl);
  if (!parsed.success) return null;

  try {
    const url = new URL(parsed.data);
    const host = url.hostname.toLowerCase();
    if (!allowedHosts.has(host)) return null;
    if (!pathPredicate(url.pathname)) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

const INSTAGRAM_HOSTS = new Set(["instagram.com", "www.instagram.com"]);
const FACEBOOK_HOSTS = new Set(["facebook.com", "www.facebook.com", "m.facebook.com"]);
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const TIKTOK_HOSTS = new Set(["tiktok.com", "www.tiktok.com"]);
const WHATSAPP_HOSTS = new Set(["wa.me", "www.wa.me", "api.whatsapp.com"]);

/**
 * Extracts and validates safe external social media and WhatsApp links from scraped HTML.
 */
export function extractSafeScrapedLinks(html: string): ScrapedSocialLinks {
  const urls = Array.from(new Set(html.match(/https?:\/\/[^\s"'<>\\)]+/g) ?? []));

  const pick = (
    allowedHosts: ReadonlySet<string>,
    pathPredicate: (pathname: string) => boolean,
  ): string => {
    for (const candidate of urls) {
      const safe = isMatchingSocialCandidate(candidate, allowedHosts, pathPredicate);
      if (safe) return safe;
    }
    return "";
  };

  return {
    instagram: pick(
      INSTAGRAM_HOSTS,
      (path) => path.length > 1 && !/^\/(?:p|explore)(?:\/|$)/i.test(path),
    ),
    facebook: pick(
      FACEBOOK_HOSTS,
      (path) => path.length > 1 && !/^\/(?:sharer|tr|plugins)(?:[./?]|$)/i.test(path),
    ),
    youtube: pick(YOUTUBE_HOSTS, (path) => /^\/(?:@|channel\/|c\/)/i.test(path)),
    tiktok: pick(TIKTOK_HOSTS, (path) => /^\/@/i.test(path)),
    whatsapp: pick(WHATSAPP_HOSTS, (path) => path.length > 1),
  };
}
