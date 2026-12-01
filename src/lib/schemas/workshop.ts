import { z } from "zod";
import {
  GoogleMapsUrlSchema,
  LatitudeSchema,
  LongitudeSchema,
  OptionalLocalPhoneSchema,
  SafeHttpUrlSchema,
  SlugSchema,
  WORKSHOP_LIMITS,
  WhatsappUrlSchema,
  WorkshopAreaSchema,
  normalizeWebsiteCandidate,
  numberFromInput,
  optionalFromSchema,
} from "@/lib/schemas/common";

export { WORKSHOP_LIMITS };

const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z\d+.-]*:/;

function optionalTrimmedString(maxLen: number, label: string) {
  return z
    .string()
    .trim()
    .max(maxLen, `${label} maksimal ${maxLen} karakter.`)
    .transform((val) => val || null);
}

export const OptionalWhatsappUrlSchema = optionalFromSchema(
  WhatsappUrlSchema,
  "Nomor WhatsApp tidak valid.",
);

export const OptionalWebsiteUrlSchema = z.string().transform((raw, ctx) => {
  const candidate = normalizeWebsiteCandidate(raw);
  if (!candidate) return null;

  if (candidate.length > WORKSHOP_LIMITS.websiteMax) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `URL website maksimal ${WORKSHOP_LIMITS.websiteMax} karakter.`,
    });
    return z.NEVER;
  }

  const parsed = SafeHttpUrlSchema.safeParse(candidate);
  if (!parsed.success) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "URL website harus menggunakan http:// atau https:// yang valid dan aman.",
    });
    return z.NEVER;
  }
  return parsed.data;
});

interface SocialPlatformConfig {
  label: string;
  domainHint: string;
  allowedHosts: ReadonlySet<string>;
  handleRegex: RegExp;
  buildHandleUrl: (handle: string) => string;
}

function createOptionalSocialUrlSchema(config: SocialPlatformConfig) {
  return z.string().transform((raw, ctx) => {
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const startsWithHost = Array.from(config.allowedHosts).some((host) =>
      trimmed.toLowerCase().startsWith(`${host}/`),
    );

    if (SCHEME_PREFIX_RE.test(trimmed) || trimmed.startsWith("//") || startsWithHost) {
      const candidate = startsWithHost ? `https://${trimmed}` : trimmed;
      const parsed = SafeHttpUrlSchema.safeParse(candidate);
      if (!parsed.success) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Tautan ${config.label} harus berupa URL http:// atau https:// yang valid dan aman.`,
        });
        return z.NEVER;
      }

      try {
        const url = new URL(parsed.data);
        if (!config.allowedHosts.has(url.hostname.toLowerCase()) || url.pathname.length <= 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Tautan ${config.label} harus mengarah ke profil resmi ${config.domainHint}.`,
          });
          return z.NEVER;
        }
        return parsed.data;
      } catch {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Tautan ${config.label} tidak valid.`,
        });
        return z.NEVER;
      }
    }

    const cleanHandle = trimmed.replace(/^@/, "");
    if (!cleanHandle || cleanHandle.length > 100 || !config.handleRegex.test(cleanHandle)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Username atau tautan ${config.label} tidak valid.`,
      });
      return z.NEVER;
    }

    return config.buildHandleUrl(cleanHandle);
  });
}

export const OptionalInstagramUrlSchema = createOptionalSocialUrlSchema({
  label: "Instagram",
  domainHint: "instagram.com",
  allowedHosts: new Set(["instagram.com", "www.instagram.com"]),
  handleRegex: /^[a-zA-Z0-9._]+$/,
  buildHandleUrl: (handle) => `https://instagram.com/${handle}`,
});

export const OptionalTiktokUrlSchema = createOptionalSocialUrlSchema({
  label: "TikTok",
  domainHint: "tiktok.com",
  allowedHosts: new Set(["tiktok.com", "www.tiktok.com"]),
  handleRegex: /^[a-zA-Z0-9._]+$/,
  buildHandleUrl: (handle) => `https://tiktok.com/@${handle}`,
});

export const OptionalYoutubeUrlSchema = createOptionalSocialUrlSchema({
  label: "YouTube",
  domainHint: "youtube.com",
  allowedHosts: new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]),
  handleRegex: /^[a-zA-Z0-9._-]+$/,
  buildHandleUrl: (handle) => `https://youtube.com/@${handle}`,
});

export const OptionalFacebookUrlSchema = createOptionalSocialUrlSchema({
  label: "Facebook",
  domainHint: "facebook.com",
  allowedHosts: new Set([
    "facebook.com",
    "www.facebook.com",
    "m.facebook.com",
    "fb.com",
    "www.fb.com",
  ]),
  handleRegex: /^[a-zA-Z0-9._-]+$/,
  buildHandleUrl: (handle) => `https://facebook.com/${handle}`,
});

export const OptionalGoogleMapsUrlSchema = optionalFromSchema(
  GoogleMapsUrlSchema,
  "Tautan Google Maps tidak valid.",
);

const OptionalLogoUrlSchema = optionalFromSchema(
  SafeHttpUrlSchema,
  "URL logo harus menggunakan http:// atau https:// yang valid dan aman.",
);

function createChipListSchema(label: string) {
  return z
    .array(
      z
        .string()
        .trim()
        .min(1, `Item ${label} tidak boleh kosong.`)
        .max(
          WORKSHOP_LIMITS.listItemMaxLen,
          `Setiap item ${label} maksimal ${WORKSHOP_LIMITS.listItemMaxLen} karakter.`,
        ),
    )
    .max(
      WORKSHOP_LIMITS.listMaxItems,
      `Daftar ${label} maksimal ${WORKSHOP_LIMITS.listMaxItems} item.`,
    );
}

