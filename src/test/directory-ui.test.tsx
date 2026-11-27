import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WorkshopCard, type DirectoryWorkshopItem } from "@/components/directory/WorkshopCard";
import { WorkshopMapPanel } from "@/components/directory/WorkshopMapPanel";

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

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

const sampleWorkshop: DirectoryWorkshopItem = {
  id: "w-1",
  slug: "bengkel-sejahtera",
  name: "Bengkel Sejahtera",
  address: "Jl. Soekarno Hatta No. 12",
  area: "Kota Malang",
  phone: "081234567890",
  whatsapp: "081234567890",
  hours: "08.00 - 17.00",
  services: ["Servis AC", "Ganti Oli", "Tune Up", "Spooring", "Kaki-kaki"],
  logo_url: null,
  maps_url: null,
  lat: -7.9465,
  lng: 112.6156,
  promo_title: "Diskon 15% Ganti Oli",
  promo_text: "Berlaku akhir pekan",
  distance: 1.4,
};

describe("WorkshopCard", () => {
  it("renders combined nearest distance badge, compact promo strip, and capped 3 service tags", () => {
    render(
      <ul>
        <WorkshopCard
          workshop={sampleWorkshop}
          isSelected
          isTopNearest
          onSelectMap={vi.fn()}
          onOpenMapModal={vi.fn()}
        />
      </ul>,
    );

    expect(screen.getByText("#1 Terdekat · 1.4 km")).toBeDefined();
    expect(screen.getByText("Promo: Diskon 15% Ganti Oli")).toBeDefined();
    expect(screen.getByText("+2 layanan lain")).toBeDefined();
    expect(screen.getByText("Aktif di Peta")).toBeDefined();
  });

  it("focuses desktop map consistently, exposes explicit Profil Lengkap link, and opens tablet/mobile map modal", () => {
    const onSelectMap = vi.fn();
    const onOpenMapModal = vi.fn();

    render(
      <ul>
        <WorkshopCard
          workshop={sampleWorkshop}
          isSelected={false}
          isTopNearest={false}
          onSelectMap={onSelectMap}
          onOpenMapModal={onOpenMapModal}
        />
      </ul>,
    );

    const profileLink = screen.getByRole("link", { name: /Profil Lengkap/i });
    expect(profileLink.getAttribute("href")).toBe("/bengkel/bengkel-sejahtera");

    fireEvent.click(screen.getByRole("button", { name: "Tampilkan Bengkel Sejahtera di peta" }));
    expect(onSelectMap).toHaveBeenCalledWith("w-1");

    fireEvent.click(screen.getByRole("button", { name: "Peta lokasi Bengkel Sejahtera" }));
    expect(onOpenMapModal).toHaveBeenCalledWith("w-1");

    const directionsBtn = screen.getByRole("button", { name: /Rute/i });
    fireEvent.click(directionsBtn);
    const menu = screen.getByRole("menu");
    expect(menu.className).toContain("left-0");
    expect(menu.className).toContain("max-w-[calc(100vw-2rem)]");
  });
});

