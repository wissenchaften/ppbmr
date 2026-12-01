import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, useEffect } from "react";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Edit3,
  ExternalLink,
  FileText,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Share2,
  ShieldCheck,
  Tag,
  Wrench,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import { SocialLinks } from "@/components/SocialLinks";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { embedUrl, getSafeGoogleMapsUrl } from "@/lib/maps";
import { DirectionsMenu } from "@/components/DirectionsMenu";
import { useAuth } from "@/lib/auth";
import { MarkdownView } from "@/components/MarkdownView";
import {
  buildWhatsAppUrl,
  calculateDistanceKm,
  formatDate,
  formatDistance,
  parseWorkshopOpenStatus,
  stripMarkdownExcerpt,
} from "@/lib/index-helpers";
import { trackEvent } from "@/lib/analytics";
import { WorkshopSlugParamSchema } from "@/lib/schemas/routes";

async function fetchWorkshopBySlug(slug: string) {
  const parsed = WorkshopSlugParamSchema.safeParse(slug);
  if (!parsed.success) return null;
  const { data, error } = await supabase
    .from("workshops")
    .select("*")
    .eq("slug", parsed.data)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export const Route = createFileRoute("/bengkel/$slug")({
  loader: async ({ context, params }) => {
    const parsed = WorkshopSlugParamSchema.safeParse(params.slug);
    if (!parsed.success) {
      return { workshop: null };
    }
    try {
      const workshop = await context.queryClient.ensureQueryData({
        queryKey: ["workshop", parsed.data],
        queryFn: () => fetchWorkshopBySlug(parsed.data),
      });
      return { workshop };
    } catch {
      return { workshop: null };
    }
  },
  head: ({ loaderData, params }) => {
    const workshop = loaderData?.workshop;
    const fallbackName = params.slug
      .split("-")
      .map((s) => (s[0] ?? "").toUpperCase() + s.slice(1))
      .join(" ");
    const displayName =
      workshop?.is_active !== false && workshop?.name ? workshop.name : fallbackName;
    const description =
      workshop?.is_active !== false && workshop?.description?.trim()
        ? `${workshop.description.trim()} — ${workshop.area} | Anggota Resmi PPBMR Malang Raya.`
        : `Profil resmi, layanan spesialisasi, benefit, rute Google Maps, dan artikel edukasi dari ${displayName}, anggota PPBMR Malang Raya.`;
    const ogImage =
      workshop?.is_active !== false && workshop?.logo_url ? workshop.logo_url : "/logo-ppbmr.webp";

    return {
      meta: [
        { title: `${displayName} | Profil Bengkel Resmi PPBMR` },
        { name: "description", content: description },
        { property: "og:title", content: `${displayName} | Profil Bengkel Resmi PPBMR` },
        { property: "og:description", content: description },
        { property: "og:image", content: ogImage },
      ],
    };
  },
  component: WorkshopPage,
});

function WorkshopPage() {
  const { slug } = Route.useParams();
  const parsedSlug = WorkshopSlugParamSchema.safeParse(slug);
  const { session, isAdmin } = useAuth();
  const [copied, setCopied] = useState(false);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [selectedService, setSelectedService] = useState("");

  const {
    data: w,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["workshop", slug],
    enabled: parsedSlug.success,
    queryFn: () => fetchWorkshopBySlug(slug),
  });

  const { data: articles = [] } = useQuery({
    queryKey: ["workshop-articles", w?.id, session?.user.id],
    enabled: !!w,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("articles")
        .select("id,title,content,visibility,published_at,cover_url,article_categories(name)")
        .eq("workshop_id", w!.id)
        .eq("status", "published")
        .order("published_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: otherWorkshops = [] } = useQuery({
    queryKey: ["related-workshops", w?.id, w?.area],
    enabled: !!w,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshops")
        .select("id,slug,name,area,address,lat,lng,logo_url,services,promo_title,is_active")
        .neq("id", w!.id);
      if (error) return [];
      return (data ?? []).filter((item) => item.is_active !== false);
    },
  });

  useEffect(() => {
    setSelectedService("");
  }, [slug]);

  const isOwner = Boolean(session?.user.id && w?.owner_id === session.user.id);
  const canViewInactive = isOwner || Boolean(isAdmin);
  const isWorkshopHidden = Boolean(w && w.is_active === false && !canViewInactive);

  useEffect(() => {
    if (w?.id && !isWorkshopHidden) {
      trackEvent({ eventType: "workshop_view", workshopId: w.id });
    }
  }, [w?.id, isWorkshopHidden]);

  const waTarget = w ? w.whatsapp || w.phone : null;

  const waConsultUrl = useMemo(() => {
    if (!w) return null;
    return buildWhatsAppUrl(waTarget, w.name);
  }, [w, waTarget]);

  const waPromoUrl = useMemo(() => {
    if (!w) return null;
    return buildWhatsAppUrl(
      waTarget,
      w.name,
      `Halo ${w.name}, saya melihat promo "${w.promo_title || "Promo Spesial"}" di portal PPBMR Malang Raya. Saya ingin klaim promo ini untuk kendaraan saya.`,
    );
  }, [w, waTarget]);

  const waServiceDirectUrl = useMemo(() => {
    if (!w || !selectedService) return null;
    return buildWhatsAppUrl(
      waTarget,
      w.name,
      `Halo ${w.name}, saya tertarik dengan layanan "${selectedService}" yang tercantum di portal PPBMR Malang Raya. Mohon info estimasi biaya dan jadwal servisnya.`,
    );
  }, [w, waTarget, selectedService]);

  const relatedWorkshops = useMemo(() => {
    if (!w || otherWorkshops.length === 0) return [];
    return [...otherWorkshops]
      .map((other) => ({
        ...other,
        sameArea: other.area === w.area ? 0 : 1,
        distanceFromCurrent:
          typeof w.lat === "number" &&
          typeof w.lng === "number" &&
          typeof other.lat === "number" &&
          typeof other.lng === "number"
            ? calculateDistanceKm(w.lat, w.lng, other.lat, other.lng)
            : null,
      }))
      .sort((a, b) => {
        if (a.sameArea !== b.sameArea) return a.sameArea - b.sameArea;
        if (a.distanceFromCurrent !== null && b.distanceFromCurrent !== null) {
          return a.distanceFromCurrent - b.distanceFromCurrent;
        }
        return a.name.localeCompare(b.name);
      })
      .slice(0, 3);
  }, [w, otherWorkshops]);

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        toast.success("Tautan profil bengkel berhasil disalin!");
        setTimeout(() => setCopied(false), 2500);
      } else {
        toast.info(window.location.href);
      }
    } catch {
      toast.error("Gagal menyalin tautan.");
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 text-center">
        <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <p className="text-sm text-muted-foreground">Memuat profil bengkel resmi PPBMR…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-6 space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-destructive" />
          <h2 className="font-display text-xl font-black text-foreground">
            Gagal Memuat Profil Bengkel
          </h2>
          <p className="text-sm text-muted-foreground">
            Terjadi gangguan saat mengambil data bengkel. Silakan coba lagi.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
            className="min-h-11 font-bold"
          >
            Muat Ulang Halaman
          </Button>
        </div>
      </div>
    );
  }

  if (!w || isWorkshopHidden) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-muted-foreground/60" />
        <h2 className="mt-4 font-display text-2xl font-black">Bengkel Tidak Ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Profil bengkel yang Anda cari tidak tersedia atau mungkin telah berpindah alamat.
        </p>
        <Button asChild className="mt-6 min-h-11 rounded-xl">
          <Link to="/">Kembali ke Direktori Bengkel</Link>
        </Button>
      </div>
    );
  }

  const hasActivePromo = Boolean(w.promo_title && w.promo_title.trim());
  const profileArticle = w.profile_article?.trim() || "";
  const orgProfile = w.organization_profile?.trim() || "";
  const slogan = w.description?.trim() || "";
  const showAboutCard = Boolean(profileArticle || orgProfile);
  const isLongProfileArticle =
    profileArticle.length > 280 || profileArticle.split(/\r?\n/).length > 4;
  const hasSocialLinks = Boolean(
    w.website || w.instagram || w.facebook || w.youtube || w.tiktok || w.whatsapp,
  );
  const hasContactOrSocial = Boolean(w.phone || w.hours || hasSocialLinks);
  const hasTopCapabilities = Boolean(
    (w.services && w.services.length > 0) || (w.benefits && w.benefits.length > 0),
  );
  const googleReviewsUrl = getSafeGoogleMapsUrl(w.maps_url);
  const openStatus = parseWorkshopOpenStatus(w.hours);
  const heroBenefits = Array.isArray(w.benefits) ? w.benefits.filter(Boolean).slice(0, 3) : [];

  return (
    <div className="flex min-h-screen flex-col pb-24 lg:pb-12">
      {/* Bilah Pintasan Khusus Pemilik Bengkel */}
      {isOwner && (
        <div className="border-b border-primary/20 bg-primary/5">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2.5">
            <span className="text-xs font-semibold text-foreground">
              Anda sedang melihat tampilan publik bengkel Anda.
            </span>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="min-h-11 sm:min-h-9 gap-1.5 text-xs font-bold"
            >
              <Link to="/dashboard">
                <Edit3 className="h-3.5 w-3.5 text-primary" /> Edit di Panel Bengkel
              </Link>
            </Button>
          </div>
        </div>
      )}

      {/* 1. HERO SECTION & ACTION BAR */}
      <section className="relative overflow-hidden bg-hero text-primary-foreground">
        <div className="relative mx-auto max-w-6xl px-4 py-5 sm:py-8 md:py-12">
          {/* Baris Utilitas Atas: Kembali & Bagikan di mobile/tablet (<lg), Breadcrumb penuh di sm+ */}
          <div className="mb-4 sm:mb-5 flex items-center justify-between gap-2">
            <nav aria-label="Breadcrumb" className="min-w-0">
              <Link
                to="/"
                className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-white/90 hover:text-white hover:underline transition-colors sm:hidden"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Direktori</span>
              </Link>

              <div className="hidden sm:flex flex-wrap items-center gap-1.5 text-xs text-white/85">
                <Link to="/" className="hover:text-white hover:underline transition-colors">
                  Direktori Bengkel
                </Link>
                <ChevronRight className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                <span className="font-semibold text-white">{w.name}</span>
              </div>
            </nav>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShare}
              className="lg:hidden min-h-11 sm:min-h-9 shrink-0 rounded-xl border-white/25 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20 hover:text-white"
              aria-label="Bagikan tautan profil bengkel"
            >
              {copied ? (
                <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-300 shrink-0" />
              ) : (
                <Share2 className="mr-1.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{copied ? "Tersalin" : "Bagikan"}</span>
            </Button>
          </div>

          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5 sm:gap-5 sm:items-center">
              <WorkshopLogo
                name={w.name}
                url={w.logo_url}
                className="h-16 w-16 sm:h-24 sm:w-24 md:h-28 md:w-28 shrink-0 text-xl sm:text-3xl shadow-card ring-2 sm:ring-4 ring-white/15"
              />

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="rounded-lg bg-signal px-2.5 py-0.5 sm:px-3 sm:py-1 text-[11px] sm:text-xs font-black uppercase tracking-wider text-signal-foreground">
                    {w.area}
                  </span>
                  <Badge
                    variant="secondary"
                    className="border-white/25 bg-white/15 text-white text-[11px] font-bold"
                  >
                    <ShieldCheck
                      className="mr-1.5 h-3.5 w-3.5 text-orange-300"
                      aria-hidden="true"
                    />{" "}
                    Anggota Resmi PPBMR
                  </Badge>
                  {googleReviewsUrl && (
                    <a
                      href={googleReviewsUrl}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Ulasan Google Maps ${w.name}`}
                      className="inline-flex min-h-11 lg:min-h-8 items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-3 lg:px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <ExternalLink
                        className="h-3 w-3 shrink-0 text-orange-300"
                        aria-hidden="true"
                      />
                      <span>Ulasan Google Maps</span>
                    </a>
                  )}
                </div>

                <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-black leading-tight break-words">
                  {w.name}
                </h1>

                {slogan && (
                  <p className="max-w-2xl text-sm font-medium text-white/95 sm:text-base">
                    {slogan}
                  </p>
                )}

                <p className="flex items-start gap-1.5 text-xs sm:text-sm text-white/90">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-orange-300" />
                  <span className="break-words">
                    {w.address}, <span className="font-semibold text-white">{w.area}</span>
                  </span>
                </p>

                {(w.hours || openStatus) && (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/90 sm:text-sm">
                    {openStatus && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          openStatus.isOpen
                            ? "border border-emerald-400/40 bg-emerald-500/25 text-emerald-100"
                            : "border border-white/25 bg-white/10 text-white/90"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-1.5 w-1.5 rounded-full ${
                            openStatus.isOpen ? "bg-emerald-300" : "bg-white/70"
                          }`}
                        />
                        {openStatus.label}
                      </span>
                    )}
                    {w.hours && (
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-orange-300" />
                        <span>Jam Buka: {w.hours}</span>
                      </span>
                    )}
                  </div>
                )}

                {(heroBenefits.length > 0 || articles.length > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {heroBenefits.map((benefit) => (
                      <span
                        key={benefit}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/95"
                      >
                        <CheckCircle2
                          className="h-3 w-3 shrink-0 text-orange-300"
                          aria-hidden="true"
                        />
                        <span>{benefit}</span>
                      </span>
                    ))}
                    {articles.length > 0 && (
                      <a
                        href="#artikel-bengkel"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/95 hover:bg-white/20 transition-colors"
                      >
                        <FileText className="h-3 w-3 shrink-0 text-orange-300" aria-hidden="true" />
                        <span>{articles.length} Artikel Edukasi</span>
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Action Bar Hero khusus Desktop (lg+); di mobile/tablet dipusatkan ke Sticky Bottom Action Bar */}
            <div className="hidden lg:flex flex-wrap items-center gap-2.5">
              {waConsultUrl && (
                <Button
                  asChild
                  size="lg"
                  className="min-h-11 rounded-xl bg-emerald-600 px-4 font-bold text-white hover:bg-emerald-500 transition-colors"
                >
                  <a
                    href={waConsultUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => trackEvent({ eventType: "whatsapp_click", workshopId: w.id })}
                  >
                    <MessageSquare className="mr-2 h-4 w-4 shrink-0" />
                    Chat WhatsApp
                  </a>
                </Button>
              )}

              <DirectionsMenu
                workshopId={w.id}
                lat={w.lat}
                lng={w.lng}
                name={w.name}
                address={w.address}
                mapsUrl={w.maps_url ?? undefined}
                size="lg"
                label="Petunjuk Arah"
                menuAlign="right"
              />

              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleShare}
                className="min-h-11 rounded-xl border-white/25 bg-white/10 px-4 text-white hover:bg-white/20 hover:text-white"
                aria-label="Bagikan tautan profil bengkel"
                title="Salin tautan profil bengkel"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-300 shrink-0" />
                ) : (
                  <Share2 className="h-4 w-4 shrink-0" />
                )}
                <span className="ml-2 text-sm font-bold">{copied ? "Tersalin" : "Bagikan"}</span>
              </Button>
            </div>
          </div>
        </div>
        <div className="stripe-signal h-2 opacity-95" />
      </section>

      {/* 2. MAIN CONTENT & SIDEBAR */}
      <main className="mx-auto w-full max-w-6xl px-3.5 sm:px-4 py-5 sm:py-8 md:py-10">
        {hasActivePromo && (
          <section className="mb-5 sm:mb-8 overflow-hidden rounded-2xl border border-signal/35 bg-gradient-to-r from-signal/15 via-signal/10 to-card p-4 sm:p-6 shadow-card">
            <div className="flex flex-col gap-3.5 sm:gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5 sm:space-y-2 min-w-0">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-1 text-xs font-black uppercase tracking-wider text-signal-foreground">
                  <Tag className="h-3.5 w-3.5" /> Promo Spesial Hari Ini
                </div>
                <h2 className="font-display text-xl sm:text-3xl font-black text-foreground break-words">
                  {w.promo_title || "Promo Spesial Pelanggan"}
                </h2>
                {w.promo_text && (
                  <p className="max-w-2xl text-xs sm:text-base leading-relaxed text-muted-foreground whitespace-pre-line break-words">
                    {w.promo_text}
                  </p>
                )}
              </div>

              {waPromoUrl && (
                <Button
                  asChild
                  size="lg"
                  className="w-full sm:w-auto min-h-11 shrink-0 rounded-xl bg-signal px-5 font-bold text-signal-foreground hover:bg-signal/90"
                >
                  <a
                    href={waPromoUrl}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => trackEvent({ eventType: "whatsapp_click", workshopId: w.id })}
                  >
                    <MessageSquare className="mr-2 h-4 w-4" /> Klaim Promo via WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </section>
        )}

        <div className="grid gap-5 sm:gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
          {/* Blok 1 (Mobile atas, Desktop kiri baris 1): Layanan & Keunggulan */}
          {hasTopCapabilities && (
            <div className="space-y-5 sm:space-y-6 min-w-0 lg:col-start-1 lg:row-start-1">
              {/* Layanan & Spesialisasi */}
              {w.services && w.services.length > 0 && (
                <section className="rounded-2xl border border-border bg-card p-4 sm:p-7">
                  <div className="flex items-start sm:items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Wrench className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg sm:text-2xl font-bold text-primary">
                        Layanan & Spesialisasi
                      </h2>
                      <p className="text-xs text-muted-foreground sm:text-sm">
                        Keahlian teknis dan layanan pengerjaan yang tersedia di {w.name}.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 sm:mt-5 flex flex-wrap gap-2">
                    {w.services.map((s) => {
                      const isSelectedService = selectedService === s;
                      return (
                        <button
                          key={s}
                          type="button"
                          aria-pressed={isSelectedService}
                          onClick={() => setSelectedService(isSelectedService ? "" : s)}
                          className={`inline-flex min-h-11 sm:min-h-9 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
                            isSelectedService
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-secondary bg-secondary/80 text-secondary-foreground hover:border-primary/40 hover:bg-primary/5"
                          }`}
                        >
                          <span>{s}</span>
                        </button>
                      );
                    })}
                  </div>

                  {waConsultUrl && (
                    <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3 text-xs sm:text-sm">
                      {selectedService && waServiceDirectUrl ? (
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-foreground">
                            Layanan dipilih:{" "}
                            <span className="font-bold text-primary">{selectedService}</span>
                          </p>
                          <Button
                            asChild
                            size="sm"
                            className="w-full sm:w-auto min-h-11 sm:min-h-9 rounded-xl bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-700"
                          >
                            <a
                              href={waServiceDirectUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() =>
                                trackEvent({ eventType: "whatsapp_click", workshopId: w.id })
                              }
                            >
                              <MessageSquare className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                              Tanya Layanan Ini
                            </a>
                          </Button>
                        </div>
                      ) : (
                        <p className="text-muted-foreground">
                          Pilih salah satu layanan di atas untuk langsung menanyakan estimasi biaya
                          dan ketersediaan pengerjaan via WhatsApp.
                        </p>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Keunggulan & Benefit */}
              {w.benefits && w.benefits.length > 0 && (
                <section className="rounded-2xl border border-signal/25 bg-card p-4 sm:p-7">
                  <div className="flex items-start sm:items-center gap-2.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-signal/15 text-signal">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg sm:text-2xl font-bold text-primary">
                        Keunggulan & <span className="text-signal">Benefit Bengkel</span>
                      </h2>
                      <p className="text-xs text-muted-foreground sm:text-sm">
                        Fasilitas dan jaminan layanan bagi kenyamanan Anda.
                      </p>
                    </div>
                  </div>

                  <ul className="mt-4 sm:mt-5 grid gap-2.5 sm:gap-3 sm:grid-cols-2">
                    {w.benefits.map((b) => (
                      <li
                        key={b}
                        className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/30 p-3 text-xs sm:text-sm font-medium text-foreground"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
                        <span className="break-words">{b}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {/* Blok 2 (Mobile tengah setelah Layanan/Benefit, Desktop sidebar kanan sticky): Peta & Kontak Terpadu */}
          <aside className="space-y-5 sm:space-y-6 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-24 lg:h-fit">
            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
              <iframe
                title={`Peta Lokasi ${w.name}`}
                src={embedUrl(w.lat, w.lng, 16, w.name)}
                className="h-56 sm:h-72 lg:h-80 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="border-t bg-primary-deep p-3.5 sm:p-4 text-primary-foreground">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-orange-300 flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> Titik Lokasi Bengkel
                    </p>
                    <p className="mt-1 text-xs text-white/90 break-words">{w.address}</p>
                  </div>
                  <div className="hidden lg:block shrink-0">
                    <DirectionsMenu
                      workshopId={w.id}
                      lat={w.lat}
                      lng={w.lng}
                      name={w.name}
                      address={w.address}
                      mapsUrl={w.maps_url ?? undefined}
                      label="Petunjuk Arah"
                      size="sm"
                      menuAlign="right"
                    />
                  </div>
                </div>
              </div>
            </div>

            {hasContactOrSocial && (
              <section className="rounded-2xl border border-border bg-card p-4 sm:p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-primary">
                  Kontak, Jam Buka & Media Sosial
                </h2>

                {(w.phone || w.hours) && (
                  <div className="space-y-3 text-sm">
                    {w.phone && (
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Phone className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-muted-foreground">Telepon</div>
                          <a
                            href={`tel:${w.phone}`}
                            className="inline-flex min-h-11 sm:min-h-0 items-center font-semibold text-foreground hover:text-primary transition-colors break-all"
                          >
                            {w.phone}
                          </a>
                        </div>
                      </div>
                    )}

                    {w.hours && (
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                          <Clock className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs text-muted-foreground">Jam Buka</div>
                          <div className="font-semibold text-foreground break-words">{w.hours}</div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {hasSocialLinks && (
                  <div
                    className={w.phone || w.hours ? "border-t pt-3.5 space-y-2.5" : "space-y-2.5"}
                  >
                    <p className="text-xs font-bold text-muted-foreground">Saluran Media Sosial</p>
                    <SocialLinks w={w} />
                  </div>
                )}
              </section>
            )}
          </aside>

          {/* Blok 3 (Mobile bawah setelah Peta/Kontak, Desktop kiri baris 2): Tentang Bengkel & Artikel */}
          {(showAboutCard || articles.length > 0) && (
            <div className="space-y-5 sm:space-y-6 min-w-0 lg:col-start-1 lg:row-start-2">
              {/* Tentang Bengkel & Keanggotaan PPBMR */}
              {showAboutCard && (
                <section className="rounded-2xl border border-border bg-card p-4 sm:p-7 space-y-4 sm:space-y-5">
                  <div className="flex items-start sm:items-center gap-2.5 border-b pb-3.5 sm:pb-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="font-display text-lg sm:text-2xl font-bold text-primary break-words">
                        Tentang {w.name}
                      </h2>
                      <p className="text-xs text-muted-foreground sm:text-sm">
                        Profil bengkel, keahlian teknisi, dan komitmen layanan anggota PPBMR.
                      </p>
                    </div>
                  </div>

                  {profileArticle && (
                    <div className="space-y-3">
                      <div
                        className={`relative text-foreground leading-relaxed ${
                          isLongProfileArticle && !aboutExpanded
                            ? "max-h-48 overflow-hidden sm:max-h-none sm:overflow-visible"
                            : ""
                        }`}
                      >
                        <MarkdownView content={profileArticle} />
                        {isLongProfileArticle && !aboutExpanded && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-card via-card/85 to-transparent sm:hidden"
                          />
                        )}
                      </div>

                      {isLongProfileArticle && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          aria-expanded={aboutExpanded}
                          onClick={() => setAboutExpanded((prev) => !prev)}
                          className="w-full min-h-11 rounded-xl text-xs font-bold sm:hidden"
                        >
                          {aboutExpanded ? (
                            <>
                              Tampilkan Ringkas <ChevronUp className="ml-1.5 h-4 w-4" />
                            </>
                          ) : (
                            <>
                              Baca Profil Lengkap <ChevronDown className="ml-1.5 h-4 w-4" />
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  )}

                  {orgProfile && (
                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-primary">
                        <ShieldCheck className="h-4 w-4 shrink-0" />
                        Keanggotaan & Sertifikasi PPBMR
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed text-foreground">
                        {orgProfile}
                      </p>
                    </div>
                  )}
                </section>
              )}

              {/* Artikel dari Bengkel Ini (hanya ditampilkan bila sudah ada artikel terbit) */}
              {articles.length > 0 && (
                <section
                  id="artikel-bengkel"
                  className="rounded-2xl border border-border bg-card p-4 sm:p-7"
                >
                  <div className="flex items-start sm:items-center justify-between gap-2 border-b pb-3.5 sm:pb-4">
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="font-display text-lg sm:text-2xl font-bold text-primary break-words">
                          Artikel & Tips dari {w.name}
                        </h2>
                        <p className="text-xs text-muted-foreground sm:text-sm">
                          Edukasi dan panduan perawatan kendaraan oleh teknisi bengkel ini.
                        </p>
                      </div>
                    </div>

                    <Button
                      asChild
                      variant="ghost"
                      size="sm"
                      className="hidden sm:inline-flex min-h-9 shrink-0"
                    >
                      <Link to="/artikel">
                        Semua Artikel <ArrowRight className="ml-1 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>

                  <div className="mt-5 sm:mt-6 grid gap-3.5 sm:gap-4 sm:grid-cols-2">
                    {articles.map((a) => {
                      const cleanExcerpt = stripMarkdownExcerpt(a.content, 95);
                      const categoryName = a.article_categories?.name;

                      return (
                        <article
                          key={a.id}
                          className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                              <span>{formatDate(a.published_at)}</span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {a.visibility === "members" && (
                                  <span className="flex items-center gap-1 rounded bg-signal px-1.5 py-0.5 text-[10px] font-bold text-signal-foreground">
                                    <Lock className="h-3 w-3" /> Anggota
                                  </span>
                                )}
                                {categoryName && (
                                  <span className="rounded bg-muted px-2 py-0.5 text-[10px] font-semibold text-foreground">
                                    {categoryName}
                                  </span>
                                )}
                              </div>
                            </div>

                            <h3 className="mt-2.5 font-display text-base font-bold text-foreground transition-colors group-hover:text-primary break-words">
                              <Link to="/artikel/$id" params={{ id: a.id }}>
                                {a.title}
                              </Link>
                            </h3>

                            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground line-clamp-2 break-words">
                              {cleanExcerpt}
                            </p>
                          </div>

                          <div className="mt-4 border-t pt-2.5 text-right">
                            <Link
                              to="/artikel/$id"
                              params={{ id: a.id }}
                              className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 text-xs font-bold text-primary group-hover:text-orange-700"
                            >
                              Baca Selengkapnya <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  <div className="mt-4 sm:hidden">
                    <Button
                      asChild
                      variant="outline"
                      className="w-full min-h-11 rounded-xl text-xs font-bold"
                    >
                      <Link to="/artikel">
                        Lihat Semua Artikel <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Bengkel Resmi PPBMR Lainnya di Area Sama / Terdekat */}
        {relatedWorkshops.length > 0 && (
          <section className="mt-8 sm:mt-10 border-t pt-6 sm:pt-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="font-display text-lg sm:text-2xl font-bold text-primary">
                  Bengkel Resmi PPBMR Lainnya
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Pilihan bengkel anggota di sekitar {w.area} jika Anda membutuhkan alternatif
                  jadwal atau spesialisasi lain.
                </p>
              </div>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="w-full sm:w-auto min-h-11 sm:min-h-9 rounded-xl text-xs font-bold"
              >
                <Link to="/">
                  Lihat Semua Bengkel <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedWorkshops.map((other) => (
                <Link
                  key={other.id}
                  to="/bengkel/$slug"
                  params={{ slug: other.slug }}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/40 hover:shadow-2xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <WorkshopLogo
                        name={other.name}
                        url={other.logo_url}
                        className="h-11 w-11 shrink-0 text-xs"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-sm sm:text-base font-black text-primary group-hover:text-orange-700 break-words">
                          {other.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {other.area}
                          {other.distanceFromCurrent !== null
                            ? ` · ± ${formatDistance(other.distanceFromCurrent)}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {other.promo_title?.trim() && (
                      <div className="mt-2.5 inline-flex max-w-full items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-900">
                        <Tag className="h-3 w-3 shrink-0 text-orange-700" aria-hidden="true" />
                        <span className="truncate">{other.promo_title}</span>
                      </div>
                    )}

                    {Array.isArray(other.services) && other.services.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {other.services.slice(0, 2).map((service) => (
                          <span
                            key={service}
                            className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
                          >
                            {service}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-end border-t pt-2.5 text-xs font-bold text-primary group-hover:text-orange-700">
                    <span>Lihat Profil</span>
                    <ChevronRight className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Mobile Sticky Bottom Action Bar (< 1024px) */}
      <nav
        aria-label="Aksi Cepat Mobile"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-card backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center gap-2">
          {waConsultUrl && (
            <Button
              asChild
              className="flex-1 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 px-2.5 text-xs sm:text-sm min-h-11"
            >
              <a
                href={waConsultUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackEvent({ eventType: "whatsapp_click", workshopId: w.id })}
              >
                <MessageSquare className="mr-1.5 h-4 w-4 shrink-0" />
                <span className="truncate">Chat WhatsApp</span>
              </a>
            </Button>
          )}

          <div className="flex-1">
            <DirectionsMenu
              workshopId={w.id}
              lat={w.lat}
              lng={w.lng}
              name={w.name}
              address={w.address}
              mapsUrl={w.maps_url ?? undefined}
              label="Petunjuk Arah"
              size="default"
              menuPlacement="top"
              menuAlign="right"
              className="w-full"
            />
          </div>
        </div>
      </nav>
    </div>
  );
}
