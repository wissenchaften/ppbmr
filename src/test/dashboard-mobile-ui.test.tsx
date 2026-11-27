import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { Tables } from "@/integrations/supabase/types";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { ProfileSections } from "@/components/dashboard/ProfileSections";
import { ImageUploader } from "@/components/ImageUploader";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { TagInput } from "@/components/TagInput";
import { getProfileCompletion, workshopToFormState } from "@/components/dashboard/constants";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    params,
    className,
  }: {
    children: ReactNode;
    params?: { slug?: string };
    className?: string;
  }) => (
    <a href={`/bengkel/${params?.slug ?? ""}`} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/storage", () => ({
  uploadArticleCover: vi.fn(),
  uploadWorkshopLogo: vi.fn(),
  deleteArticleCover: vi.fn(),
}));

function makeWorkshop(overrides: Partial<Tables<"workshops">> = {}): Tables<"workshops"> {
  return {
    id: "ws-1",
    name: "Bengkel Mobil Sejahtera Sentosa Malang Raya",
    slug: "bengkel-sejahtera",
    address: "Jl. Soekarno Hatta No. 10",
    area: "Kota Malang",
    lat: -7.95,
    lng: 112.61,
    services: ["Ganti Oli", "Tune Up"],
    benefits: ["Garansi Servis"],
    maps_url: "https://maps.app.goo.gl/abc",
    logo_url: null,
    organization_profile: "Anggota PPBMR",
    description: "",
    phone: "0341-555123",
    hours: "Senin - Sabtu: 08.00 - 17.00",
    website: "https://majujaya.id",
    instagram: "https://instagram.com/majujaya",
    facebook: null,
    youtube: null,
    tiktok: null,
    whatsapp: "https://wa.me/628123456789",
    profile_article: "",
    promo_title: null,
    promo_text: null,
    owner_id: "user-1",
    is_active: true,
    sort_order: 1,
    created_at: "2026-01-01T00:00:00Z",
    ...overrides,
  };
}

function makeArticle(overrides: Partial<Tables<"articles">> = {}): Tables<"articles"> {
  return {
    id: "art-1",
    workshop_id: "ws-1",
    author_id: "user-1",
    category_id: "cat-1",
    title: "Tips Merawat Sistem Pendingin Mesin dan Radiator Agar Tidak Overheat",
    content: "Isi artikel panduan perawatan mobil.",
    cover_url: null,
    tags: ["radiator", "mesin"],
    status: "published",
    visibility: "public",
    admin_note: null,
    published_at: "2026-01-05T00:00:00Z",
    created_at: "2026-01-04T00:00:00Z",
    ...overrides,
  };
}

