import { z } from "zod";
import { SlugSchema, UuidSchema } from "@/lib/schemas/common";

export const ADMIN_TABS = ["overview", "articles", "workshops", "users", "reports"] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

export const ADMIN_ARTICLES_SUBS = ["review", "all", "categories"] as const;
export type AdminArticlesSub = (typeof ADMIN_ARTICLES_SUBS)[number];

export const ADMIN_WORKSHOPS_SUBS = ["directory", "applications", "owners"] as const;
export type AdminWorkshopsSub = (typeof ADMIN_WORKSHOPS_SUBS)[number];

export const ADMIN_REPORTS_SUBS = ["analytics", "audit", "settings"] as const;
export type AdminReportsSub = (typeof ADMIN_REPORTS_SUBS)[number];

export type AdminSearchParams =
  | { tab: "overview"; sub?: undefined }
  | { tab: "articles"; sub: AdminArticlesSub }
  | { tab: "workshops"; sub: AdminWorkshopsSub }
  | { tab: "users"; sub?: undefined }
  | { tab: "reports"; sub: AdminReportsSub };

function pickSub<T extends readonly string[]>(
  rawSub: string | undefined,
  allowed: T,
  fallback: T[number],
): T[number] {
  return rawSub && (allowed as readonly string[]).includes(rawSub)
    ? (rawSub as T[number])
    : fallback;
}

export const AdminSearchSchema = z
  .object({
    tab: z.enum(ADMIN_TABS).optional().catch(undefined),
    sub: z.string().optional().catch(undefined),
  })
  .transform((raw): AdminSearchParams => {
    switch (raw.tab) {
      case "articles":
        return { tab: "articles", sub: pickSub(raw.sub, ADMIN_ARTICLES_SUBS, "review") };
      case "workshops":
        return { tab: "workshops", sub: pickSub(raw.sub, ADMIN_WORKSHOPS_SUBS, "directory") };
      case "users":
        return { tab: "users" };
      case "reports":
        return { tab: "reports", sub: pickSub(raw.sub, ADMIN_REPORTS_SUBS, "analytics") };
      default:
        return { tab: "overview" };
    }
  });

export const DASHBOARD_SECTIONS = [
  "overview",
  "identity",
  "services",
  "promo",
  "story",
  "articles",
  "account",
] as const;

export const DashboardSearchSchema = z
  .object({
    section: z.enum(DASHBOARD_SECTIONS).optional().catch(undefined),
    tab: z.enum(["profile", "articles"]).optional().catch(undefined),
    sub: z.enum(["list", "write"]).optional().catch(undefined),
  })
  .transform((raw) => {
    const section =
      raw.section ??
      (raw.tab === "articles" ? "articles" : raw.tab === "profile" ? "identity" : "overview");

    return {
      section,
      tab: raw.tab === "articles" ? ("articles" as const) : undefined,
      sub: raw.sub,
    };
  });

export const ArticlesSearchSchema = z.object({
  q: z
    .string()
    .trim()
    .max(120)
    .transform((v) => v || undefined)
    .optional()
    .catch(undefined),
  category: z
    .string()
    .trim()
    .max(80)
    .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v))
    .transform((v) => v || undefined)
    .optional()
    .catch(undefined),
});

export const AuthSearchSchema = z.object({
  mode: z.enum(["in", "up", "forgot", "reset"]).optional().catch(undefined),
  verified: z
    .union([z.literal("1"), z.literal(1), z.literal("true"), z.literal(true)])
    .transform(() => true as const)
    .optional()
    .catch(undefined),
});

export const ArticleIdParamSchema = UuidSchema;
export const WorkshopSlugParamSchema = SlugSchema;

export type DashboardSearchParams = z.infer<typeof DashboardSearchSchema>;
export type ArticlesSearchParams = z.infer<typeof ArticlesSearchSchema>;
export type AuthSearchParams = z.infer<typeof AuthSearchSchema>;
