import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useRef, useCallback, useEffect } from "react";
import { toast } from "sonner";
import {
  MapPin,
  Search,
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
  ExternalLink,
  Users,
  Navigation,
  LocateFixed,
  Loader2,
  AlertCircle,
  RefreshCw,
  SlidersHorizontal,
  BadgeCheck,
  CheckCircle2,
  ArrowUpDown,
  Clock,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { WorkshopCard } from "@/components/directory/WorkshopCard";
import { WorkshopMapPanel } from "@/components/directory/WorkshopMapPanel";
import { POPULAR_BENEFITS } from "@/components/dashboard/constants";
import { buildSecretariatWaUrl, countActiveAreas, WORKSHOP_AREAS } from "@/lib/admin-helpers";
import {
  formatDate,
  stripMarkdownExcerpt,
  parseSearchQuery,
  matchesWorkshopSearch,
  calculateDistanceKm,
  getWorkshopCompletenessScore,
  parseWorkshopOpenStatus,
} from "@/lib/index-helpers";

const LOGO_PPBMR_URL = "/logo-ppbmr.webp";

const DIRECTORY_WORKSHOP_COLUMNS =
  "id,slug,name,address,area,lat,lng,phone,whatsapp,hours,services,benefits,description,logo_url,maps_url,promo_title,promo_text,is_active,sort_order";

async function fetchDirectoryWorkshops() {
  const { data, error } = await supabase
    .from("workshops")
    .select(DIRECTORY_WORKSHOP_COLUMNS)
    .order("sort_order", { ascending: true, nullsFirst: false })
    .order("name");
  if (error) throw error;
  return (data ?? []).filter((w) => w.is_active !== false);
}

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    try {
      await context.queryClient.ensureQueryData({
        queryKey: ["workshops"],
        queryFn: fetchDirectoryWorkshops,
      });
    } catch {
      /* client fallback via useQuery */
    }
    return null;
  },
  head: () => ({
    meta: [
      { title: "Daftar Bengkel Malang & Sekitarnya | PPBMR" },
      {
        name: "description",
        content:
          "Cari bengkel mobil terverifikasi anggota PPBMR di Kota Malang, Kabupaten Malang, dan Kota Batu. Lengkap dengan peta, promo hari ini, rute Google Maps, dan kontak langsung.",
      },
      { property: "og:title", content: "Daftar Bengkel Malang & Sekitarnya | PPBMR" },
      {
        property: "og:description",
        content:
          "Direktori resmi bengkel anggota PPBMR dengan teknisi berpengalaman, rute peta, dan kontak langsung.",
      },
    ],
  }),
  component: Index,
});

const AREAS = ["Semua", ...WORKSHOP_AREAS] as const;

const POPULAR_SERVICES = [
  "Semua Layanan",
  "Ganti Oli",
  "Tune Up",
  "Servis AC",
  "Kaki-kaki",
  "Spooring & Balancing",
  "Overhaul Mesin",
  "Ganti Aki & Dinamo",
  "Cat & Body Repair",
  "Emergency 24 Jam",
  "Transmisi Matic",
  "Kelistrikan & Audio",
  "Rem & Kopling",
  "Cuci & Salon Mobil",
] as const;

const BENEFIT_FILTERS = ["Semua Keunggulan", ...POPULAR_BENEFITS] as const;

const QUICK_SERVICE_CHIPS = [
  { label: "Servis AC", value: "Servis AC" },
  { label: "Ganti Oli", value: "Ganti Oli" },
  { label: "Tune Up", value: "Tune Up" },
  { label: "Kaki-kaki", value: "Kaki-kaki" },
  { label: "Spooring", value: "Spooring & Balancing" },
] as const;

const SORT_LABELS: Record<Exclude<DirectorySortMode, "default">, string> = {
  distance: "Jarak Terdekat",
  promo: "Promo Aktif Dulu",
  completeness: "Profil Terlengkap",
};

type DirectorySortMode = "default" | "distance" | "promo" | "completeness";
type LocationStatus = "idle" | "locating" | "active" | "denied" | "unsupported";

const QUICK_FALLBACK_AREAS = ["Kota Malang", "Kabupaten Malang", "Kota Batu"] as const;