describe("DashboardOverview mobile cards", () => {
  it("renders rejected article, completion percentage, missing fields, and routes clicks", () => {
    const workshop = makeWorkshop();
    const form = workshopToFormState(workshop);
    const completion = getProfileCompletion(form, true);
    const rejectedArticle = makeArticle({
      id: "art-rej",
      status: "rejected",
      admin_note: "Tambahkan foto kondisi bengkel.",
    });

    const onNavigateSection = vi.fn();
    const onEditRejectedArticle = vi.fn();
    const onWriteNewArticle = vi.fn();

    render(
      <DashboardOverview
        workshop={workshop}
        completion={completion}
        articles={[rejectedArticle, makeArticle({ id: "art-2", status: "draft" })]}
        articlesLoading={false}
        onNavigateSection={onNavigateSection}
        onEditRejectedArticle={onEditRejectedArticle}
        onWriteNewArticle={onWriteNewArticle}
      />,
    );

    expect(screen.getByText("1 Artikel Perlu Diperbaiki")).toBeDefined();
    expect(screen.getByText(`${completion.percentage}%`)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Perbaiki Artikel" }));
    expect(onEditRejectedArticle).toHaveBeenCalledWith(rejectedArticle);

    fireEvent.click(screen.getByRole("button", { name: "Logo Bengkel" }));
    expect(onNavigateSection).toHaveBeenCalledWith("identity");

    fireEvent.click(screen.getByRole("button", { name: "Pasang Promo Bengkel" }));
    expect(onNavigateSection).toHaveBeenCalledWith("promo");

    fireEvent.click(screen.getByRole("button", { name: "Daftar Artikel" }));
    expect(onNavigateSection).toHaveBeenCalledWith("articles");

    fireEvent.click(screen.getByRole("button", { name: "Tulis Baru" }));
    expect(onWriteNewArticle).toHaveBeenCalledTimes(1);
  });
});

describe("ProfileSections mobile interactions", () => {
  it("toggles promo switch and applies promo preset and validity chip", () => {
    const workshop = makeWorkshop();
    let form = workshopToFormState(workshop);
    const onChangeForm = vi.fn((updater) => {
      form = updater(form);
    });
    const onChangePromoActive = vi.fn();

    const { rerender } = render(
      <ProfileSections
        section="promo"
        workshop={workshop}
        userId="user-1"
        form={form}
        onChangeForm={onChangeForm}
        isPromoActive={false}
        onChangePromoActive={onChangePromoActive}
        isSaving={false}
        parsedPoint={{ lat: -7.95, lng: 112.61 }}
        resolvedUrl=""
        detectedBusinessName={null}
        resolvingMaps={false}
        fillingAi={false}
        onResolveMaps={vi.fn()}
        onAutofill={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Aktifkan Promo Sekarang/i }));
    expect(onChangePromoActive).toHaveBeenCalledWith(true);

    rerender(
      <ProfileSections
        section="promo"
        workshop={workshop}
        userId="user-1"
        form={form}
        onChangeForm={onChangeForm}
        isPromoActive={true}
        onChangePromoActive={onChangePromoActive}
        isSaving={false}
        parsedPoint={{ lat: -7.95, lng: 112.61 }}
        resolvedUrl=""
        detectedBusinessName={null}
        resolvingMaps={false}
        fillingAi={false}
        onResolveMaps={vi.fn()}
        onAutofill={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ganti Oli + Filter" }));
    expect(onChangeForm).toHaveBeenCalled();
    expect(form.promo_title).toContain("Diskon 20%");
  });

  it("opens writing helper in story section", () => {
    const workshop = makeWorkshop();
    const form = workshopToFormState(workshop);

    render(
      <ProfileSections
        section="story"
        workshop={workshop}
        userId="user-1"
        form={form}
        onChangeForm={vi.fn()}
        isPromoActive={false}
        onChangePromoActive={vi.fn()}
        isSaving={false}
        parsedPoint={null}
        resolvedUrl=""
        detectedBusinessName={null}
        resolvingMaps={false}
        fillingAi={false}
        onResolveMaps={vi.fn()}
        onAutofill={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Butuh Bantuan \/ Contoh Draf\?/i }));
    expect(screen.getByText(/Pilih contoh draf siap pakai/i)).toBeDefined();
  });
});

describe("ImageUploader, MarkdownEditor, and TagInput touch controls", () => {
  it("exposes visible mobile action buttons in ImageUploader and clears value on Hapus", () => {
    const onChange = vi.fn();
    render(
      <ImageUploader value="https://example.com/cover.webp" onChange={onChange} userId="user-1" />,
    );

    const removeButtons = screen.getAllByRole("button", { name: /Hapus/i });
    expect(removeButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(removeButtons[removeButtons.length - 1]!);
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("switches MarkdownEditor tabs and opens YouTube popover", () => {
    render(<MarkdownEditor value="Halo **bengkel**" onChange={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Pratinjau" }));
    expect(screen.getByText("bengkel")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Tulis" }));
    fireEvent.click(screen.getByRole("button", { name: "Sisipkan Video YouTube" }));
    expect(screen.getByPlaceholderText("https://www.youtube.com/watch?v=...")).toBeDefined();
  });

  it("adds and removes tags in TagInput", () => {
    const onChange = vi.fn();
    render(<TagInput value={["oli"]} onChange={onChange} />);

    const input = screen.getByPlaceholderText("Ketik tag lalu tekan Enter...");
    fireEvent.change(input, { target: { value: "Rem" } });
    fireEvent.click(screen.getByRole("button", { name: /Tambah/i }));
    expect(onChange).toHaveBeenCalledWith(["oli", "rem"]);

    fireEvent.click(screen.getByRole("button", { name: "Hapus tag oli" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