const WorkshopNameSchema = z
  .string()
  .trim()
  .min(WORKSHOP_LIMITS.nameMin, `Nama bengkel minimal ${WORKSHOP_LIMITS.nameMin} karakter.`)
  .max(WORKSHOP_LIMITS.nameMax, `Nama bengkel maksimal ${WORKSHOP_LIMITS.nameMax} karakter.`);

const WorkshopAddressSchema = z
  .string()
  .trim()
  .min(WORKSHOP_LIMITS.addressMin, `Alamat bengkel minimal ${WORKSHOP_LIMITS.addressMin} karakter.`)
  .max(
    WORKSHOP_LIMITS.addressMax,
    `Alamat bengkel maksimal ${WORKSHOP_LIMITS.addressMax} karakter.`,
  );

export const WorkshopProfileUpdateSchema = z
  .object({
    name: WorkshopNameSchema,
    address: WorkshopAddressSchema,
    area: WorkshopAreaSchema,
    services: createChipListSchema("layanan"),
    benefits: createChipListSchema("benefit"),
    maps_url: OptionalGoogleMapsUrlSchema,
    lat: LatitudeSchema,
    lng: LongitudeSchema,
    logo_url: OptionalLogoUrlSchema,
    organization_profile: optionalTrimmedString(
      WORKSHOP_LIMITS.organizationProfileMax,
      "Profil organisasi",
    ),
    description: optionalTrimmedString(WORKSHOP_LIMITS.descriptionMax, "Deskripsi singkat"),
    phone: OptionalLocalPhoneSchema,
    hours: optionalTrimmedString(WORKSHOP_LIMITS.hoursMax, "Jam operasional"),
    website: OptionalWebsiteUrlSchema,
    instagram: OptionalInstagramUrlSchema,
    facebook: OptionalFacebookUrlSchema,
    youtube: OptionalYoutubeUrlSchema,
    tiktok: OptionalTiktokUrlSchema,
    whatsapp: OptionalWhatsappUrlSchema,
    profile_article: optionalTrimmedString(WORKSHOP_LIMITS.profileArticleMax, "Artikel profil"),
    isPromoActive: z.boolean(),
    promo_title: z.string().trim(),
    promo_text: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (!data.isPromoActive) return;

    if (data.promo_title.length < WORKSHOP_LIMITS.promoTitleMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["promo_title"],
        message: `Judul promo wajib diisi minimal ${WORKSHOP_LIMITS.promoTitleMin} karakter saat promo aktif.`,
      });
    } else if (data.promo_title.length > WORKSHOP_LIMITS.promoTitleMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["promo_title"],
        message: `Judul promo maksimal ${WORKSHOP_LIMITS.promoTitleMax} karakter.`,
      });
    }

    if (data.promo_text.length > WORKSHOP_LIMITS.promoTextMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["promo_text"],
        message: `Detail teks promo maksimal ${WORKSHOP_LIMITS.promoTextMax} karakter.`,
      });
    }
  })
  .transform(({ isPromoActive, promo_title, promo_text, ...rest }) => ({
    ...rest,
    promo_title: isPromoActive ? promo_title || null : null,
    promo_text: isPromoActive ? promo_text || null : null,
  }));

const OptionalIntSortOrderSchema = z.preprocess(
  (val) => {
    if (val == null) return null;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (!trimmed) return null;
      return Number(trimmed);
    }
    return val;
  },
  z
    .number({ invalid_type_error: "Urutan tampil harus berupa angka." })
    .finite("Urutan tampil harus berupa angka yang valid.")
    .int("Urutan tampil harus berupa bilangan bulat.")
    .nullable(),
);

export const AdminWorkshopFormSchema = z.object({
  name: WorkshopNameSchema,
  slug: SlugSchema,
  area: WorkshopAreaSchema,
  address: WorkshopAddressSchema,
  maps_url: OptionalGoogleMapsUrlSchema,
  lat: numberFromInput(LatitudeSchema, "Latitude wajib diisi dengan angka valid."),
  lng: numberFromInput(LongitudeSchema, "Longitude wajib diisi dengan angka valid."),
  phone: OptionalLocalPhoneSchema,
  whatsapp: OptionalWhatsappUrlSchema,
  hours: optionalTrimmedString(WORKSHOP_LIMITS.hoursMax, "Jam operasional"),
  description: optionalTrimmedString(WORKSHOP_LIMITS.descriptionMax, "Deskripsi singkat"),
  services: createChipListSchema("layanan"),
  sort_order: OptionalIntSortOrderSchema,
  is_active: z.boolean(),
});

export const WorkshopApplicationSchema = z.object({
  workshop_name: WorkshopNameSchema,
  area: WorkshopAreaSchema,
  address: WorkshopAddressSchema,
  phone: OptionalLocalPhoneSchema,
  maps_url: OptionalGoogleMapsUrlSchema,
  lat: LatitudeSchema.nullable(),
  lng: LongitudeSchema.nullable(),
  notes: optionalTrimmedString(WORKSHOP_LIMITS.notesMax, "Catatan tambahan"),
});

export type WorkshopProfileUpdatePayload = z.infer<typeof WorkshopProfileUpdateSchema>;
export type AdminWorkshopFormPayload = z.infer<typeof AdminWorkshopFormSchema>;
export type WorkshopApplicationPayload = z.infer<typeof WorkshopApplicationSchema>;
