import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { toast } from "sonner";
import {
  MapPin,
  Search,
  Phone,
  Clock,
  Sparkles,
  ShieldCheck,
  Wrench,
  MessageSquare,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  X,
  FileText,
  Tag,
  Map,
  List,
  ExternalLink,
  Users,
  Navigation,
  LocateFixed,
  Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { embedUrl } from "@/lib/maps";
import { DirectionsMenu } from "@/components/DirectionsMenu";
import {
  buildWhatsAppUrl,
  formatDate,
  stripMarkdownExcerpt,
  parseSearchQuery,
  matchesWorkshopSearch,
  calculateDistanceKm,
  formatDistance,
} from "@/lib/index-helpers";
import logo from "@/assets/ppbmr-logo.webp.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Daftar Bengkel Malang & Sekitarnya — PPBMR" },
      {
        name: "description",
        content:
          "Cari bengkel mobil terverifikasi anggota PPBMR di Kota Malang, Kabupaten Malang, dan Kota Batu. Lengkap dengan peta, promo hari ini, rute Google Maps, dan kontak langsung.",
      },
      { property: "og:title", content: "Daftar Bengkel Malang & Sekitarnya — PPBMR" },
      {
        property: "og:description",
        content:
          "Direktori resmi bengkel anggota PPBMR dengan teknisi berpengalaman, rute peta, dan kontak langsung.",
      },
    ],
  }),
  component: Index,
});

const AREAS = [
  "Semua",
  "Kota Malang",
  "Kabupaten Malang",
  "Kota Batu",
  "Mojokerto",
  "Lamongan",
  "Jombang",
  "Blitar",
  "Pasuruan",
  "Sidoarjo",
  "Tuban",
  "Jawa Timur Lainnya",
] as const;

const POPULAR_SERVICES = [
  "Semua Layanan",
  "Ganti Oli",
  "Tune Up",
  "Servis AC",
  "Kaki-kaki",
  "Spooring & Balancing",
  "Overhaul Mesin",
  "Cat & Body Repair",
  "Emergency 24 Jam",
  "Transmisi Matic",
  "Kelistrikan & Audio",
  "Rem & Kopling",
  "Cuci & Salon Mobil",
] as const;

