import { describe, expect, it } from "vitest";
import { parseWithSchema } from "@/lib/schemas/common";
import {
  ArticleAdminQuickEditSchema,
  ArticleAuthorSubmitSchema,
  ArticleCategorySchema,
  ArticleModerationSchema,
} from "@/lib/schemas/article";

const VALID_CAT_ID = "550e8400-e29b-41d4-a716-446655440010";

describe("ArticleAuthorSubmitSchema", () => {
  const validPayload = {
    title: "  Tips Merawat Sistem Pendingin Mobil  ",
    category_id: VALID_CAT_ID,
    content: "Pastikan air radiator selalu pada batas normal dan periksa selang secara berkala.",
    tags: ["radiator", "perawatan"],
    cover_url: "https://cdn.example.com/cover.webp",
    status: "pending" as const,
  };

  it("validates and normalizes valid draft and pending article payloads", () => {
    const resPending = parseWithSchema(ArticleAuthorSubmitSchema, validPayload);
    expect(resPending.ok).toBe(true);
    if (resPending.ok) {
      expect(resPending.data.title).toBe("Tips Merawat Sistem Pendingin Mobil");
      expect(resPending.data.cover_url).toBe("https://cdn.example.com/cover.webp");
      expect(resPending.data.status).toBe("pending");
    }

    const resDraft = parseWithSchema(ArticleAuthorSubmitSchema, {
      ...validPayload,
      cover_url: "",
      status: "draft",
    });
    expect(resDraft.ok).toBe(true);
    if (resDraft.ok) {
      expect(resDraft.data.cover_url).toBeNull();
      expect(resDraft.data.status).toBe("draft");
    }
  });

  it("rejects short title, non-UUID category, short content, unsafe cover_url, and oversized tags", () => {
    const bad = parseWithSchema(ArticleAuthorSubmitSchema, {
      title: "Hi",
      category_id: "bukan-uuid",
      content: "Terlalu pendek",
      tags: ["x".repeat(41)],
      cover_url: "javascript:alert(1)",
      status: "draft",
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fieldErrors["title"]).toBeTruthy();
      expect(bad.fieldErrors["category_id"]).toBeTruthy();
      expect(bad.fieldErrors["cover_url"]).toBeTruthy();
      expect(bad.fieldErrors["tags.0"]).toBeTruthy();
    }

    const shortContent = parseWithSchema(ArticleAuthorSubmitSchema, {
      ...validPayload,
      content: "Pendek",
    });
    expect(shortContent.ok).toBe(false);
    if (!shortContent.ok) expect(shortContent.fieldErrors["content"]).toBeTruthy();

    const tooManyTags = parseWithSchema(ArticleAuthorSubmitSchema, {
      ...validPayload,
      tags: Array.from({ length: 11 }, (_, i) => `tag-${i}`),
    });
    expect(tooManyTags.ok).toBe(false);
    if (!tooManyTags.ok) expect(tooManyTags.fieldErrors["tags"]).toBeTruthy();
  });
});

describe("ArticleModerationSchema & ArticleAdminQuickEditSchema", () => {
  it("requires visibility when publishing and >= 5 char note when rejecting", () => {
    const missingVis = parseWithSchema(ArticleModerationSchema, {
      status: "published",
      admin_note: "",
    });
    expect(missingVis.ok).toBe(false);
    if (!missingVis.ok) expect(missingVis.fieldErrors["visibility"]).toBeTruthy();

    const shortReject = parseWithSchema(ArticleModerationSchema, {
      status: "rejected",
      admin_note: "No",
    });
    expect(shortReject.ok).toBe(false);
    if (!shortReject.ok) expect(shortReject.fieldErrors["admin_note"]).toBeTruthy();

    const okPublish = parseWithSchema(ArticleModerationSchema, {
      status: "published",
      visibility: "public",
      admin_note: "  ",
    });
    expect(okPublish.ok).toBe(true);
    if (okPublish.ok) {
      expect(okPublish.data).toEqual({
        status: "published",
        visibility: "public",
        admin_note: null,
      });
    }

    const okReject = parseWithSchema(ArticleModerationSchema, {
      status: "rejected",
      admin_note: "Tambahkan langkah pemeriksaan aki.",
    });
    expect(okReject.ok).toBe(true);
    if (okReject.ok) {
      expect(okReject.data).toEqual({
        status: "rejected",
        admin_note: "Tambahkan langkah pemeriksaan aki.",
        published_at: null,
      });
    }
  });

  it("validates admin quick edit with optional nullable UUID category", () => {
    const okNullCat = parseWithSchema(ArticleAdminQuickEditSchema, {
      title: "Judul Artikel Diperbarui",
      category_id: "",
      content: "Konten artikel yang sudah diperbarui oleh admin.",
    });
    expect(okNullCat.ok).toBe(true);
    if (okNullCat.ok) {
      expect(okNullCat.data.category_id).toBeNull();
    }

    const badCat = parseWithSchema(ArticleAdminQuickEditSchema, {
      title: "Judul Artikel Diperbarui",
      category_id: "invalid-cat",
      content: "Konten artikel yang sudah diperbarui oleh admin.",
    });
    expect(badCat.ok).toBe(false);
    if (!badCat.ok) expect(badCat.fieldErrors["category_id"]).toBeTruthy();
  });
});

describe("ArticleCategorySchema", () => {
  it("validates category name, lowercase hyphenated slug, and non-negative integer sort_order", () => {
    const ok = parseWithSchema(ArticleCategorySchema, {
      name: "  Perawatan Berkala  ",
      slug: "perawatan-berkala",
      sort_order: "0",
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data).toEqual({
        name: "Perawatan Berkala",
        slug: "perawatan-berkala",
        sort_order: 0,
      });
    }

    const bad = parseWithSchema(ArticleCategorySchema, {
      name: "A",
      slug: "Perawatan Berkala!",
      sort_order: "-1",
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.fieldErrors["name"]).toBeTruthy();
      expect(bad.fieldErrors["slug"]).toBeTruthy();
      expect(bad.fieldErrors["sort_order"]).toBeTruthy();
    }
  });
});
