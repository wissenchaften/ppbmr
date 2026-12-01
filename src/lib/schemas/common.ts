import { z } from "zod";
import { isAllowedGoogleMapsUrl, isSafeExternalHttpUrl } from "@/lib/url-safety";

export const WORKSHOP_AREAS = [
  "Kota Malang",
  "Kabupaten Malang",
  "Kota Batu",
  "Mojokerto",
  "Lamongan",
  "Jombang",
  "Blitar",
  "Pasuruan",
  "Sidoarjo",
  "Tuban",
  "Jawa Timur Lainnya",
] as const;

/**
 * Normalizes an Indonesian phone/WhatsApp input into international digits (62...).
 */
export function normalizeWhatsappDigits(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.trim().replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export type ValidationResult<T> =
  { ok: true; data: T } | { ok: false; message: string; fieldErrors: Record<string, string> };

/**
 * Parses unknown input against a Zod schema and returns a uniform result
 * with the first error message and a field-keyed error map.
 */
export function parseWithSchema<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  input: unknown,
): ValidationResult<z.infer<TSchema>> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return { ok: true, data: parsed.data };
  }

  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key = issue.path.length > 0 ? issue.path.join(".") : "_root";
    if (!(key in fieldErrors)) {
      fieldErrors[key] = issue.message;
    }
  }

  const firstMessage = parsed.error.issues[0]?.message ?? "Data tidak valid.";
  return { ok: false, message: firstMessage, fieldErrors };
}

/**
 * Looks up a field error by exact key or first nested element error (e.g. `services.0`).
 */
export function getFieldError(
  fieldErrors: Record<string, string | undefined> | undefined,
  key: string,
): string | undefined {
  if (!fieldErrors) return undefined;
  if (fieldErrors[key]) return fieldErrors[key];
  const prefix = `${key}.`;
  for (const [errKey, errMsg] of Object.entries(fieldErrors)) {
    if (errKey.startsWith(prefix) && errMsg) return errMsg;
  }
  return undefined;
}

/**
 * Clears an error for `key` as well as any nested element keys (`key.*`).
 */
export function clearFieldErrorKey(
  prev: Record<string, string | undefined>,
  key: string,
): Record<string, string | undefined> {
  const prefix = `${key}.`;
  const next: Record<string, string | undefined> = { ...prev, [key]: undefined };
  for (const existingKey of Object.keys(next)) {
    if (existingKey.startsWith(prefix)) {
      next[existingKey] = undefined;
    }
  }
  return next;
}

/**
 * Extracts a human-readable message from thrown validation or server errors,
 * unwrapping JSON-encoded Zod issue arrays when present.
 */
export function extractErrorMessage(err: unknown, fallback: string): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "object" &&
          err !== null &&
          "message" in err &&
          typeof err.message === "string"
        ? err.message
        : "";
  const trimmed = raw.trim();
  if (!trimmed) return fallback;

  if (trimmed.startsWith("[")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const firstMsg = parsed.find(
          (item): item is { message: string } =>
            typeof item === "object" &&
            item !== null &&
            "message" in item &&
            typeof item.message === "string" &&
            item.message.trim().length > 0,
        )?.message;
        if (firstMsg) return firstMsg.trim();
      }
    } catch {
      /* treat as plain text when not valid JSON */
    }
  }

  return trimmed;
}

export const UuidSchema = z.string().trim().uuid("ID harus berupa UUID yang valid.");

export const SafeHttpUrlSchema = z
  .string()
  .trim()
  .max(2000, "URL maksimal 2000 karakter.")
  .refine(
    isSafeExternalHttpUrl,
    "URL harus menggunakan http:// atau https:// yang valid dan aman.",
  );

export const GoogleMapsUrlSchema = z
  .string()
  .trim()
  .max(2000, "Tautan Google Maps maksimal 2000 karakter.")
  .refine(isAllowedGoogleMapsUrl, "Tautan harus berasal dari domain resmi Google Maps.");

const WHATSAPP_URL_PREFIX_RE = /^https?:\/\/wa\.me\//i;
const PHONE_CHARS_RE = /^\+?[\d\s\-().]+$/;

function normalizeWhatsappUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const candidate = WHATSAPP_URL_PREFIX_RE.test(trimmed)
    ? trimmed.replace(WHATSAPP_URL_PREFIX_RE, "")
    : trimmed;

  if (WHATSAPP_URL_PREFIX_RE.test(trimmed) && !/^\d+$/.test(candidate)) {
    return null;
  }
  if (!WHATSAPP_URL_PREFIX_RE.test(trimmed) && !PHONE_CHARS_RE.test(trimmed)) {
    return null;
  }

  const digits = normalizeWhatsappDigits(candidate);
  if (digits.length < 8 || digits.length > 15) {
    return null;
  }
  return `https://wa.me/${digits}`;
}

export const WhatsappUrlSchema = z.string().transform((raw, ctx) => {
  const normalized = normalizeWhatsappUrl(raw);
  if (!normalized) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Nomor WhatsApp tidak valid (gunakan 8–15 digit angka).",
    });
    return z.NEVER;
  }
  return normalized;
});

export const OptionalLocalPhoneSchema = z
  .string()
  .trim()
  .max(30, "Nomor telepon maksimal 30 karakter.")
  .transform((val, ctx) => {
    if (!val) return null;
    const digitCount = (val.match(/\d/g) ?? []).length;
    if (digitCount < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Nomor telepon minimal berisi 6 digit angka.",
      });
      return z.NEVER;
    }
    return val;
  });

export const LatitudeSchema = z
  .number({ invalid_type_error: "Latitude harus berupa angka." })
  .finite("Latitude harus berupa angka yang valid.")
  .min(-90, "Latitude harus antara -90 sampai 90.")
  .max(90, "Latitude harus antara -90 sampai 90.");

export const LongitudeSchema = z
  .number({ invalid_type_error: "Longitude harus berupa angka." })
  .finite("Longitude harus berupa angka yang valid.")
  .min(-180, "Longitude harus antara -180 sampai 180.")
  .max(180, "Longitude harus antara -180 sampai 180.");

export const CoordinatePairSchema = z.object({
  lat: LatitudeSchema,
  lng: LongitudeSchema,
});

export const WorkshopAreaSchema = z.enum(WORKSHOP_AREAS, {
  errorMap: () => ({ message: "Wilayah bengkel tidak termasuk daftar resmi direktori." }),
});

export const WORKSHOP_LIMITS = {
  nameMin: 2,
  nameMax: 120,
  addressMin: 5,
  addressMax: 300,
  phoneMax: 30,
  hoursMax: 200,
  descriptionMax: 500,
  organizationProfileMax: 2000,
  profileArticleMax: 10000,
  notesMax: 500,
  promoTitleMin: 2,
  promoTitleMax: 100,
  promoTextMax: 500,
  websiteMax: 500,
  placeMetadataMax: 200,
  listMaxItems: 25,
  listItemMaxLen: 60,
} as const;

const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z\d+.-]*:/;

/**
 * Prepends `https://` to schemeless website inputs (including `host:port`),
 * while preserving explicit schemes so unsafe ones fail URL validation.
 */
export function normalizeWebsiteCandidate(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const isSchemelessHostPort = /^[a-zA-Z0-9.-]+:\d+(?:[/?#]|$)/.test(trimmed);
  if (!isSchemelessHostPort && SCHEME_PREFIX_RE.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

/**
 * Wraps a string schema so blank strings normalize to `null` and non-empty
 * strings are validated with the inner schema using a single error message.
 */
export function optionalFromSchema<TSchema extends z.ZodType<string>>(
  schema: TSchema,
  fallbackMessage: string,
) {
  return z.string().transform((raw, ctx) => {
    if (!raw.trim()) return null;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: parsed.error.issues[0]?.message ?? fallbackMessage,
      });
      return z.NEVER;
    }
    return parsed.data;
  });
}

/**
 * Parses a numeric value from either a `number` or trimmed `string` form input.
 */
export function numberFromInput(inner: z.ZodNumber, emptyMessage: string) {
  return z.preprocess(
    (val) => {
      if (typeof val === "number") return val;
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (!trimmed) return Number.NaN;
        return Number(trimmed);
      }
      return val;
    },
    inner.refine((n) => !Number.isNaN(n), emptyMessage),
  );
}

export const SlugSchema = z
  .string()
  .trim()
  .min(2, "Slug minimal 2 karakter.")
  .max(120, "Slug maksimal 120 karakter.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).",
  );