function Index() {
  const navigate = useNavigate();

  // 1. Query Data Bengkel
  const { data: workshops = [], isLoading: isWorkshopsLoading } = useQuery({
    queryKey: ["workshops"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshops")
        .select("*")
        .order("sort_order", { ascending: true, nullsFirst: false })
        .order("name");
      if (error) throw error;
      return data;
    },
  });

  // 2. Query 3 Artikel Edukasi Publik Terkini
  const { data: latestArticles = [] } = useQuery({
    queryKey: ["latest-articles-home"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select(
          "id,title,content,cover_url,published_at,workshops(name,logo_url),article_categories(name,slug)",
        )
        .eq("status", "published")
        .eq("visibility", "public")
        .order("published_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data;
    },
  });

  // State Filter & Pencarian
  const [q, setQ] = useState("");
  const [area, setArea] = useState<string>("Semua");
  const [selectedService, setSelectedService] = useState<string>("Semua Layanan");
  const [promoOnly, setPromoOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");

  // Geolocation & Proximity Sorting State
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [sortByDistance, setSortByDistance] = useState(false);

  const requestUserLocation = useCallback((autoSort = true) => {
    if (!navigator.geolocation) {
      toast.error("Peramban Anda tidak mendukung deteksi lokasi.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        if (autoSort) {
          setSortByDistance(true);
          setArea("Semua");
          toast.success("Lokasi terdeteksi! Menampilkan bengkel terdekat dari posisi Anda.");
        }
      },
      (err) => {
        setIsLocating(false);
        console.warn("Geolocation error:", err);
        toast.error(
          "Izin lokasi tidak diberikan. Silakan aktifkan izin lokasi di peramban Anda untuk mencari bengkel terdekat.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  // Horizontal Scroll & Drag-to-Scroll State for Services (Desktop & Mobile)
  const servicesScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const isMouseDownRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragScrollLeftRef = useRef(0);
  const hasDraggedRef = useRef(false);

  // Horizontal Scroll & Drag-to-Scroll State for Areas (Desktop & Mobile)
  const areaScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollAreaLeft, setCanScrollAreaLeft] = useState(false);
  const [canScrollAreaRight, setCanScrollAreaRight] = useState(false);

  const isAreaMouseDownRef = useRef(false);
  const dragAreaStartXRef = useRef(0);
  const dragAreaScrollLeftRef = useRef(0);
  const hasAreaDraggedRef = useRef(false);

  const checkAreaScrollability = useCallback(() => {
    const el = areaScrollRef.current;
    if (!el) return;
    setCanScrollAreaLeft(el.scrollLeft > 4);
    setCanScrollAreaRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkAreaScrollability();
    const el = areaScrollRef.current;
    if (!el) return;

    const onScroll = () => checkAreaScrollability();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [checkAreaScrollability]);

  const scrollAreas = (dir: "left" | "right") => {
    const el = areaScrollRef.current;
    if (!el) return;
    const offset = dir === "left" ? -240 : 240;
    el.scrollBy({ left: offset, behavior: "smooth" });
  };

  const handleAreaMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = areaScrollRef.current;
    if (!el) return;
    isAreaMouseDownRef.current = true;
    hasAreaDraggedRef.current = false;
    dragAreaStartXRef.current = e.pageX - el.offsetLeft;
    dragAreaScrollLeftRef.current = el.scrollLeft;
  };

  const handleAreaMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isAreaMouseDownRef.current) return;
    const el = areaScrollRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    const walk = x - dragAreaStartXRef.current;
    if (Math.abs(walk) > 4) {
      hasAreaDraggedRef.current = true;
      el.scrollLeft = dragAreaScrollLeftRef.current - walk;
    }
  };

  const handleAreaMouseUpOrLeave = () => {
    isAreaMouseDownRef.current = false;
  };

  const handleAreaClick = (targetArea: string) => {
    if (hasAreaDraggedRef.current) return;
    setArea(targetArea);
    setSortByDistance(false);
  };

  const checkScrollability = useCallback(() => {
    const el = servicesScrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkScrollability();
    const el = servicesScrollRef.current;
    if (!el) return;

    const onScroll = () => checkScrollability();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [checkScrollability]);

  const scrollServices = (dir: "left" | "right") => {
    const el = servicesScrollRef.current;
    if (!el) return;
    const offset = dir === "left" ? -240 : 240;
    el.scrollBy({ left: offset, behavior: "smooth" });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = servicesScrollRef.current;
    if (!el) return;
    isMouseDownRef.current = true;
    hasDraggedRef.current = false;
    dragStartXRef.current = e.pageX - el.offsetLeft;
    dragScrollLeftRef.current = el.scrollLeft;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isMouseDownRef.current) return;
    const el = servicesScrollRef.current;
    if (!el) return;
    const x = e.pageX - el.offsetLeft;
    const walk = x - dragStartXRef.current;
    if (Math.abs(walk) > 4) {
      hasDraggedRef.current = true;
      el.scrollLeft = dragScrollLeftRef.current - walk;
    }
  };

  const handleMouseUpOrLeave = () => {
    isMouseDownRef.current = false;
  };

  const handleServiceClick = (service: string) => {
    if (hasDraggedRef.current) return;
    setSelectedService(service);
  };

  // Counter Per Wilayah
  const areaCounts = useMemo(() => {
    const counts: Record<string, number> = {
      Semua: workshops.length,
    };
    for (const a of AREAS) {
      if (a !== "Semua") counts[a] = 0;
    }
    for (const w of workshops) {
      if (w.area) {
        counts[w.area] = (counts[w.area] ?? 0) + 1;
      }
    }
    return counts;
  }, [workshops]);

  // Jumlah Bengkel dengan Promo Aktif
  const promoCount = useMemo(() => {
    return workshops.filter((w) => Boolean(w.promo_title && w.promo_title.trim())).length;
  }, [workshops]);

  // Parsing Kata Kunci Pencarian (Smart Keyword & Category Stopwords)
  const parsedSearch = useMemo(() => parseSearchQuery(q), [q]);

  // Deteksi otomatis kata kunci pencarian terdekat (misal: "bengkel terdekat", "ac terdekat")
  useEffect(() => {
    if (parsedSearch.hasProximityIntent) {
      if (!userCoords && !isLocating) {
        requestUserLocation(true);
      } else if (userCoords && !sortByDistance) {
        setSortByDistance(true);
      }
    }
  }, [
    parsedSearch.hasProximityIntent,
    userCoords,
    isLocating,
    sortByDistance,
    requestUserLocation,
  ]);

  // Hasil Filter & Pengurutan Jarak Komprehensif
  const filtered = useMemo(() => {
    const matches = workshops.filter((w) => {
      // Filter Wilayah
      if (area !== "Semua" && w.area !== area) return false;

      // Filter Promo
      if (promoOnly && (!w.promo_title || !w.promo_title.trim())) return false;

      // Filter Layanan Khusus
      if (selectedService !== "Semua Layanan") {
        const hasService = w.services.some((s) =>
          s.toLowerCase().includes(selectedService.toLowerCase()),
        );
        if (!hasService) return false;
      }

      // Filter Teks Cerdas (Multi-Token AND dengan Stopword Kategori & Proximity)
      if (!matchesWorkshopSearch(w, parsedSearch)) return false;

      return true;
    });

    // Pasang kalkulasi jarak jika titik pengguna tersedia
    const withDistance = matches.map((w) => {
      let distance: number | null = null;
      if (userCoords && typeof w.lat === "number" && typeof w.lng === "number") {
        distance = calculateDistanceKm(userCoords.lat, userCoords.lng, w.lat, w.lng);
      }
      return { ...w, distance };
    });

    // Urutkan dari yang terdekat jika mode sortByDistance aktif
    if (sortByDistance && userCoords) {
      withDistance.sort((a, b) => {
        if (a.distance === null) return 1;
        if (b.distance === null) return -1;
        return a.distance - b.distance;
      });
    }

    return withDistance;
  }, [workshops, area, promoOnly, selectedService, parsedSearch, sortByDistance, userCoords]);

  // Pagination State (10 data per halaman)
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const directorySectionRef = useRef<HTMLDivElement>(null);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;

  // Reset ke halaman 1 saat filter pencarian, wilayah, atau layanan berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [q, area, selectedService, promoOnly, sortByDistance]);

  const paginatedWorkshops = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  // Bengkel Terpilih untuk Peta (fokus ke bengkel aktif atau bengkel pertama di halaman aktif)
  const selected =
    paginatedWorkshops.find((w) => w.id === selectedId) ?? paginatedWorkshops[0] ?? filtered[0];

  const pageNumbers = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | "ellipsis")[] = [];
    pages.push(1);
    if (currentPage > 3) {
      pages.push("ellipsis");
    }
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let p = start; p <= end; p++) {
      pages.push(p);
    }
    if (currentPage < totalPages - 2) {
      pages.push("ellipsis");
    }
    pages.push(totalPages);
    return pages;
  }, [totalPages, currentPage]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    const start = (newPage - 1) * PAGE_SIZE;
    const firstWorkshopOnPage = filtered[start];
    if (firstWorkshopOnPage) {
      setSelectedId(firstWorkshopOnPage.id);
    }
    directorySectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const hasActiveFilters =
    q.trim() !== "" ||
    area !== "Semua" ||
    selectedService !== "Semua Layanan" ||
    promoOnly ||
    sortByDistance;

  const handleResetFilters = () => {
    setQ("");
    setArea("Semua");
    setSelectedService("Semua Layanan");
    setPromoOnly(false);
    setSortByDistance(false);
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* =========================================================================
          1. HERO SECTION & VALUE PROPOSITION PPBMR
      ========================================================================== */}
      <section className="relative overflow-hidden bg-hero text-primary-foreground">
        <div className="relative mx-auto max-w-6xl px-4 py-12 md:py-16">
          <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-signal px-3.5 py-1 text-xs font-black uppercase tracking-wider text-signal-foreground shadow-sm">
                <ShieldCheck className="h-4 w-4" /> Paguyuban Resmi PPBMR
              </div>

              <h1 className="mt-4 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl md:text-5xl lg:text-6xl">
                Direktori Resmi Bengkel Mobil Terpercaya se-Malang Raya.
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed opacity-90 sm:text-lg">
                Jaringan {workshops.length} bengkel mobil anggota PPBMR di Kota Malang, Kabupaten
                Malang, dan Kota Batu. Terstandarisasi, teknisi berpengalaman, dan terhubung
                langsung dengan rute Google Maps.
              </p>

              {/* 3 Pilar Kepercayaan (Trust Pillars) */}
              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-signal/20 text-signal">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">Terverifikasi Resmi</h2>
                    <p className="mt-0.5 text-xs text-white/70">
                      Standar legalitas dan etika usaha PPBMR terjamin.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-signal/20 text-signal">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">Teknisi Berpengalaman</h2>
                    <p className="mt-0.5 text-xs text-white/70">
                      Mekanik handal, diagnosa teliti, dan pengerjaan rapi.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xs">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-signal/20 text-signal">
                    <Navigation className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-white">Rute & Kontak Cepat</h2>
                    <p className="mt-0.5 text-xs text-white/70">
                      1-klik buka rute Google Maps dan chat WhatsApp bengkel.
                    </p>
                  </div>
                </div>
              </div>

              {/* Quick Search Box di Hero */}
              <div className="mt-8 max-w-2xl">
                <div className="relative flex items-center">
                  <Search className="absolute left-4 h-5 w-5 text-muted-foreground" />
                  <Input
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Cari nama, wilayah, atau layanan (contoh: 'bengkel ac', 'spooring batu', 'sukun')…"
                    className="h-13 rounded-2xl bg-card pl-11 pr-20 text-foreground placeholder:text-muted-foreground shadow-lg text-base border-primary/20 focus-visible:ring-signal"
                  />
                  {q && (
                    <button
                      type="button"
                      onClick={() => setQ("")}
                      className="absolute right-11 p-1 text-muted-foreground hover:text-foreground"
                      aria-label="Bersihkan pencarian"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (sortByDistance) {
                        setSortByDistance(false);
                      } else {
                        requestUserLocation(true);
                      }
                    }}
                    disabled={isLocating}
                    className={`absolute right-2.5 flex h-8 w-8 items-center justify-center rounded-xl transition-all ${
                      sortByDistance
                        ? "bg-signal text-signal-foreground shadow-sm"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                    title={
                      sortByDistance
                        ? "Mode terdekat aktif (klik untuk matikan)"
                        : "Cari bengkel terdekat dari lokasi saya"
                    }
                    aria-label="Cari bengkel terdekat"
                  >
                    {isLocating ? (
                      <Loader2 className="h-4 w-4 animate-spin text-signal" />
                    ) : (
                      <LocateFixed className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Emblem Logo Paguyuban */}
            <div className="hidden h-60 w-60 shrink-0 items-center justify-center rounded-3xl bg-background/95 p-6 shadow-2xl backdrop-blur-sm md:flex lg:h-72 lg:w-72">
              <img
                src={logo.url}
                alt="Logo Resmi PPBMR"
                width={320}
                height={167}
                className="h-auto w-full object-contain"
              />
            </div>
          </div>
        </div>
        <div className="stripe-signal h-2.5 opacity-95" />
      </section>

      {/* =========================================================================
          2. FILTER SECTION & DIREKTORI BENGKEL
      ========================================================================== */}
      <section ref={directorySectionRef} className="mx-auto w-full max-w-6xl px-4 py-8">
        {/* Bar Filter Wilayah Ramping (Horizontal Drag-to-Scroll + Panah Navigasi) */}
        <div className="space-y-3.5">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5 shrink-0">
              <MapPin className="h-4 w-4 text-signal" />
              <span className="text-xs sm:text-sm font-bold text-foreground">Wilayah:</span>
            </div>

            <div className="relative flex min-w-0 flex-1 items-center">
              {/* Tombol Geser Kiri (Desktop) */}
              {canScrollAreaLeft && (
                <button
                  type="button"
                  onClick={() => scrollAreas("left")}
                  aria-label="Geser pilihan wilayah ke kiri"
                  className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md hover:bg-muted hover:text-primary transition-all"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              )}

              {/* Kontainer Wilayah yang Dapat Digeser (Drag & Scroll) */}
              <div
                ref={areaScrollRef}
                onMouseDown={handleAreaMouseDown}
                onMouseMove={handleAreaMouseMove}
                onMouseUp={handleAreaMouseUpOrLeave}
                onMouseLeave={handleAreaMouseUpOrLeave}
                className="flex items-center gap-1.5 overflow-x-auto px-1 pb-1 sm:pb-0 scrollbar-none cursor-grab active:cursor-grabbing select-none"
              >
                {/* 1. Tombol 'Semua' */}
                <Button
                  size="sm"
                  variant={!sortByDistance && area === "Semua" ? "default" : "outline"}
                  onClick={() => handleAreaClick("Semua")}
                  className="h-8.5 rounded-xl font-medium shrink-0 text-xs px-3"
                >
                  Semua Wilayah
                  <span
                    className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      !sortByDistance && area === "Semua"
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {areaCounts["Semua"] ?? workshops.length}
                  </span>
                </Button>

                {/* 2. Tombol 'Terdekat dari Saya' */}
                <Button
                  size="sm"
                  variant={sortByDistance ? "default" : "outline"}
                  onClick={() => {
                    if (hasAreaDraggedRef.current) return;
                    if (sortByDistance) {
                      setSortByDistance(false);
                    } else {
                      requestUserLocation(true);
                    }
                  }}
                  disabled={isLocating}
                  className={`h-8.5 rounded-xl font-medium shrink-0 text-xs px-3 transition-all ${
                    sortByDistance
                      ? "bg-signal text-signal-foreground border-signal shadow-xs hover:bg-signal/90"
                      : "border-signal/40 bg-signal/10 text-signal hover:bg-signal/20"
                  }`}
                >
                  {isLocating ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Terdekat dari Saya
                </Button>

                {/* 3. Tombol Kota-Kota Anggota PPBMR */}
                {AREAS.filter((a) => a !== "Semua").map((a) => {
                  const count = areaCounts[a] ?? 0;
                  const isActive = !sortByDistance && area === a;
                  return (
                    <Button
                      key={a}
                      size="sm"
                      variant={isActive ? "default" : "outline"}
                      onClick={() => handleAreaClick(a)}
                      className="h-8.5 rounded-xl font-medium shrink-0 text-xs px-3"
                    >
                      {a}
                      <span
                        className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          isActive
                            ? "bg-primary-foreground/20 text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {count}
                      </span>
                    </Button>
                  );
                })}
              </div>

              {/* Tombol Geser Kanan (Desktop) */}
              {canScrollAreaRight && (
                <button
                  type="button"
                  onClick={() => scrollAreas("right")}
                  aria-label="Geser pilihan wilayah ke kanan"
                  className="hidden sm:flex absolute -right-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md hover:bg-muted hover:text-primary transition-all"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Bar Filter Layanan Populer & Toggle Promo */}
          <div className="flex flex-col gap-3 pt-1 border-t sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <span className="shrink-0 text-xs font-semibold text-muted-foreground">Layanan:</span>

              <div className="relative flex min-w-0 flex-1 items-center">
                {/* Tombol Geser Kiri (Desktop) */}
                {canScrollLeft && (
                  <button
                    type="button"
                    onClick={() => scrollServices("left")}
                    aria-label="Geser pilihan layanan ke kiri"
                    className="hidden sm:flex absolute -left-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md hover:bg-muted hover:text-primary transition-all"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                )}

                {/* Kontainer Layanan yang Dapat Digeser (Drag & Scroll) */}
                <div
                  ref={servicesScrollRef}
                  onMouseDown={handleMouseDown}
                  onMouseMove={handleMouseMove}
                  onMouseUp={handleMouseUpOrLeave}
                  onMouseLeave={handleMouseUpOrLeave}
                  className="flex items-center gap-1.5 overflow-x-auto px-1 pb-1 text-xs sm:pb-0 scrollbar-none cursor-grab active:cursor-grabbing select-none"
                >
                  {POPULAR_SERVICES.map((s) => {
                    const isSelected = selectedService === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => handleServiceClick(s)}
                        className={`shrink-0 rounded-lg px-2.5 py-1 font-medium transition-colors ${
                          isSelected
                            ? "bg-primary text-primary-foreground shadow-2xs"
                            : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>

                {/* Tombol Geser Kanan (Desktop) */}
                {canScrollRight && (
                  <button
                    type="button"
                    onClick={() => scrollServices("right")}
                    aria-label="Geser pilihan layanan ke kanan"
                    className="hidden sm:flex absolute -right-2 z-10 h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-md hover:bg-muted hover:text-primary transition-all"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Toggle Promo Spesial */}
            <button
              type="button"
              onClick={() => setPromoOnly(!promoOnly)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all shrink-0 ${
                promoOnly
                  ? "border-signal bg-signal text-signal-foreground shadow-sm"
                  : "border-signal/40 bg-signal/10 text-signal hover:bg-signal/20"
              }`}
            >
              <Tag className="h-3.5 w-3.5" />
              <span>Ada Promo Spesial</span>
              <span
                className={`ml-1 rounded-full px-1.5 py-0.2 text-[10px] ${
                  promoOnly ? "bg-white/20 text-white" : "bg-signal/20 text-signal"
                }`}
              >
                {promoCount}
              </span>
            </button>
          </div>

          {/* Status Hasil & Tombol Reset Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm text-muted-foreground">
            <div>
              <p>
                Menampilkan <span className="font-bold text-foreground">{filtered.length}</span>{" "}
                bengkel
                {area !== "Semua" && (
                  <>
                    {" "}
                    di <span className="font-semibold text-foreground">{area}</span>
                  </>
                )}
                {selectedService !== "Semua Layanan" && (
                  <>
                    {" "}
                    dengan layanan{" "}
                    <span className="font-semibold text-foreground">{selectedService}</span>
                  </>
                )}
                {promoOnly && (
                  <>
                    {" "}
                    dengan <span className="font-semibold text-signal">Promo Spesial</span>
                  </>
                )}
                {sortByDistance && (
                  <>
                    {" "}
                    diurutkan dari{" "}
                    <span className="font-semibold text-signal">jarak terdekat lokasi Anda</span>
                  </>
                )}
                {parsedSearch.effectiveTokens.length > 0 && (
                  <>
                    {" "}
                    untuk kata kunci{" "}
                    <span className="font-semibold text-foreground">
                      &quot;{parsedSearch.effectiveTokens.join(" ")}&quot;
                    </span>
                  </>
                )}
              </p>

              {parsedSearch.hasProximityIntent && (
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-signal">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  {sortByDistance
                    ? "Mode pencarian terdekat aktif berdasarkan koordinat lokasi Anda."
                    : isLocating
                      ? "Sedang mendeteksi lokasi terkini Anda..."
                      : "Mendeteksi pencarian terdekat — izinkan akses lokasi pada peramban untuk mengurutkan jarak."}
                </p>
              )}

              {parsedSearch.isGenericOnly && !parsedSearch.hasProximityIntent && (
                <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-signal">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  Menampilkan semua bengkel — ketik layanan, nama, atau wilayah lanjutan untuk
                  mempersempit hasil.
                </p>
              )}
            </div>

            {hasActiveFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                className="h-7 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="mr-1 h-3.5 w-3.5" /> Reset Semua Filter
              </Button>
            )}
          </div>
        </div>

        {/* =========================================================================
            3. DAFTAR KARTU BENGKEL & STICKY PETA (DESKTOP & MOBILE)
        ========================================================================== */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_420px]">
          {/* Kolom Daftar Bengkel (Desktop selalu tampil, di mobile conditional) */}
          <div className={`${mobileView === "map" ? "hidden lg:block" : "block"}`}>
            {isWorkshopsLoading && (
              <div className="rounded-2xl border bg-card p-12 text-center text-muted-foreground shadow-2xs">
                <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                Memuat daftar bengkel resmi PPBMR…
              </div>
            )}

            {!isWorkshopsLoading && filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
                <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground/60" />
                <h3 className="mt-3 font-display text-lg font-bold">
                  Tidak ada bengkel yang cocok
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Coba sesuaikan kata kunci pencarian atau reset filter wilayah dan layanan.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleResetFilters}
                  className="mt-4 rounded-xl"
                >
                  Reset Filter
                </Button>
              </div>
            )}

            <ul className="space-y-4">
              {paginatedWorkshops.map((w) => {
                const isCardSelected = selected?.id === w.id;
                const waUrl = buildWhatsAppUrl(w.whatsapp || w.phone, w.name);
                const hasPromo = Boolean(w.promo_title && w.promo_title.trim());

                return (
                  <li
                    key={w.id}
                    onMouseEnter={() => setSelectedId(w.id)}
                    className={`group relative rounded-2xl border bg-card p-4 sm:p-5 transition-all hover:shadow-card ${
                      isCardSelected ? "border-primary ring-2 ring-primary/20 shadow-card" : ""
                    }`}
                  >
                    {/* Badge Promo Spesial di Kartu */}
                    {hasPromo && (
                      <div className="mb-3 flex items-center justify-between rounded-xl bg-signal/10 px-3 py-1.5 text-xs font-semibold text-signal border border-signal/20">
                        <span className="flex items-center gap-1.5">
                          <Tag className="h-3.5 w-3.5 shrink-0" />
                          <span>Promo Hari Ini: {w.promo_title}</span>
                        </span>
                        {w.promo_text && (
                          <span className="hidden text-[11px] opacity-80 sm:inline truncate max-w-[200px]">
                            {w.promo_text}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                      <div className="flex shrink-0 items-start gap-3">
                        <WorkshopLogo
                          name={w.name}
                          url={w.logo_url}
                          className="h-16 w-16 text-lg sm:h-18 sm:w-18"
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to="/bengkel/$slug"
                            params={{ slug: w.slug }}
                            className="font-display text-lg font-black text-primary transition-colors hover:text-signal sm:text-xl"
                          >
                            {w.name}
                          </Link>
                          <Badge
                            variant="secondary"
                            className="border-primary/20 bg-primary/5 text-primary text-[10px] font-bold"
                          >
                            <ShieldCheck className="mr-1 h-3 w-3 text-primary" /> Terverifikasi
                            PPBMR
                          </Badge>
                          {typeof w.distance === "number" && (
                            <Badge
                              variant="secondary"
                              className="border-emerald-500/30 bg-emerald-50 text-emerald-700 text-[10px] font-bold"
                            >
                              <LocateFixed className="mr-1 h-3 w-3 text-emerald-600" />
                              {formatDistance(w.distance)} dari Anda
                            </Badge>
                          )}
                        </div>

                        <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
                          <span>
                            {w.address},{" "}
                            <span className="font-semibold text-foreground/80">{w.area}</span>
                          </span>
                        </p>

                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          {w.phone && (
                            <span className="flex items-center gap-1 font-medium text-foreground/85">
                              <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                              {w.phone}
                            </span>
                          )}
                          {w.hours && (
                            <span className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                              {w.hours}
                            </span>
                          )}
                        </div>

                        {/* Layanan Chips (Maksimal 4, sisanya +N lainnya) */}
                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {w.services.slice(0, 4).map((s) => (
                            <span
                              key={s}
                              className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                            >
                              {s}
                            </span>
                          ))}
                          {w.services.length > 4 && (
                            <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                              +{w.services.length - 4} lainnya
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bar Tombol Aksi Cepat */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {waUrl && (
                          <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="h-8 rounded-xl border-emerald-500/40 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800 text-xs font-semibold"
                          >
                            <a href={waUrl} target="_blank" rel="noreferrer">
                              <MessageSquare className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                              Chat WhatsApp
                            </a>
                          </Button>
                        )}

                        <DirectionsMenu
                          lat={w.lat}
                          lng={w.lng}
                          name={w.name}
                          address={w.address}
                          mapsUrl={w.maps_url ?? undefined}
                          label="Rute Google Maps"
                          size="sm"
                          stopPropagation
                        />
                      </div>

                      <Button asChild size="sm" className="h-8 rounded-xl text-xs font-semibold">
                        <Link to="/bengkel/$slug" params={{ slug: w.slug }}>
                          Lihat Profil
                          <ChevronRight className="ml-1 h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Bilah Navigasi Pagination (10 data per halaman) */}
            {filtered.length > PAGE_SIZE && (
              <div className="mt-6 flex flex-col sm:flex-row items-center justify-between gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs">
                <p className="text-xs font-medium text-muted-foreground">
                  Menampilkan{" "}
                  <span className="font-bold text-foreground">
                    {(currentPage - 1) * PAGE_SIZE + 1}
                  </span>
                  –
                  <span className="font-bold text-foreground">
                    {Math.min(currentPage * PAGE_SIZE, filtered.length)}
                  </span>{" "}
                  dari <span className="font-bold text-foreground">{filtered.length}</span> bengkel
                </p>

                <nav
                  role="navigation"
                  aria-label="Navigasi Halaman Direktori"
                  className="flex items-center gap-1.5"
                >
                  {/* Tombol Sebelumnya */}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                    className="h-8 rounded-xl px-2.5 text-xs font-bold gap-1"
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sebelumnya</span>
                  </Button>

                  {/* Tombol Angka Halaman */}
                  <div className="flex items-center gap-1">
                    {pageNumbers.map((p, idx) => {
                      if (p === "ellipsis") {
                        return (
                          <span
                            key={`ellipsis-${idx}`}
                            className="px-1 text-xs text-muted-foreground select-none"
                          >
                            …
                          </span>
                        );
                      }
                      const isCurrent = p === currentPage;
                      return (
                        <Button
                          key={p}
                          variant={isCurrent ? "default" : "outline"}
                          size="sm"
                          onClick={() => handlePageChange(p)}
                          className={`h-8 w-8 p-0 rounded-xl text-xs font-bold transition-all ${
                            isCurrent
                              ? "bg-primary text-primary-foreground shadow-xs pointer-events-none"
                              : "hover:bg-muted"
                          }`}
                          aria-label={`Ke halaman ${p}`}
                          aria-current={isCurrent ? "page" : undefined}
                        >
                          {p}
                        </Button>
                      );
                    })}
                  </div>

                  {/* Tombol Selanjutnya */}
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === totalPages}
                    onClick={() => handlePageChange(currentPage + 1)}
                    className="h-8 rounded-xl px-2.5 text-xs font-bold gap-1"
                    aria-label="Halaman selanjutnya"
                  >
                    <span className="hidden sm:inline">Selanjutnya</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </nav>
              </div>
            )}
          </div>

          {/* Kolom Peta (Desktop Sticky & Mobile Map Mode) */}
          <div className={`${mobileView === "list" ? "hidden lg:block" : "block"}`}>
            {selected && (
              <aside className="lg:sticky lg:top-24 lg:h-fit">
                <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
                  <div className="relative">
                    <iframe
                      key={selected.id}
                      title={`Peta Lokasi ${selected.name}`}
                      src={embedUrl(selected.lat, selected.lng, 15, selected.name)}
                      className="h-80 w-full border-0 sm:h-96 lg:h-[400px]"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>

                  <div className="border-t bg-primary-deep p-4 text-primary-foreground">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-signal-light">
                          <MapPin className="h-3 w-3" /> Titik Terpilih di Peta
                          {typeof selected.distance === "number" && (
                            <span className="ml-1 rounded bg-white/20 px-1.5 py-0.2 text-[10px] text-white font-bold">
                              {formatDistance(selected.distance)} dari Anda
                            </span>
                          )}
                        </div>
                        <h4 className="mt-1 truncate font-display text-base font-extrabold sm:text-lg">
                          {selected.name}
                        </h4>
                        <p className="mt-0.5 truncate text-xs opacity-80">{selected.address}</p>
                      </div>

                      <DirectionsMenu
                        lat={selected.lat}
                        lng={selected.lng}
                        name={selected.name}
                        address={selected.address}
                        mapsUrl={selected.maps_url ?? undefined}
                        size="sm"
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                      <span className="opacity-75">
                        {selected.phone ? `Telp: ${selected.phone}` : "Anggota Resmi PPBMR"}
                      </span>
                      <Link
                        to="/bengkel/$slug"
                        params={{ slug: selected.slug }}
                        className="font-bold text-signal hover:underline inline-flex items-center gap-1"
                      >
                        Buka Halaman Profil <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </div>
                </div>
              </aside>
            )}
          </div>
        </div>

        {/* Mobile Floating Bar untuk Beralih List & Map */}
        <div className="fixed bottom-6 inset-x-0 mx-auto w-fit z-30 lg:hidden">
          <div className="flex items-center gap-1 rounded-full border border-primary/20 bg-background/95 p-1.5 shadow-xl backdrop-blur-md">
            <Button
              size="sm"
              variant={mobileView === "list" ? "default" : "ghost"}
              onClick={() => setMobileView("list")}
              className="h-9 rounded-full px-4 text-xs font-bold"
            >
              <List className="mr-1.5 h-4 w-4" /> Daftar ({filtered.length})
            </Button>
            <Button
              size="sm"
              variant={mobileView === "map" ? "default" : "ghost"}
              onClick={() => setMobileView("map")}
              className="h-9 rounded-full px-4 text-xs font-bold"
            >
              <Map className="mr-1.5 h-4 w-4" /> Lihat Peta
            </Button>
          </div>
        </div>
      </section>

      {/* =========================================================================
          4. SECTION ARTIKEL & EDUKASI OTOMOTIF TERKINI
      ========================================================================== */}
      {latestArticles.length > 0 && (
        <section className="border-t bg-muted/40 py-12 md:py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
                  <FileText className="h-3.5 w-3.5" /> Edukasi & Informasi
                </div>
                <h2 className="mt-2 font-display text-2xl font-black text-primary md:text-3xl">
                  Kabar & Tips Otomotif Terbaru
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Wawasan teknis, edukasi perawatan kendaraan, dan informasi dari teknisi PPBMR.
                </p>
              </div>

              <Button asChild variant="outline" size="sm" className="w-fit rounded-xl">
                <Link to="/artikel">
                  Lihat Semua Artikel <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {latestArticles.map((article) => {
                const excerpt = stripMarkdownExcerpt(article.content, 110);
                const categoryName = article.article_categories?.name;
                const authorName = article.workshops?.name;

                return (
                  <article
                    key={article.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-2xs transition-all hover:shadow-card"
                  >
                    {/* Cover Image */}
                    <div className="relative aspect-video w-full overflow-hidden bg-muted">
                      {article.cover_url ? (
                        <img
                          src={article.cover_url}
                          alt={article.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-primary/5 text-primary/40">
                          <Wrench className="h-10 w-10" />
                        </div>
                      )}
                      {categoryName && (
                        <span className="absolute left-3 top-3 rounded-md bg-background/90 px-2 py-0.5 text-[11px] font-bold text-foreground backdrop-blur-xs shadow-xs">
                          {categoryName}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <div className="text-xs text-muted-foreground">
                        {formatDate(article.published_at)}
                      </div>

                      <h3 className="mt-2 font-display text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
                        <Link to="/artikel/$id" params={{ id: article.id }}>
                          {article.title}
                        </Link>
                      </h3>

                      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                        {excerpt}
                      </p>

                      <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                        <span className="truncate font-medium text-foreground/80">
                          {authorName ? `Oleh ${authorName}` : "PPBMR Malang Raya"}
                        </span>
                        <Link
                          to="/artikel/$id"
                          params={{ id: article.id }}
                          className="font-bold text-primary group-hover:text-signal inline-flex items-center gap-1"
                        >
                          Baca <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          5. SECTION KEUNGGULAN ASOSIASI PPBMR & STATISTIK DIREKTORI
      ========================================================================== */}
      <section className="border-t py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center">
            <span className="inline-block rounded-full bg-signal/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-signal">
              Mengapa Memilih Bengkel PPBMR?
            </span>
            <h2 className="mt-3 font-display text-2xl font-black text-primary md:text-3xl">
              Standar Pelayanan Terbaik untuk Kendaraan Anda
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
              PPBMR mewadahi para pemilik bengkel mobil profesional di Malang Raya dengan tujuan
              meningkatkan etika bisnis, transparansi tarif, dan kepuasan pelanggan.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border bg-card p-6 shadow-2xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold">Standarisasi & Sertifikasi</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Setiap bengkel anggota menjalani evaluasi kelayakan peralatan kerja dan kualifikasi
                mekanik guna memastikan hasil servis yang aman.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-6 shadow-2xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-signal/10 text-signal">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold">
                Transparansi Biaya & Suku Cadang
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Mengutamakan estimasi biaya yang jelas di awal pengerjaan, penggunaan suku cadang
                asli / berkualitas, serta garansi hasil perbaikan.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-6 shadow-2xs">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <Users className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold">
                Jejaring Solutif se-Malang Raya
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Saling berkoordinasi dalam pengadaan suku cadang langka, diagnosa masalah rumit,
                hingga layanan bantuan darurat di jalan.
              </p>
            </div>
          </div>

          {/* Statistik Direktori */}
          <div className="mt-8 rounded-2xl border bg-primary p-6 text-primary-foreground sm:p-8">
            <div className="grid grid-cols-2 gap-6 text-center md:grid-cols-4">
              <div>
                <div className="font-display text-3xl font-black sm:text-4xl text-signal-light">
                  {workshops.length}+
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Bengkel Anggota Resmi</div>
              </div>
              <div>
                <div className="font-display text-3xl font-black sm:text-4xl text-signal-light">
                  3
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Wilayah Malang Raya</div>
              </div>
              <div>
                <div className="font-display text-3xl font-black sm:text-4xl text-signal-light">
                  {promoCount}
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Promo Aktif Spesial</div>
              </div>
              <div>
                <div className="font-display text-3xl font-black sm:text-4xl text-signal-light">
                  100%
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Terverifikasi Paguyuban</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =========================================================================
          6. BANNER CTA PENDAFTARAN PEMILIK BENGKEL (JOIN PPBMR)
      ========================================================================== */}
      <section className="border-t bg-hero text-primary-foreground py-14">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-sm md:flex-row md:text-left">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-signal px-3 py-1 text-xs font-bold uppercase tracking-wider text-signal-foreground">
                Keanggotaan PPBMR
              </span>
              <h2 className="mt-3 font-display text-2xl font-black sm:text-3xl">
                Punya Bengkel Mobil di Malang Raya?
              </h2>
              <p className="mt-2 text-sm leading-relaxed opacity-90 sm:text-base">
                Mari bergabung bersama Paguyuban Pengusaha Bengkel Mobil Malang Raya. Dapatkan akses
                direktori digital, pelatihan berkala untuk teknisi, serta perluasan jejaring bisnis.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <Button
                asChild
                size="lg"
                className="rounded-2xl bg-signal font-bold text-signal-foreground hover:bg-signal/90 shadow-md"
              >
                <a
                  href="https://wa.me/6281234567890?text=Halo%20Pengurus%20PPBMR,%20saya%20pemilik%20bengkel%20di%20Malang%20dan%20tertarik%20bergabung%20dengan%20paguyuban."
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageSquare className="mr-2 h-4 w-4" /> Hubungi Sekretariat
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="rounded-2xl border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <Link to="/auth">
                  Login Pemilik Bengkel
                  <ExternalLink className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
