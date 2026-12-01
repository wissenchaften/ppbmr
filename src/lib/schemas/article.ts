import { z } from "zod";
import { buildModerationUpdatePayload } from "@/lib/admin-helpers";
import { SafeHttpUrlSchema, SlugSchema, UuidSchema, numberFromInput } from "@/lib/schemas/common";

export const ARTICLE_LIMITS = {
  titleMin: 3,
  titleMax: 160,
  contentMin: 10,
  contentMax: 50000,
  tagsMax: 10,
  tagMin: 1,
  tagMax: 40,
  noteMin: 5,
  noteMax: 1000,
  categoryNameMin: 2,
  categoryNameMax: 60,
} as const;

const ArticleTitleSchema = z
  .string()
  .trim()
  .min(ARTICLE_LIMITS.titleMin, `Judul artikel minimal ${ARTICLE_LIMITS.titleMin} karakter.`)
  .max(ARTICLE_LIMITS.titleMax, `Judul artikel maksimal ${ARTICLE_LIMITS.titleMax} karakter.`);

const ArticleContentSchema = z
  .string()
  .trim()
  .min(ARTICLE_LIMITS.contentMin, `Isi artikel minimal ${ARTICLE_LIMITS.contentMin} karakter.`)
  .max(ARTICLE_LIMITS.contentMax, `Isi artikel maksimal ${ARTICLE_LIMITS.contentMax} karakter.`);

const OptionalCoverUrlSchema = z
  .string()
  .nullable()
  .optional()
  .transform((raw, ctx) => {
    if (!raw || !raw.trim()) return null;
    const parsed = SafeHttpUrlSchema.safeParse(raw);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "URL gambar sampul harus menggunakan http:// atau https:// yang valid dan aman.",
      });
      return z.NEVER;
    }
    return parsed.data;
  });

const OptionalCategoryUuidSchema = z
  .string()
  .nullable()
  .optional()
  .transform((raw, ctx) => {
    const trimmed = raw?.trim() ?? "";
    if (!trimmed) return null;
    const parsed = UuidSchema.safeParse(trimmed);
    if (!parsed.success) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Kategori yang dipilih tidak valid.",
      });
      return z.NEVER;
    }
    return parsed.data;
  });

export const ArticleAuthorSubmitSchema = z.object({
  title: ArticleTitleSchema,
  category_id: z.string().trim().min(1, "Harap pilih Kategori Utama artikel.").pipe(UuidSchema),
  content: ArticleContentSchema,
  tags: z
    .array(
      z
        .string()
        .trim()
        .min(ARTICLE_LIMITS.tagMin, "Tag tidak boleh kosong.")
        .max(ARTICLE_LIMITS.tagMax, `Setiap tag maksimal ${ARTICLE_LIMITS.tagMax} karakter.`),
    )
    .max(ARTICLE_LIMITS.tagsMax, `Maksimal ${ARTICLE_LIMITS.tagsMax} tag per artikel.`),
  cover_url: OptionalCoverUrlSchema,
  status: z.enum(["draft", "pending"], {
    errorMap: () => ({ message: "Status pengajuan artikel tidak valid." }),
  }),
});

export const ArticleAdminQuickEditSchema = z.object({
  title: ArticleTitleSchema,
  category_id: OptionalCategoryUuidSchema,
  content: ArticleContentSchema,
});

export const ArticleModerationSchema = z
  .object({
    status: z.enum(["pending", "published", "rejected"], {
      errorMap: () => ({ message: "Status moderasi artikel tidak valid." }),
    }),
    visibility: z
      .enum(["public", "members"], {
        errorMap: () => ({ message: "Visibilitas artikel harus Publik atau Anggota." }),
      })
      .optional(),
    admin_note: z
      .string()
      .trim()
      .max(ARTICLE_LIMITS.noteMax, `Catatan moderasi maksimal ${ARTICLE_LIMITS.noteMax} karakter.`)
      .optional()
      .default(""),
  })
  .superRefine((data, ctx) => {
    if (data.status === "published" && !data.visibility) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["visibility"],
        message: "Visibilitas artikel wajib dipilih saat menerbitkan artikel.",
      });
    }
    if (data.status === "rejected" && data.admin_note.length < ARTICLE_LIMITS.noteMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["admin_note"],
        message: `Catatan penolakan wajib diisi minimal ${ARTICLE_LIMITS.noteMin} karakter agar pemilik bengkel dapat memperbaikinya.`,
      });
    }
  })
  .transform((data) =>
    buildModerationUpdatePayload(
      data.visibility !== undefined
        ? { status: data.status, visibility: data.visibility }
        : { status: data.status },
      data.admin_note,
    ),
  );

export const ArticleCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(
      ARTICLE_LIMITS.categoryNameMin,
      `Nama kategori minimal ${ARTICLE_LIMITS.categoryNameMin} karakter.`,
    )
    .max(
      ARTICLE_LIMITS.categoryNameMax,
      `Nama kategori maksimal ${ARTICLE_LIMITS.categoryNameMax} karakter.`,
    ),
  slug: SlugSchema,
  sort_order: numberFromInput(
    z
      .number({ invalid_type_error: "Urutan tampil harus berupa angka." })
      .finite("Urutan tampil harus berupa angka yang valid.")
      .int("Urutan tampil harus berupa bilangan bulat.")
      .min(0, "Urutan tampil minimal 0."),
    "Urutan tampil wajib diisi dengan angka valid.",
  ),
});

export type ArticleAuthorSubmitPayload = z.infer<typeof ArticleAuthorSubmitSchema>;
export type ArticleAdminQuickEditPayload = z.infer<typeof ArticleAdminQuickEditSchema>;
export type ArticleModerationPayload = z.infer<typeof ArticleModerationSchema>;
export type ArticleCategoryPayload = z.infer<typeof ArticleCategorySchema>;