describe("WorkshopMapPanel", () => {
  it("displays workshop counter, distance, phone, promo, and handles prev/next navigation", () => {
    const onPrev = vi.fn();
    const onNext = vi.fn();

    render(
      <WorkshopMapPanel
        selected={sampleWorkshop}
        selectedIndex={0}
        totalCount={3}
        onSelectPrevious={onPrev}
        onSelectNext={onNext}
      />,
    );

    expect(screen.getByText("Bengkel 1 dari 3")).toBeDefined();
    expect(screen.getByText("1.4 km")).toBeDefined();
    expect(screen.getByText("081234567890")).toBeDefined();
    expect(screen.getByText("Berlaku akhir pekan")).toBeDefined();

    const prevBtn = screen.getByRole("button", {
      name: "Bengkel sebelumnya di peta",
    }) as HTMLButtonElement;
    const nextBtn = screen.getByRole("button", {
      name: "Bengkel berikutnya di peta",
    }) as HTMLButtonElement;

    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    fireEvent.click(nextBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("renders Google Maps review link only when a valid maps_url exists", () => {
    const { rerender } = render(
      <ul>
        <WorkshopCard
          workshop={{ ...sampleWorkshop, maps_url: "https://maps.app.goo.gl/bengkel123" }}
          isSelected={false}
          isTopNearest={false}
          onSelectMap={vi.fn()}
        />
      </ul>,
    );

    const cardReviewLink = screen.getByRole("link", {
      name: "Ulasan Google Maps Bengkel Sejahtera",
    });
    expect(cardReviewLink.getAttribute("href")).toBe("https://maps.app.goo.gl/bengkel123");
    expect(cardReviewLink.getAttribute("target")).toBe("_blank");

    rerender(
      <ul>
        <WorkshopCard
          workshop={{ ...sampleWorkshop, maps_url: null }}
          isSelected={false}
          isTopNearest={false}
          onSelectMap={vi.fn()}
        />
      </ul>,
    );
    expect(screen.queryByRole("link", { name: "Ulasan Google Maps Bengkel Sejahtera" })).toBeNull();

    rerender(
      <WorkshopMapPanel
        selected={{ ...sampleWorkshop, maps_url: "https://maps.app.goo.gl/bengkel123" }}
        selectedIndex={0}
        totalCount={1}
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
      />,
    );
    const panelReviewLink = screen.getByRole("link", {
      name: "Ulasan Google Maps Bengkel Sejahtera",
    });
    expect(panelReviewLink.getAttribute("href")).toBe("https://maps.app.goo.gl/bengkel123");
  });

  it("bounds height and enables internal scroll for long content in sidebar and modal variants", () => {
    const longWorkshop: DirectoryWorkshopItem = {
      ...sampleWorkshop,
      description: "Tagline sangat panjang ".repeat(12),
      address: "Jalan sangat panjang sekali ".repeat(10),
      benefits: ["Garansi Servis", "Ruang Tunggu Ber-AC", "Free Wi-Fi", "Musholla Nyaman"],
      promo_text: "Syarat dan ketentuan promo yang cukup panjang ".repeat(8),
    };

    const { container, rerender } = render(
      <WorkshopMapPanel
        selected={longWorkshop}
        selectedIndex={0}
        totalCount={2}
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        variant="sidebar"
      />,
    );

    const sidebarRoot = container.querySelector("aside > div");
    expect(sidebarRoot?.className).toContain("max-h-[calc(100dvh-7rem)]");
    expect(screen.getByText("+1 keunggulan")).toBeDefined();

    rerender(
      <WorkshopMapPanel
        selected={longWorkshop}
        selectedIndex={0}
        totalCount={2}
        onSelectPrevious={vi.fn()}
        onSelectNext={vi.fn()}
        variant="modal"
      />,
    );

    const modalRoot = container.firstElementChild;
    expect(modalRoot?.className).toContain("max-h-[calc(100dvh-8.5rem)]");
  });

  it("highlights USP tagline, benefits, 24h status, article count, and clickable workshop title", () => {
    const richWorkshop: DirectoryWorkshopItem = {
      ...sampleWorkshop,
      hours: "24 Jam (Layanan Panggilan Darurat)",
      description: "Spesialis AC dingin dan scanner ECU modern",
      benefits: ["Garansi Servis", "Ruang Tunggu Ber-AC", "Free Wi-Fi", "Musholla Nyaman"],
      published_article_count: 2,
    };

    render(
      <ul>
        <WorkshopCard
          workshop={richWorkshop}
          isSelected={false}
          isTopNearest={false}
          onSelectMap={vi.fn()}
        />
      </ul>,
    );

    expect(screen.getByText("Spesialis AC dingin dan scanner ECU modern")).toBeDefined();
    expect(screen.getByText("Buka 24 Jam")).toBeDefined();
    expect(screen.getByText("Garansi Servis")).toBeDefined();
    expect(screen.getByText("Ruang Tunggu Ber-AC")).toBeDefined();
    expect(screen.getByText("Free Wi-Fi")).toBeDefined();
    expect(screen.getByText("+1 keunggulan")).toBeDefined();

    const titleLink = screen.getByRole("link", { name: "Bengkel Sejahtera" });
    expect(titleLink.getAttribute("href")).toBe("/bengkel/bengkel-sejahtera");

    const articleBadgeLink = screen.getByRole("link", { name: /2 Artikel Tips/i });
    expect(articleBadgeLink.getAttribute("href")).toBe("/bengkel/bengkel-sejahtera");
  });
});
