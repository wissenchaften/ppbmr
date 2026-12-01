import { describe, expect, it } from "vitest";
import {
  AdminSearchSchema,
  ArticleIdParamSchema,
  ArticlesSearchSchema,
  AuthSearchSchema,
  DashboardSearchSchema,
  WorkshopSlugParamSchema,
} from "@/lib/schemas/routes";

describe("AdminSearchSchema", () => {
  it("normalizes tabs and per-tab sub-navigation", () => {
    expect(AdminSearchSchema.parse({})).toEqual({ tab: "overview" });
    expect(AdminSearchSchema.parse({ tab: "articles" })).toEqual({
      tab: "articles",
      sub: "review",
    });
    expect(AdminSearchSchema.parse({ tab: "articles", sub: "categories" })).toEqual({
      tab: "articles",
      sub: "categories",
    });
    expect(AdminSearchSchema.parse({ tab: "workshops", sub: "owners" })).toEqual({
      tab: "workshops",
      sub: "owners",
    });
    expect(AdminSearchSchema.parse({ tab: "reports", sub: "settings" })).toEqual({
      tab: "reports",
      sub: "settings",
    });
    expect(AdminSearchSchema.parse({ tab: "users", sub: "ignored" })).toEqual({ tab: "users" });
  });

  it("degrades gracefully when search params are corrupted", () => {
    expect(AdminSearchSchema.parse({ tab: "ngawur", sub: 123 })).toEqual({ tab: "overview" });
    expect(AdminSearchSchema.parse({ tab: "articles", sub: "invalid-sub" })).toEqual({
      tab: "articles",
      sub: "review",
    });
    expect(AdminSearchSchema.parse({ tab: 999 })).toEqual({ tab: "overview" });
  });
});

describe("DashboardSearchSchema", () => {
  it("preserves legacy tab=profile and tab=articles links and supports sub=list|write", () => {
    expect(DashboardSearchSchema.parse({})).toEqual({
      section: "overview",
      tab: undefined,
      sub: undefined,
    });
    expect(DashboardSearchSchema.parse({ tab: "profile" })).toEqual({
      section: "identity",
      tab: undefined,
      sub: undefined,
    });
    expect(DashboardSearchSchema.parse({ tab: "articles", sub: "write" })).toEqual({
      section: "articles",
      tab: "articles",
      sub: "write",
    });
    expect(DashboardSearchSchema.parse({ section: "articles", sub: "list" })).toEqual({
      section: "articles",
      tab: undefined,
      sub: "list",
    });
  });

  it("falls back safely on corrupted section, tab, or sub params", () => {
    expect(
      DashboardSearchSchema.parse({ section: "hacked", tab: "wrong", sub: "unknown" }),
    ).toEqual({
      section: "overview",
      tab: undefined,
      sub: undefined,
    });
  });
});

describe("ArticlesSearchSchema & AuthSearchSchema", () => {
  it("trims q, validates category slug, and catches invalid values safely", () => {
    expect(ArticlesSearchSchema.parse({ q: "  ganti oli  ", category: "perawatan-rutin" })).toEqual(
      {
        q: "ganti oli",
        category: "perawatan-rutin",
      },
    );
    expect(ArticlesSearchSchema.parse({ q: "   ", category: "INVALID SLUG!" })).toEqual({
      q: undefined,
      category: undefined,
    });
    expect(ArticlesSearchSchema.parse({ q: "a".repeat(200), category: 123 })).toEqual({
      q: undefined,
      category: undefined,
    });
  });

  it("validates auth mode and verified flag with safe fallbacks", () => {
    expect(AuthSearchSchema.parse({ mode: "up" })).toEqual({ mode: "up" });
    expect(AuthSearchSchema.parse({ mode: "reset" })).toEqual({ mode: "reset" });
    expect(AuthSearchSchema.parse({ mode: "evil" })).toEqual({ mode: undefined });
    expect(AuthSearchSchema.parse({ verified: "1" })).toEqual({ verified: true });
    expect(AuthSearchSchema.parse({ verified: true })).toEqual({ verified: true });
    expect(AuthSearchSchema.parse({ verified: "invalid" })).toEqual({ verified: undefined });
  });
});

describe("Dynamic route param schemas", () => {
  it("validates article UUID param and workshop slug param", () => {
    expect(ArticleIdParamSchema.safeParse("550e8400-e29b-41d4-a716-446655440020").success).toBe(
      true,
    );
    expect(ArticleIdParamSchema.safeParse("bukan-uuid").success).toBe(false);

    expect(WorkshopSlugParamSchema.safeParse("bengkel-maju-jaya").success).toBe(true);
    expect(WorkshopSlugParamSchema.safeParse("Bengkel Maju!").success).toBe(false);
    expect(WorkshopSlugParamSchema.safeParse("a").success).toBe(false);
  });
});
