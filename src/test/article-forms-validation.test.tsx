import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Tables } from "@/integrations/supabase/types";
import { ArticleSection } from "@/components/dashboard/ArticleSection";
import { ArticleReviewSheet, type AdminArticleItem } from "@/components/admin/ArticleReviewSheet";
import { ArticleManagement } from "@/components/admin/ArticleManagement";

const mockArticleInsert = vi.fn();
const mockArticleUpdateEq = vi.fn();
const mockArticleUpdate = vi.fn(() => ({ eq: mockArticleUpdateEq }));
const mockCategoryInsert = vi.fn();
const mockCategoryUpdateEq = vi.fn();
const mockCategoryUpdate = vi.fn(() => ({ eq: mockCategoryUpdateEq }));
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

const VALID_WORKSHOP_ID = "550e8400-e29b-41d4-a716-446655440001";
const VALID_USER_ID = "550e8400-e29b-41d4-a716-446655440099";
const VALID_CATEGORY_ID = "550e8400-e29b-41d4-a716-446655440010";
const VALID_ARTICLE_ID = "550e8400-e29b-41d4-a716-446655440020";

const sampleWorkshop: Tables<"workshops"> = {
  id: VALID_WORKSHOP_ID,
  slug: "bengkel-maju",
  name: "Bengkel Maju",
  address: "Jl. Soekarno Hatta No. 1",
  area: "Kota Malang",
  lat: -7.95,
  lng: 112.61,
  phone: null,
  whatsapp: null,
  hours: null,
  services: [],
  benefits: [],
  description: null,
  organization_profile: null,
  profile_article: null,
  promo_title: null,
  promo_text: null,
  logo_url: null,
  maps_url: null,
  website: null,
  instagram: null,
  facebook: null,
  youtube: null,
  tiktok: null,
  owner_id: VALID_USER_ID,
  is_active: true,
  sort_order: 1,
  created_at: "2026-11-01T00:00:00Z",
};

const sampleCategory: Tables<"article_categories"> = {
  id: VALID_CATEGORY_ID,
  name: "Perawatan Berkala",
  slug: "perawatan-berkala",
  sort_order: 1,
  created_at: "2026-11-01T00:00:00Z",
};

const sampleAdminArticle: AdminArticleItem = {
  id: VALID_ARTICLE_ID,
  workshop_id: VALID_WORKSHOP_ID,
  author_id: VALID_USER_ID,
  category_id: VALID_CATEGORY_ID,
  title: "Cara Merawat Radiator Mobil",
  content: "Pastikan air radiator diperiksa secara rutin setiap minggu.",
  cover_url: null,
  tags: ["radiator"],
  status: "pending",
  visibility: "public",
  admin_note: null,
  published_at: null,
  created_at: "2026-11-01T00:00:00Z",
  workshops: { name: "Bengkel Maju", logo_url: null, slug: "bengkel-maju" },
  article_categories: { name: "Perawatan Berkala" },
};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to?: string }) => (
    <a href={to ?? "/"}>{children}</a>
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: vi.fn(),
  },
}));

vi.mock("@/lib/storage", () => ({
  uploadArticleCover: vi.fn(),
  deleteArticleCover: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "article_categories") {
        return {
          select: () => ({
            order: async () => ({ data: [sampleCategory], error: null }),
          }),
          insert: mockCategoryInsert,
          update: mockCategoryUpdate,
        };
      }
      if (table === "articles") {
        return {
          select: (cols?: string) => {
            if (cols === "category_id") {
              return Promise.resolve({
                data: [{ category_id: VALID_CATEGORY_ID }],
                error: null,
              });
            }
            return {
              eq: () => ({
                order: async () => ({ data: [], error: null }),
              }),
              order: async () => ({ data: [sampleAdminArticle], error: null }),
            };
          },
          insert: mockArticleInsert,
          update: mockArticleUpdate,
        };
      }
      return {
        select: async () => ({ data: [], error: null }),
      };
    },
  },
}));