function Index() {
  // 1. Query Data Bengkel (hanya yang aktif di direktori publik)
  const {
    data: workshops = [],
    isLoading: isWorkshopsLoading,
    isError: isWorkshopsError,
    refetch: refetchWorkshops,
  } = useQuery({
    queryKey: ["workshops"],
    queryFn: fetchDirectoryWorkshops,
  });

  // 1b. Query Pengaturan Kontak Sekretariat Dinamis
  const { data: secretariatWaSetting } = useQuery({
    queryKey: ["site-settings", "secretariat_whatsapp"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "secretariat_whatsapp")
        .maybeSingle();
      if (error) return null;
      return data?.value ?? null;
    },
  });

  const secretariatWaUrl = useMemo(
    () => buildSecretariatWaUrl(secretariatWaSetting),
    [secretariatWaSetting],
  );
  const activeAreaCount = useMemo(() => countActiveAreas(workshops) || 3, [workshops]);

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

  // 2b. Query Jumlah Artikel Publik Terbit per Bengkel
  const { data: workshopArticleRows = [] } = useQuery({
    queryKey: ["workshop-article-counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("workshop_id")
        .eq("status", "published")
        .eq("visibility", "public");
      if (error) return [];
      return data ?? [];
    },
  });

  const articleCountByWorkshop = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const row of workshopArticleRows) {
      if (row.workshop_id) {
        counts[row.workshop_id] = (counts[row.workshop_id] ?? 0) + 1;
      }
    }
    return counts;
  }, [workshopArticleRows]);

  // State Filter & Pencarian
  const [q, setQ] = useState("");
  const [area, setArea] = useState<string>("Semua");
  const [selectedService, setSelectedService] = useState<string>("Semua Layanan");
  const [selectedBenefit, setSelectedBenefit] = useState<string>("Semua Keunggulan");
  const [promoOnly, setPromoOnly] = useState(false);
  const [openNowOnly, setOpenNowOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isMapModalOpen, setIsMapModalOpen] = useState(false);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Geolocation & Proximity Sorting State
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const [sortMode, setSortMode] = useState<DirectorySortMode>("default");
  const sortByDistance = sortMode === "distance";
  const isLocating = locationStatus === "locating";

  const directorySectionRef = useRef<HTMLDivElement>(null);
  const prevProximityIntentRef = useRef(false);

  const prefersReducedMotion = useCallback(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  const scrollToDirectory = useCallback(() => {
    directorySectionRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  }, [prefersReducedMotion]);

  const openMapModal = useCallback((workshopId?: string) => {
    if (workshopId) {
      setSelectedId(workshopId);
    }
    setIsMapModalOpen(true);
  }, []);

  const requestUserLocation = useCallback((autoSort = true) => {
    if (!navigator.geolocation) {
      setLocationStatus("unsupported");
      toast.error("Peramban Anda tidak mendukung deteksi lokasi.");
      return;
    }

    setLocationStatus("locating");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocationStatus("active");
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        if (autoSort) {
          setSortMode("distance");
          toast.success("Lokasi terdeteksi. Bengkel diurutkan dari yang terdekat.");
        }
      },
      (err) => {
        console.warn("Geolocation error:", err);
        setLocationStatus("denied");
        toast.error(
          "Izin lokasi tidak diberikan. Anda tetap dapat memilih wilayah bengkel secara manual.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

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

  // Hanya tampilkan wilayah yang memiliki bengkel aktif (kecuali jika sedang terpilih)
  const visibleAreas = useMemo(() => {
    return AREAS.filter((a) => a === "Semua" || (areaCounts[a] ?? 0) > 0 || area === a);
  }, [areaCounts, area]);

  // Jumlah Bengkel dengan Promo Aktif
  const promoCount = useMemo(() => {
    return workshops.filter((w) => Boolean(w.promo_title && w.promo_title.trim())).length;
  }, [workshops]);

  // Jumlah Bengkel yang Terkonfirmasi Sedang Buka Saat Ini
  const openNowCount = useMemo(() => {
    return workshops.filter((w) => parseWorkshopOpenStatus(w.hours)?.isOpen === true).length;
  }, [workshops]);

  // Parsing Kata Kunci Pencarian (Smart Keyword & Category Stopwords)
  const parsedSearch = useMemo(() => parseSearchQuery(q), [q]);

  // Deteksi otomatis kata kunci pencarian terdekat saat baru muncul (misal: "bengkel terdekat", "ac terdekat")
  useEffect(() => {
    const hadProximityIntent = prevProximityIntentRef.current;
    prevProximityIntentRef.current = parsedSearch.hasProximityIntent;

    if (parsedSearch.hasProximityIntent && !hadProximityIntent) {
      if (!userCoords && locationStatus === "idle") {
        requestUserLocation(true);
      } else if (userCoords) {
        setSortMode("distance");
      }
    }
  }, [parsedSearch.hasProximityIntent, userCoords, locationStatus, requestUserLocation]);

  // Hasil Filter & Pengurutan Jarak Komprehensif
  const filtered = useMemo(() => {
    const matches = workshops.filter((w) => {
      if (area !== "Semua" && w.area !== area) return false;
      if (promoOnly && (!w.promo_title || !w.promo_title.trim())) return false;
      if (openNowOnly && parseWorkshopOpenStatus(w.hours)?.isOpen !== true) return false;
      if (selectedService !== "Semua Layanan") {
        const workshopServices = Array.isArray(w.services) ? w.services : [];
        const hasService = workshopServices.some((s) =>
          s.toLowerCase().includes(selectedService.toLowerCase()),
        );
        if (!hasService) return false;
      }
      if (selectedBenefit !== "Semua Keunggulan") {
        const workshopBenefits = Array.isArray(w.benefits) ? w.benefits : [];
        const hasBenefit = workshopBenefits.some((b) =>
          b.toLowerCase().includes(selectedBenefit.toLowerCase()),
        );
        if (!hasBenefit) return false;
      }
      if (!matchesWorkshopSearch(w, parsedSearch)) return false;
      return true;
    });

    const enriched = matches.map((w) => {
      let distance: number | null = null;
      if (userCoords && typeof w.lat === "number" && typeof w.lng === "number") {
        distance = calculateDistanceKm(userCoords.lat, userCoords.lng, w.lat, w.lng);
      }
      return {
        ...w,
        distance,
        published_article_count: articleCountByWorkshop[w.id] ?? 0,
      };
    });

    if (sortMode === "distance" && userCoords) {
      enriched.sort((a, b) => {
        if (a.distance === null) return 1;
        if (b.distance === null) return -1;
        return a.distance - b.distance;
      });
    } else if (sortMode === "promo") {
      enriched.sort((a, b) => {
        const aPromo = a.promo_title?.trim() ? 1 : 0;
        const bPromo = b.promo_title?.trim() ? 1 : 0;
        if (bPromo !== aPromo) return bPromo - aPromo;
        return getWorkshopCompletenessScore(b) - getWorkshopCompletenessScore(a);
      });
    } else if (sortMode === "completeness") {
      enriched.sort((a, b) => {
        const scoreDiff =
          getWorkshopCompletenessScore(b) +
          (b.published_article_count > 0 ? 1 : 0) -
          (getWorkshopCompletenessScore(a) + (a.published_article_count > 0 ? 1 : 0));
        if (scoreDiff !== 0) return scoreDiff;
        return a.name.localeCompare(b.name);
      });
    }

    return enriched;
  }, [
    workshops,
    area,
    promoOnly,
    openNowOnly,
    selectedService,
    selectedBenefit,
    parsedSearch,
    sortMode,
    userCoords,
    articleCountByWorkshop,
  ]);

  // Pagination State (10 data per halaman)
  const PAGE_SIZE = 10;
  const [currentPage, setCurrentPage] = useState(1);

  // Reset ke halaman 1 saat filter atau urutan berubah
  useEffect(() => {
    setCurrentPage(1);
  }, [q, area, selectedService, selectedBenefit, promoOnly, openNowOnly, sortMode]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;

  const paginatedWorkshops = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  // Bengkel Terpilih untuk Peta (sinkron dengan hasil aktif)
  const selected =
    filtered.find((w) => w.id === selectedId) ?? paginatedWorkshops[0] ?? filtered[0] ?? null;

  const selectedIndex = useMemo(() => {
    if (!selected) return -1;
    return filtered.findIndex((w) => w.id === selected.id);
  }, [filtered, selected]);

  const handleSelectWorkshopByIndex = useCallback(
    (nextIndex: number) => {
      const target = filtered[nextIndex];
      if (!target) return;
      setSelectedId(target.id);
      const targetPage = Math.floor(nextIndex / PAGE_SIZE) + 1;
      if (targetPage !== currentPage) {
        setCurrentPage(targetPage);
      }
    },
    [filtered, currentPage],
  );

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
    scrollToDirectory();
  };

  const hasActiveFilters =
    q.trim() !== "" ||
    area !== "Semua" ||
    selectedService !== "Semua Layanan" ||
    selectedBenefit !== "Semua Keunggulan" ||
    promoOnly ||
    openNowOnly ||
    sortMode !== "default";

  const activeAdvancedFilterCount =
    (area !== "Semua" ? 1 : 0) +
    (selectedService !== "Semua Layanan" ? 1 : 0) +
    (selectedBenefit !== "Semua Keunggulan" ? 1 : 0) +
    (sortMode === "promo" || sortMode === "completeness" ? 1 : 0);

  const handleResetFilters = () => {
    setQ("");
    setArea("Semua");
    setSelectedService("Semua Layanan");
    setSelectedBenefit("Semua Keunggulan");
    setPromoOnly(false);
    setOpenNowOnly(false);
    setSortMode("default");
  };

  const activeFilterPills = useMemo(() => {
    const pills: { key: string; label: string; onClear: () => void }[] = [];
    if (q.trim()) {
      pills.push({
        key: "q",
        label: `Cari: "${q.trim()}"`,
        onClear: () => setQ(""),
      });
    }
    if (area !== "Semua") {
      pills.push({
        key: "area",
        label: `Wilayah: ${area}`,
        onClear: () => setArea("Semua"),
      });
    }
    if (selectedService !== "Semua Layanan") {
      pills.push({
        key: "service",
        label: `Layanan: ${selectedService}`,
        onClear: () => setSelectedService("Semua Layanan"),
      });
    }
    if (selectedBenefit !== "Semua Keunggulan") {
      pills.push({
        key: "benefit",
        label: `Keunggulan: ${selectedBenefit}`,
        onClear: () => setSelectedBenefit("Semua Keunggulan"),
      });
    }
    if (promoOnly) {
      pills.push({
        key: "promo",
        label: "Promo Spesial",
        onClear: () => setPromoOnly(false),
      });
    }
    if (openNowOnly) {
      pills.push({
        key: "openNow",
        label: "Buka Sekarang",
        onClear: () => setOpenNowOnly(false),
      });
    }
    if (sortMode !== "default") {
      pills.push({
        key: "sort",
        label: `Urut: ${SORT_LABELS[sortMode]}`,
        onClear: () => setSortMode("default"),
      });
    }
    return pills;
  }, [q, area, selectedService, selectedBenefit, promoOnly, openNowOnly, sortMode]);

  const handleToggleNearest = () => {
    if (sortByDistance) {
      setSortMode("default");
      return;
    }
    if (userCoords) {
      setSortMode("distance");
    } else {
      requestUserLocation(true);
    }
  };

  const handleSortChange = (next: DirectorySortMode) => {
    if (next === "distance") {
      if (userCoords) {
        setSortMode("distance");
      } else {
        requestUserLocation(true);
      }
      return;
    }
    setSortMode(next);
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* =========================================================================
          1. HERO SECTION RINGKAS & VALUE PROPOSITION PPBMR
      ========================================================================== */}
      <section className="relative overflow-hidden bg-hero text-primary-foreground">
        <div className="relative mx-auto max-w-7xl px-4 py-6 sm:py-7 md:py-9">
          <div className="grid grid-cols-[auto_1fr] items-center gap-x-3.5 gap-y-3 md:grid-cols-[1fr_auto] md:gap-x-8 md:gap-y-4">
            {/* Emblem Logo Paguyuban */}
            <div className="col-start-1 row-start-1 flex w-20 min-[360px]:w-24 sm:w-28 shrink-0 items-center justify-center rounded-2xl border border-white/20 bg-background/95 p-2 shadow-lg backdrop-blur-sm md:col-start-2 md:row-start-1 md:row-span-3 md:h-40 md:w-40 md:rounded-3xl md:p-4 md:shadow-xl lg:h-48 lg:w-48">
              <img
                src={LOGO_PPBMR_URL}
                alt="Logo Resmi PPBMR"
                width={320}
                height={167}
                className="h-auto w-full object-contain"
                loading="eager"
                fetchPriority="high"
              />
            </div>

            {/* Badge Identitas Organisasi */}
            <div className="col-start-2 row-start-1 min-w-0 self-center md:col-start-1 md:row-start-1">
              <div className="inline-flex max-w-full items-center gap-1.5 sm:gap-2 rounded-full bg-signal px-2.5 sm:px-3.5 py-1 text-[10px] min-[360px]:text-xs font-black uppercase tracking-normal min-[360px]:tracking-wider text-signal-foreground shadow-sm">
                <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>Paguyuban Resmi PPBMR</span>
              </div>
              <p className="mt-1.5 text-xs font-medium text-white/80 leading-snug md:hidden">
                Jaringan Bengkel Terverifikasi · Malang Raya
              </p>
            </div>

            {/* Headline, Deskripsi & CTA Tunggal */}
            <div className="col-span-2 row-start-2 md:col-span-1 md:col-start-1 md:row-start-2">
              <h1 className="font-display text-2xl min-[360px]:text-3xl font-black leading-tight tracking-tight sm:text-4xl lg:text-[2.75rem]">
                Direktori Resmi Bengkel Mobil Terpercaya se-Malang Raya.
              </h1>

              <div className="mt-2.5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <p className="max-w-2xl text-sm sm:text-base leading-relaxed opacity-90">
                  Jaringan {workshops.length} bengkel mobil anggota PPBMR di Kota Malang, Kabupaten
                  Malang, dan Kota Batu yang terstandarisasi dan terhubung dengan rute peta.
                </p>

                <Button
                  type="button"
                  variant="signal"
                  onClick={scrollToDirectory}
                  className="min-h-11 w-full sm:w-fit shrink-0 rounded-xl px-5 text-xs sm:text-sm font-bold shadow-md"
                >
                  <Search className="mr-2 h-4 w-4" aria-hidden="true" />
                  Cari Bengkel di Daftar
                </Button>
              </div>
            </div>

            {/* 3 Pilar Kepercayaan Ringkas */}
            <div className="col-span-2 row-start-3 md:col-span-1 md:col-start-1 md:row-start-3 grid gap-2 sm:grid-cols-3 sm:gap-3">
              <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur-xs">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-signal/20 text-signal">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs font-bold text-white">Terverifikasi Resmi</h2>
                  <p className="text-[11px] text-white/75 leading-snug">
                    Standar legalitas &amp; etika PPBMR.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur-xs">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-signal/20 text-signal">
                  <Wrench className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs font-bold text-white">Teknisi Berpengalaman</h2>
                  <p className="text-[11px] text-white/75 leading-snug">
                    Diagnosa teliti dan pengerjaan rapi.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur-xs">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-signal/20 text-signal">
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-xs font-bold text-white">Rute &amp; Kontak Cepat</h2>
                  <p className="text-[11px] text-white/75 leading-snug">
                    1-klik Google Maps &amp; WhatsApp.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="stripe-signal h-2 opacity-95" />
      </section>

      {/* =========================================================================
          2. FILTER SECTION & DIREKTORI BENGKEL
      ========================================================================== */}
      <section
        id="directory"
        ref={directorySectionRef}
        className="mx-auto w-full max-w-7xl px-3.5 sm:px-6 pt-6 sm:pt-7 pb-10"
      >
        {/* Header Panel Direktori */}
        <div className="mb-4 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="font-display text-xl sm:text-2xl lg:text-3xl font-black text-primary">
              Daftar Bengkel Resmi PPBMR
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
              Cari bengkel berdasarkan nama, wilayah, layanan, promo, atau jarak terdekat dari Anda.
            </p>
          </div>
        </div>

        {/* Panel Kontrol Filter Tunggal Terpadu */}
        <div className="rounded-2xl border bg-card p-3 shadow-2xs sm:p-4 space-y-3">
          {/* Baris 1: Search Bar Dominan + Tombol Filter Mobile */}
          <div className="flex items-center gap-2">
            <div className="relative min-w-0 flex-1">
              <label htmlFor="directory-workshop-search" className="sr-only">
                Cari nama bengkel, alamat, atau layanan
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="directory-workshop-search"
                name="directory-workshop-search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama bengkel, jalan, layanan, atau keunggulan (misal: 'servis ac', 'garansi')…"
                className="h-11 rounded-xl pl-10 pr-10 text-base md:text-sm"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Hapus kata kunci pencarian"
                  className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <Button
              type="button"
              variant={showMobileFilters || activeAdvancedFilterCount > 0 ? "secondary" : "outline"}
              aria-expanded={showMobileFilters}
              aria-controls="advanced-directory-filters"
              onClick={() => setShowMobileFilters((prev) => !prev)}
              className="sm:hidden min-h-11 shrink-0 rounded-xl px-3 text-xs font-bold"
            >
              <SlidersHorizontal className="mr-1.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Filter</span>
              {activeAdvancedFilterCount > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-black text-primary-foreground">
                  {activeAdvancedFilterCount}
                </span>
              )}
            </Button>
          </div>

          {/* Baris 2: Quick Filter Chips 1-Klik (Swipeable di Mobile, Wrap Rapi di sm+) */}
          <div
            role="group"
            aria-label="Filter cepat bengkel"
            className="-mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          >
            <Button
              type="button"
              variant={sortByDistance ? "default" : "outline"}
              aria-pressed={sortByDistance}
              disabled={isLocating}
              onClick={handleToggleNearest}
              className={`h-auto min-h-11 sm:min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${
                sortByDistance
                  ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90"
                  : "border-primary/30 text-primary hover:bg-primary/5"
              }`}
            >
              {isLocating ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <LocateFixed className="mr-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{sortByDistance ? "Terdekat Aktif" : "Terdekat"}</span>
            </Button>

            <Button
              type="button"
              variant={promoOnly ? "default" : "outline"}
              aria-pressed={promoOnly}
              onClick={() => setPromoOnly((prev) => !prev)}
              className={`h-auto min-h-11 sm:min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${
                promoOnly
                  ? "bg-orange-700 text-white border-orange-700 hover:bg-orange-800"
                  : "hover:bg-orange-50 hover:text-orange-900 hover:border-orange-300"
              }`}
            >
              <Tag className="mr-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Promo ({promoCount})</span>
            </Button>

            <Button
              type="button"
              variant={openNowOnly ? "default" : "outline"}
              aria-pressed={openNowOnly}
              onClick={() => setOpenNowOnly((prev) => !prev)}
              className={`h-auto min-h-11 sm:min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${
                openNowOnly
                  ? "bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800"
                  : "hover:bg-emerald-50 hover:text-emerald-900 hover:border-emerald-300"
              }`}
            >
              <Clock className="mr-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Buka Sekarang ({openNowCount})</span>
            </Button>

            <Button
              type="button"
              variant={selectedBenefit === "Garansi Servis" ? "default" : "outline"}
              aria-pressed={selectedBenefit === "Garansi Servis"}
              onClick={() =>
                setSelectedBenefit((prev) =>
                  prev === "Garansi Servis" ? "Semua Keunggulan" : "Garansi Servis",
                )
              }
              className={`h-auto min-h-11 sm:min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${
                selectedBenefit === "Garansi Servis"
                  ? "bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800"
                  : "hover:bg-emerald-50 hover:text-emerald-900 hover:border-emerald-300"
              }`}
            >
              <CheckCircle2 className="mr-1.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Garansi Servis</span>
            </Button>

            <span aria-hidden="true" className="hidden sm:block h-5 w-px bg-border mx-0.5" />

            {QUICK_SERVICE_CHIPS.map((chip) => {
              const isChipActive = selectedService === chip.value;
              return (
                <Button
                  key={chip.value}
                  type="button"
                  variant={isChipActive ? "default" : "outline"}
                  aria-pressed={isChipActive}
                  onClick={() =>
                    setSelectedService((prev) =>
                      prev === chip.value ? "Semua Layanan" : chip.value,
                    )
                  }
                  className={`h-auto min-h-11 sm:min-h-9 shrink-0 rounded-full px-3 text-xs font-semibold ${
                    isChipActive
                      ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90"
                      : "bg-background text-foreground hover:border-primary/40 hover:bg-primary/5"
                  }`}
                >
                  {chip.label}
                </Button>
              );
            })}
          </div>

          {/* Baris 3: Filter Dropdown Lengkap (Collapse di <sm, Selalu Tampil Sejajar di sm+) */}
          <div
            id="advanced-directory-filters"
            className={`${
              showMobileFilters ? "grid pt-2 border-t border-border/60" : "hidden"
            } grid-cols-1 gap-2 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:pt-2.5 sm:border-t sm:border-border/60`}
          >
            <div className="min-w-0">
              <label htmlFor="filter-area" className="sr-only">
                Filter Wilayah
              </label>
              <Select name="area" value={area} onValueChange={setArea}>
                <SelectTrigger
                  id="filter-area"
                  aria-label="Pilih Wilayah"
                  className="h-11 sm:h-10 w-full rounded-xl bg-background text-sm sm:text-xs font-medium"
                >
                  <div className="flex items-center gap-2 truncate">
                    <MapPin className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <SelectValue placeholder="Pilih Wilayah" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {visibleAreas.map((a) => {
                    const count = areaCounts[a] ?? 0;
                    return (
                      <SelectItem key={a} value={a}>
                        {a === "Semua" ? `Semua Wilayah (${count})` : `${a} (${count})`}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-service" className="sr-only">
                Filter Layanan
              </label>
              <Select name="service" value={selectedService} onValueChange={setSelectedService}>
                <SelectTrigger
                  id="filter-service"
                  aria-label="Pilih Layanan"
                  className="h-11 sm:h-10 w-full rounded-xl bg-background text-sm sm:text-xs font-medium"
                >
                  <div className="flex items-center gap-2 truncate">
                    <Wrench className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <SelectValue placeholder="Pilih Layanan" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {POPULAR_SERVICES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-benefit" className="sr-only">
                Filter Keunggulan & Fasilitas
              </label>
              <Select name="benefit" value={selectedBenefit} onValueChange={setSelectedBenefit}>
                <SelectTrigger
                  id="filter-benefit"
                  aria-label="Pilih Keunggulan Bengkel"
                  className="h-11 sm:h-10 w-full rounded-xl bg-background text-sm sm:text-xs font-medium"
                >
                  <div className="flex items-center gap-2 truncate">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 text-emerald-700"
                      aria-hidden="true"
                    />
                    <SelectValue placeholder="Pilih Keunggulan" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  {BENEFIT_FILTERS.map((b) => (
                    <SelectItem key={b} value={b}>
                      {b}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0">
              <label htmlFor="filter-sort" className="sr-only">
                Urutkan Daftar Bengkel
              </label>
              <Select
                name="sort"
                value={sortMode}
                onValueChange={(v) => handleSortChange(v as DirectorySortMode)}
              >
                <SelectTrigger
                  id="filter-sort"
                  aria-label="Urutkan Bengkel"
                  className="h-11 sm:h-10 w-full rounded-xl bg-background text-sm sm:text-xs font-medium"
                >
                  <div className="flex items-center gap-2 truncate">
                    <ArrowUpDown className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <SelectValue placeholder="Urutkan" />
                  </div>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">Urutan Rekomendasi</SelectItem>
                  <SelectItem value="promo">Promo Aktif Dulu</SelectItem>
                  <SelectItem value="completeness">Profil Terlengkap</SelectItem>
                  <SelectItem value="distance">Jarak Terdekat</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Strip Status Lokasi Inline (hanya tampil saat locating/active/denied/unsupported) */}
          {locationStatus === "locating" && (
            <div className="flex items-center gap-2 rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2 text-xs font-medium text-primary">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              <span>Sedang mendeteksi koordinat lokasi Anda untuk mengurutkan jarak…</span>
            </div>
          )}

          {locationStatus === "active" && userCoords && sortByDistance && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900">
              <div className="flex items-center gap-2 font-semibold">
                <LocateFixed className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>Lokasi aktif. Daftar diurutkan dari bengkel terdekat ke posisi Anda.</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => requestUserLocation(true)}
                  className="inline-flex min-h-10 sm:min-h-8 items-center rounded-lg px-2.5 font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  Perbarui Lokasi
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode("default")}
                  className="inline-flex min-h-10 sm:min-h-8 items-center rounded-lg px-2.5 font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  Matikan
                </button>
              </div>
            </div>
          )}

          {(locationStatus === "denied" || locationStatus === "unsupported") && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-orange-200 bg-orange-50 px-3.5 py-2.5 text-xs text-orange-950 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-orange-700"
                  aria-hidden="true"
                />
                <span>
                  {locationStatus === "unsupported"
                    ? "Peramban tidak mendukung deteksi lokasi otomatis. Pilih wilayah di sini:"
                    : "Izin lokasi belum aktif. Izinkan lokasi di peramban untuk melihat jarak, atau pilih wilayah:"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {locationStatus === "denied" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => requestUserLocation(true)}
                    className="min-h-10 sm:min-h-8 rounded-lg border-orange-300 bg-white text-xs font-bold text-orange-900 hover:bg-orange-100"
                  >
                    <RefreshCw className="mr-1.5 h-3 w-3" aria-hidden="true" />
                    Coba Lagi
                  </Button>
                )}
                {QUICK_FALLBACK_AREAS.map((quickArea) => (
                  <button
                    key={quickArea}
                    type="button"
                    onClick={() => setArea(quickArea)}
                    className={`min-h-10 sm:min-h-8 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      area === quickArea
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-orange-200 bg-white text-orange-900 hover:bg-orange-100"
                    }`}
                  >
                    {quickArea}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Ringkasan Hasil, Chip Filter Aktif & Tombol Aksi Ringkas */}
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <p aria-live="polite" className="text-sm font-medium text-muted-foreground">
                Menampilkan <span className="font-bold text-foreground">{filtered.length}</span>{" "}
                bengkel
                {sortByDistance && userCoords ? " (terdekat)" : ""}
              </p>

              {parsedSearch.isGenericOnly && !parsedSearch.hasProximityIntent && (
                <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
                  <Search className="h-3 w-3" aria-hidden="true" />
                  Ketik nama atau layanan lebih spesifik
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="min-h-10 sm:min-h-9 rounded-xl px-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <X className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                  Reset Semua
                </Button>
              )}

              {!isWorkshopsLoading && !isWorkshopsError && filtered.length > 0 && selected && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => openMapModal(selected.id)}
                  className="lg:hidden min-h-10 sm:min-h-9 rounded-xl px-3.5 text-xs font-bold border-primary/30 text-primary hover:bg-primary/5"
                >
                  <Map className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Lihat Peta
                </Button>
              )}
            </div>
          </div>

          {activeFilterPills.length > 0 && (
            <div
              aria-label="Filter yang sedang aktif"
              className="flex flex-wrap items-center gap-1.5"
            >
              {activeFilterPills.map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={pill.onClear}
                  aria-label={`Hapus filter ${pill.label}`}
                  className="inline-flex min-h-9 sm:min-h-7 items-center gap-1.5 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span>{pill.label}</span>
                  <X className="h-3 w-3 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* =========================================================================
            3. DAFTAR KARTU BENGKEL (2-KOLOM TABLET) & STICKY PETA (DESKTOP)
        ========================================================================== */}
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_380px] xl:grid-cols-[minmax(0,1.5fr)_400px]">
          {/* Kolom Daftar Bengkel */}
          <div>
            {/* Loading State (Skeleton Cards) */}
            {isWorkshopsLoading && (
              <div
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1"
                aria-busy="true"
                aria-label="Memuat daftar bengkel"
              >
                <p className="sm:col-span-2 lg:col-span-1 text-xs font-medium text-muted-foreground">
                  Memuat daftar bengkel resmi PPBMR…
                </p>
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div key={idx} className="rounded-2xl border bg-card p-4 sm:p-5 space-y-3">
                    <div className="flex items-start gap-3.5">
                      <Skeleton className="h-12 w-12 shrink-0 rounded-xl lg:h-14 lg:w-14" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-5 w-48" />
                        <Skeleton className="h-4 w-full max-w-sm" />
                        <div className="flex gap-2 pt-1">
                          <Skeleton className="h-5 w-20 rounded-md" />
                          <Skeleton className="h-5 w-24 rounded-md" />
                          <Skeleton className="h-5 w-16 rounded-md" />
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 border-t pt-3">
                      <Skeleton className="h-9 w-28 rounded-xl" />
                      <Skeleton className="h-9 w-28 rounded-xl" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Error State */}
            {!isWorkshopsLoading && isWorkshopsError && (
              <div
                role="alert"
                className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center text-red-900"
              >
                <AlertCircle className="mx-auto h-10 w-10 text-red-700" aria-hidden="true" />
                <h3 className="mt-3 font-display text-lg font-bold">Gagal memuat daftar bengkel</h3>
                <p className="mt-1 text-sm text-red-800">
                  Koneksi ke server terganggu. Silakan periksa jaringan Anda lalu muat ulang.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => refetchWorkshops()}
                  className="mt-4 min-h-11 rounded-xl border-red-300 bg-white font-bold text-red-800 hover:bg-red-100"
                >
                  <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
                  Muat Ulang
                </Button>
              </div>
            )}

            {/* Empty State */}
            {!isWorkshopsLoading && !isWorkshopsError && filtered.length === 0 && (
              <div className="rounded-2xl border border-dashed bg-card p-10 text-center">
                <ShieldCheck
                  className="mx-auto h-10 w-10 text-muted-foreground/60"
                  aria-hidden="true"
                />
                <h3 className="mt-3 font-display text-lg font-bold">
                  Tidak ada bengkel yang cocok dengan filter saat ini
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Coba hapus sebagian filter wilayah, layanan, atau kata kunci agar hasil lebih
                  luas.
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  {area !== "Semua" && (
                    <Button
                      type="button"
                      variant="default"
                      onClick={() => setArea("Semua")}
                      className="min-h-11 rounded-xl text-xs font-bold"
                    >
                      Cari di Semua Wilayah
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleResetFilters}
                    className="min-h-11 rounded-xl text-xs font-bold"
                  >
                    Reset Semua Filter
                  </Button>
                </div>
              </div>
            )}

            {/* Daftar Kartu Bengkel: 1 kolom di mobile, 2 kolom di tablet (sm–md), 1 kolom di desktop (lg+) */}
            {!isWorkshopsLoading && !isWorkshopsError && filtered.length > 0 && (
              <>
                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                  {paginatedWorkshops.map((w, idx) => (
                    <WorkshopCard
                      key={w.id}
                      workshop={w}
                      isSelected={selected?.id === w.id}
                      isTopNearest={
                        sortByDistance &&
                        currentPage === 1 &&
                        idx === 0 &&
                        typeof w.distance === "number"
                      }
                      onSelectMap={(id) => setSelectedId(id)}
                      onOpenMapModal={openMapModal}
                    />
                  ))}
                </ul>

                {/* Bilah Navigasi Pagination (10 data per halaman) */}
                {filtered.length > PAGE_SIZE && (
                  <div className="mt-6 flex flex-col items-center justify-between gap-3.5 rounded-2xl border border-border bg-card p-4 shadow-2xs sm:flex-row">
                    <p className="text-xs font-medium text-muted-foreground">
                      Menampilkan{" "}
                      <span className="font-bold text-foreground">
                        {(currentPage - 1) * PAGE_SIZE + 1}
                      </span>
                      -
                      <span className="font-bold text-foreground">
                        {Math.min(currentPage * PAGE_SIZE, filtered.length)}
                      </span>{" "}
                      dari <span className="font-bold text-foreground">{filtered.length}</span>{" "}
                      bengkel
                    </p>

                    <nav
                      aria-label="Navigasi Halaman Direktori"
                      className="flex flex-wrap items-center justify-center gap-1.5"
                    >
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={currentPage === 1}
                        onClick={() => handlePageChange(currentPage - 1)}
                        className="h-auto min-h-11 sm:min-h-9 rounded-xl px-3 text-xs font-bold gap-1"
                        aria-label="Halaman sebelumnya"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="hidden sm:inline">Sebelumnya</span>
                      </Button>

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
                              type="button"
                              variant={isCurrent ? "default" : "outline"}
                              size="sm"
                              onClick={() => handlePageChange(p)}
                              className={`h-auto min-h-11 min-w-11 sm:min-h-9 sm:min-w-9 p-0 rounded-xl text-xs font-bold transition-colors ${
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

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={currentPage === totalPages}
                        onClick={() => handlePageChange(currentPage + 1)}
                        className="h-auto min-h-11 sm:min-h-9 rounded-xl px-3 text-xs font-bold gap-1"
                        aria-label="Halaman selanjutnya"
                      >
                        <span className="hidden sm:inline">Selanjutnya</span>
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </nav>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Kolom Peta Sticky (Desktop lg+) */}
          <div className="hidden lg:block">
            {selected && (
              <WorkshopMapPanel
                selected={selected}
                selectedIndex={selectedIndex}
                totalCount={filtered.length}
                onSelectPrevious={() => handleSelectWorkshopByIndex(selectedIndex - 1)}
                onSelectNext={() => handleSelectWorkshopByIndex(selectedIndex + 1)}
                variant="sidebar"
              />
            )}
          </div>
        </div>

        {/* Dialog Modal Peta untuk Tablet & Mobile (<lg) agar posisi scroll daftar tetap terjaga */}
        <Dialog open={isMapModalOpen} onOpenChange={setIsMapModalOpen}>
          <DialogContent className="flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-3 p-4 sm:p-5">
            <DialogHeader className="shrink-0 text-left pr-6">
              <DialogTitle className="font-display text-base sm:text-lg font-black text-primary">
                Peta Lokasi Bengkel
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Lihat titik lokasi, kontak, dan petunjuk rute bengkel terpilih.
              </DialogDescription>
            </DialogHeader>
            {selected && (
              <WorkshopMapPanel
                selected={selected}
                selectedIndex={selectedIndex}
                totalCount={filtered.length}
                onSelectPrevious={() => handleSelectWorkshopByIndex(selectedIndex - 1)}
                onSelectNext={() => handleSelectWorkshopByIndex(selectedIndex + 1)}
                variant="modal"
              />
            )}
          </DialogContent>
        </Dialog>
      </section>

      {/* =========================================================================
          4. SECTION ARTIKEL & EDUKASI OTOMOTIF TERKINI
      ========================================================================== */}
      {latestArticles.length > 0 && (
        <section className="border-t bg-muted/40 py-10 sm:py-12 md:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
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

              <Button
                asChild
                variant="outline"
                size="sm"
                className="w-full sm:w-fit min-h-11 sm:min-h-9 rounded-xl font-bold"
              >
                <Link to="/artikel">
                  Lihat Semua Artikel <ArrowRight className="ml-1.5 h-4 w-4" />
                </Link>
              </Button>
            </div>

            <div className="mt-6 sm:mt-8 grid gap-4 sm:gap-6 sm:grid-cols-2 lg:grid-cols-3">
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

                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <div className="text-xs text-muted-foreground">
                        {formatDate(article.published_at)}
                      </div>

                      <h3 className="mt-2 font-display text-base sm:text-lg font-bold leading-snug text-foreground transition-colors group-hover:text-primary break-words">
                        <Link to="/artikel/$id" params={{ id: article.id }}>
                          {article.title}
                        </Link>
                      </h3>

                      <p className="mt-2 flex-1 text-xs sm:text-sm leading-relaxed text-muted-foreground break-words">
                        {excerpt}
                      </p>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t pt-2.5 text-xs text-muted-foreground">
                        <span className="truncate font-medium text-foreground/80">
                          {authorName ? `Oleh ${authorName}` : "PPBMR Malang Raya"}
                        </span>
                        <Link
                          to="/artikel/$id"
                          params={{ id: article.id }}
                          className="font-bold text-primary group-hover:text-orange-700 inline-flex min-h-11 sm:min-h-0 shrink-0 items-center gap-1"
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
      <section className="border-t py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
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

          <div className="mt-7 sm:mt-10 grid gap-4 sm:gap-6 sm:grid-cols-3">
            <div className="rounded-2xl border bg-card p-4 sm:p-6 shadow-2xs">
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <ShieldCheck className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <h3 className="mt-3 sm:mt-4 font-display text-base sm:text-lg font-bold">
                Standarisasi & Sertifikasi
              </h3>
              <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Setiap bengkel anggota menjalani evaluasi kelayakan peralatan kerja dan kualifikasi
                mekanik guna memastikan hasil servis yang aman.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-4 sm:p-6 shadow-2xs">
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-signal/10 text-signal">
                <BadgeCheck className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-3 sm:mt-4 font-display text-base sm:text-lg font-bold">
                Transparansi Biaya & Suku Cadang
              </h3>
              <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Mengutamakan estimasi biaya yang jelas di awal pengerjaan, penggunaan suku cadang
                asli / berkualitas, serta garansi hasil perbaikan.
              </p>
            </div>

            <div className="rounded-2xl border bg-card p-4 sm:p-6 shadow-2xs">
              <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <Users className="h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <h3 className="mt-3 sm:mt-4 font-display text-base sm:text-lg font-bold">
                Jejaring Solutif se-Malang Raya
              </h3>
              <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm leading-relaxed text-muted-foreground">
                Saling berkoordinasi dalam pengadaan suku cadang langka, diagnosa masalah rumit,
                hingga layanan bantuan darurat di jalan.
              </p>
            </div>
          </div>

          {/* Statistik Direktori */}
          <div className="mt-6 sm:mt-8 rounded-2xl border bg-primary p-5 text-primary-foreground sm:p-8">
            <div className="grid grid-cols-2 gap-4 sm:gap-6 text-center md:grid-cols-4">
              <div>
                <div className="font-display text-2xl sm:text-4xl font-black text-signal-light">
                  {workshops.length}+
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Bengkel Anggota Resmi</div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-4xl font-black text-signal-light">
                  {activeAreaCount}
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Wilayah Layanan Aktif</div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-4xl font-black text-signal-light">
                  {promoCount}
                </div>
                <div className="mt-1 text-xs sm:text-sm opacity-85">Promo Aktif Spesial</div>
              </div>
              <div>
                <div className="font-display text-2xl sm:text-4xl font-black text-signal-light">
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
      <section className="border-t bg-hero text-primary-foreground py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-5 sm:gap-6 rounded-3xl border border-white/10 bg-white/5 p-5 sm:p-8 text-center backdrop-blur-sm md:flex-row md:text-left">
            <div className="max-w-2xl">
              <span className="inline-block rounded-full bg-signal px-3 py-1 text-xs font-bold uppercase tracking-wider text-signal-foreground">
                Keanggotaan PPBMR
              </span>
              <h2 className="mt-3 font-display text-xl sm:text-3xl font-black">
                Punya Bengkel Mobil di Malang Raya?
              </h2>
              <p className="mt-2 text-xs sm:text-base leading-relaxed opacity-90">
                Mari bergabung bersama Paguyuban Pengusaha Bengkel Mobil Malang Raya. Dapatkan akses
                direktori digital, pelatihan berkala untuk teknisi, serta perluasan jejaring bisnis.
              </p>
            </div>

            <div className="flex w-full md:w-auto flex-col gap-2.5 sm:flex-row sm:justify-center">
              <Button
                asChild
                size="lg"
                className="w-full sm:w-auto min-h-11 rounded-2xl bg-signal font-bold text-signal-foreground hover:bg-signal/90 shadow-md"
              >
                <a href={secretariatWaUrl} target="_blank" rel="noreferrer">
                  <MessageSquare className="mr-2 h-4 w-4" /> Hubungi Sekretariat
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="w-full sm:w-auto min-h-11 rounded-2xl border-white/20 bg-white/10 text-white hover:bg-white/20"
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
