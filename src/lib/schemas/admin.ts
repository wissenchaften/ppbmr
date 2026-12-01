import { z } from "zod";
import {
  LatitudeSchema,
  LongitudeSchema,
  SafeHttpUrlSchema,
  UuidSchema,
  WhatsappUrlSchema,
} from "@/lib/schemas/common";

export const ApproveApplicationRpcSchema = z
  .object({
    _application_id: UuidSchema,
    _lat: LatitudeSchema.nullable(),
    _lng: LongitudeSchema.nullable(),
  })
  .superRefine((data, ctx) => {
    const hasLat = data._lat !== null;
    const hasLng = data._lng !== null;
    if (hasLat !== hasLng) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: [hasLat ? "_lng" : "_lat"],
        message: "Koordinat latitude dan longitude harus diisi berpasangan.",
      });
    }
  });

export const RejectApplicationSchema = z.object({
  admin_note: z
    .string()
    .trim()
    .min(1, "Harap isi catatan alasan penolakan untuk pemohon terlebih dahulu.")
    .max(1000, "Catatan penolakan maksimal 1000 karakter."),
});

export const AssignWorkshopOwnerRpcSchema = z.object({
  _workshop_id: UuidSchema,
  _email: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      (val) => val === "" || z.string().email().safeParse(val).success,
      "Format email pemilik bengkel tidak valid.",
    ),
});

export const SetAdminRoleRpcSchema = z.object({
  _target_user_id: UuidSchema,
  _grant: z.boolean({ invalid_type_error: "Status hak akses admin harus berupa boolean." }),
});

export const SiteSettingWhatsappSchema = WhatsappUrlSchema.transform((waUrl) =>
  waUrl.replace(/^https:\/\/wa\.me\//i, ""),
);

export const ANALYTICS_EVENT_TYPES = [
  "workshop_view",
  "whatsapp_click",
  "directions_click",
  "article_view",
] as const;

export const AnalyticsEventSchema = z
  .object({
    eventType: z.enum(ANALYTICS_EVENT_TYPES, {
      errorMap: () => ({ message: "Jenis peristiwa analitik tidak valid." }),
    }),
    workshopId: UuidSchema.optional(),
    articleId: UuidSchema.optional(),
  })
  .refine((data) => Boolean(data.workshopId || data.articleId), {
    message: "Minimal salah satu dari workshopId atau articleId wajib diisi.",
  });

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
] as const;

export const ALLOWED_IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

export const DeleteArticleCoverUrlSchema = SafeHttpUrlSchema.transform((rawUrl, ctx) => {
  const marker = "/article-covers/";
  const idx = rawUrl.indexOf(marker);
  if (idx === -1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "URL bukan berkas sampul artikel yang valid.",
    });
    return z.NEVER;
  }

  try {
    const rawPath = rawUrl.substring(idx + marker.length).split("?")[0] ?? "";
    const filePath = decodeURIComponent(rawPath).trim();
    if (!filePath || filePath.includes("..")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Path berkas sampul artikel tidak valid.",
      });
      return z.NEVER;
    }
    return filePath;
  } catch {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "URL berkas sampul artikel tidak dapat diurai.",
    });
    return z.NEVER;
  }
});

export type ApproveApplicationRpcPayload = z.infer<typeof ApproveApplicationRpcSchema>;
export type AssignWorkshopOwnerRpcPayload = z.infer<typeof AssignWorkshopOwnerRpcSchema>;
export type SetAdminRoleRpcPayload = z.infer<typeof SetAdminRoleRpcSchema>;
export type AnalyticsEventPayload = z.infer<typeof AnalyticsEventSchema>;
