import { describe, it, expect } from "vitest";
import { deleteArticleCover, uploadArticleCover, uploadWorkshopLogo } from "@/lib/storage";

describe("storage helpers", () => {
  it("returns false for empty, unsafe, or non-storage URL in deleteArticleCover", async () => {
    expect(await deleteArticleCover("")).toBe(false);
    expect(await deleteArticleCover("https://example.com/some-image.jpg")).toBe(false);
    expect(await deleteArticleCover("javascript:alert(1)//article-covers/u1/a.png")).toBe(false);
    expect(await deleteArticleCover("http://localhost/article-covers/u1/a.png")).toBe(false);
  });

  it("rejects article cover upload when userId is missing/non-UUID, extension not whitelisted, or file is invalid", async () => {
    const validFile = new File(["img"], "cover.png", { type: "image/png" });
    expect(await uploadArticleCover(validFile, "")).toEqual({
      error: "ID pengguna tidak ditemukan.",
    });
    expect(await uploadArticleCover(validFile, "not-a-uuid")).toEqual({
      error: "ID pengguna tidak valid.",
    });

    const badExt = new File(["img"], "cover.svg", { type: "image/png" });
    expect(await uploadArticleCover(badExt, "550e8400-e29b-41d4-a716-446655440001")).toEqual({
      error: "Ekstensi file tidak didukung. Gunakan .jpg, .jpeg, .png, atau .webp.",
    });

    const invalidType = new File(["txt"], "doc.txt", { type: "text/plain" });
    expect(await uploadArticleCover(invalidType, "user-1")).toEqual({
      error: "Format file tidak didukung. Harap unggah gambar JPG, PNG, atau WebP.",
    });

    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.png", {
      type: "image/png",
    });
    expect(await uploadArticleCover(oversized, "user-1")).toEqual({
      error: "Ukuran gambar terlalu besar. Maksimal ukuran file adalah 5MB.",
    });
  });

  it("rejects workshop logo upload when workshopId is missing/non-UUID, extension not whitelisted, or file is invalid", async () => {
    const validFile = new File(["img"], "logo.png", { type: "image/png" });
    expect(await uploadWorkshopLogo(validFile, "")).toEqual({
      error: "ID bengkel tidak ditemukan.",
    });
    expect(await uploadWorkshopLogo(validFile, "not-a-uuid")).toEqual({
      error: "ID bengkel tidak valid.",
    });

    const badExt = new File(["img"], "logo.exe", { type: "image/png" });
    expect(await uploadWorkshopLogo(badExt, "550e8400-e29b-41d4-a716-446655440002")).toEqual({
      error: "Ekstensi file tidak didukung. Gunakan .jpg, .jpeg, .png, atau .webp.",
    });

    const invalidType = new File(["svg"], "logo.svg", { type: "image/svg+xml" });
    expect(await uploadWorkshopLogo(invalidType, "ws-1")).toEqual({
      error: "Format file tidak didukung. Harap unggah logo bertipe JPG, PNG, atau WebP.",
    });

    const oversized = new File([new Uint8Array(2 * 1024 * 1024 + 1)], "big-logo.png", {
      type: "image/png",
    });
    expect(await uploadWorkshopLogo(oversized, "ws-1")).toEqual({
      error: "Ukuran file logo terlalu besar. Maksimal ukuran file adalah 2MB.",
    });
  });
});