function renderWithQuery(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

describe("Article, Moderation, and Category UI validation seams", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockArticleInsert.mockResolvedValue({ error: null });
    mockArticleUpdateEq.mockResolvedValue({ error: null });
    mockCategoryInsert.mockResolvedValue({ error: null });
    mockCategoryUpdateEq.mockResolvedValue({ error: null });
  });

  it("validates ArticleSection draft and pending submissions before calling Supabase insert", async () => {
    renderWithQuery(
      <ArticleSection
        workshop={sampleWorkshop}
        uid={VALID_USER_ID}
        sub="write"
        onSubChange={vi.fn()}
        externalEditArticle={null}
        onClearExternalEdit={vi.fn()}
      />,
    );

    const titleInput = await screen.findByLabelText(/Judul Artikel/i);
    const catSelect = screen.getByLabelText(/Kategori Utama/i);
    const contentInput = screen.getByLabelText(/Isi Konten Artikel/i);

    fireEvent.change(titleInput, { target: { value: "Hi" } });
    fireEvent.change(contentInput, { target: { value: "Pendek" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan sebagai Draf/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
      expect(titleInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockArticleInsert).not.toHaveBeenCalled();

    fireEvent.change(titleInput, { target: { value: "  Tips Perawatan Oli Mesin  " } });
    fireEvent.change(catSelect, { target: { value: VALID_CATEGORY_ID } });
    fireEvent.change(contentInput, {
      target: { value: "Ganti oli secara berkala setiap 5.000 km agar mesin awet." },
    });

    fireEvent.click(screen.getByRole("button", { name: /Simpan sebagai Draf/i }));

    await waitFor(() => {
      expect(mockArticleInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          workshop_id: VALID_WORKSHOP_ID,
          author_id: VALID_USER_ID,
          title: "Tips Perawatan Oli Mesin",
          category_id: VALID_CATEGORY_ID,
          status: "draft",
        }),
      );
    });
  });

  it("enforces rejection note length and quick edit validation in ArticleReviewSheet", async () => {
    renderWithQuery(
      <ArticleReviewSheet
        article={sampleAdminArticle}
        categories={[{ id: VALID_CATEGORY_ID, name: "Perawatan Berkala" }]}
        open={true}
        onOpenChange={vi.fn()}
      />,
    );

    const noteInput = await screen.findByLabelText(/Catatan Moderasi/i);
    fireEvent.change(noteInput, { target: { value: "No" } });
    fireEvent.click(screen.getByRole("button", { name: /Tolak Artikel/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        expect.stringMatching(/Catatan penolakan wajib diisi minimal 5 karakter/i),
      );
      expect(noteInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockArticleUpdate).not.toHaveBeenCalled();

    fireEvent.change(noteInput, { target: { value: "Tambahkan foto kondisi radiator." } });
    fireEvent.click(screen.getByRole("button", { name: /Tolak Artikel/i }));

    await waitFor(() => {
      expect(mockArticleUpdate).toHaveBeenCalledWith({
        status: "rejected",
        admin_note: "Tambahkan foto kondisi radiator.",
        published_at: null,
      });
    });

    // Quick edit validation
    fireEvent.click(screen.getByRole("button", { name: /Edit Ringan/i }));
    const editTitle = await screen.findByLabelText(/Judul Artikel/i);
    fireEvent.change(editTitle, { target: { value: "A" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(editTitle.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockArticleUpdate).toHaveBeenCalledTimes(1);
  });

  it("validates category add and edit in ArticleManagement before calling Supabase", async () => {
    renderWithQuery(
      <ArticleManagement activeSub="categories" onSubChange={vi.fn()} pendingCount={0} />,
    );

    const editCatBtn = await screen.findByRole("button", {
      name: /Edit kategori Perawatan Berkala/i,
    });
    fireEvent.click(editCatBtn);

    const slugInput = await screen.findByLabelText(/Slug URL/i);
    const orderInput = screen.getByLabelText(/Urutan Tampil/i);

    fireEvent.change(slugInput, { target: { value: "Slug Tidak Valid!" } });
    fireEvent.change(orderInput, { target: { value: "-2" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalled();
      expect(slugInput.getAttribute("aria-invalid")).toBe("true");
      expect(orderInput.getAttribute("aria-invalid")).toBe("true");
    });
    expect(mockCategoryUpdate).not.toHaveBeenCalled();

    fireEvent.change(slugInput, { target: { value: "perawatan-rutin" } });
    fireEvent.change(orderInput, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: /Simpan Perubahan/i }));

    await waitFor(() => {
      expect(mockCategoryUpdate).toHaveBeenCalledWith({
        name: "Perawatan Berkala",
        slug: "perawatan-rutin",
        sort_order: 3,
      });
    });
  });
});
