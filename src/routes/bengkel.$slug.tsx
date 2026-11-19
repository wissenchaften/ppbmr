import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  MapPin,
  Phone,
  Clock,
  Lock,
  Tag,
  ShieldCheck,
  MessageSquare,
  Share2,
  ChevronRight,
  FileText,
  ArrowRight,
  Wrench,
  Check,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import { SocialLinks } from "@/components/SocialLinks";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { embedUrl } from "@/lib/maps";
import { DirectionsMenu } from "@/components/DirectionsMenu";
import { useAuth } from "@/lib/auth";
import { MarkdownView } from "@/components/MarkdownView";
import { buildWhatsAppUrl, formatDate, stripMarkdownExcerpt } from "@/lib/index-helpers";

export const Route = createFileRoute("/bengkel/$slug")({
  head: ({ params }) => {
    const name = params.slug
      .split("-")
      .map((s) => (s[0] ?? "").toUpperCase() + s.slice(1))
      .join(" ");
    return {
      meta: [
        { title: `${name} — Profil Bengkel Resmi PPBMR` },
        {
          name: "description",
          content: `Profil resmi, layanan spesialisasi, benefit, rute Google Maps, dan artikel edukasi dari ${name}, anggota PPBMR Malang Raya.`,
        },
        { property: "og:title", content: `${name} — Profil Bengkel Resmi PPBMR` },
        {
          property: "og:description",
          content: `Profil dan benefit ${name} anggota resmi PPBMR di Malang Raya.`,
        },
      ],
    };
  },
  component: WorkshopPage,
});

function WorkshopPage() {
  const { slug } = Route.useParams();
  const { session } = useAuth();
  const [copied, setCopied] = useState(false);

  // 1. Query Data Bengkel
  const { data: w, isLoading } = useQuery({
    queryKey: ["workshop", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshops")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  // 2. Query Artikel dari Bengkel Ini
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

  // URL WhatsApp untuk Konsultasi Umum
  const waConsultUrl = useMemo(() => {
    if (!w) return null;
    return buildWhatsAppUrl(w.whatsapp || w.phone, w.name);
  }, [w]);

  // URL WhatsApp Khusus Klaim Promo
  const waPromoUrl = useMemo(() => {
    if (!w) return null;
    const target = w.whatsapp || w.phone;
    if (!target) return null;
    const digits = target.trim().replace(/\D/g, "");
    if (!digits) return null;
    const fullNumber = digits.startsWith("62")
      ? digits
      : digits.startsWith("0")
        ? `62${digits.slice(1)}`
        : digits;
    const message = encodeURIComponent(
      `Halo ${w.name}, saya melihat promo "${w.promo_title || "Promo Spesial"}" di portal PPBMR Malang Raya. Saya ingin klaim promo ini untuk kendaraan saya.`,
    );
    return `https://wa.me/${fullNumber}?text=${message}`;
  }, [w]);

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
        <p className="text-muted-foreground">Memuat profil bengkel resmi PPBMR…</p>
      </div>
    );
  }

  if (!w) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 text-center">
        <ShieldCheck className="mx-auto h-12 w-12 text-muted-foreground/60" />
        <h2 className="mt-4 font-display text-2xl font-black">Bengkel Tidak Ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Profil bengkel yang Anda cari tidak tersedia atau mungkin telah berpindah alamat.
        </p>
        <Button asChild className="mt-6 rounded-xl">
          <Link to="/">Kembali ke Direktori Bengkel</Link>
        </Button>
      </div>
    );
  }

  const hasActivePromo = Boolean(w.promo_title && w.promo_title.trim());

  // Cerita profil utama (menghilangkan duplikasi w.description)
  const profileStory =
    w.profile_article?.trim() || w.organization_profile?.trim() || w.description?.trim() || "";

  return (
    <div className="flex min-h-screen flex-col pb-24 lg:pb-12">
      {/* =========================================================================
          1. HERO SECTION & ACTION BAR
      ========================================================================== */}
      <section className="relative overflow-hidden bg-hero text-primary-foreground">
        <div className="relative mx-auto max-w-6xl px-4 py-10 md:py-14">
          {/* Breadcrumbs */}
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex flex-wrap items-center gap-1.5 text-xs opacity-85"
          >
            <Link to="/" className="hover:text-white hover:underline transition-colors">
              Beranda
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            <Link to="/" className="hover:text-white hover:underline transition-colors">
              Direktori Bengkel
            </Link>
            <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            <span className="font-semibold text-white truncate max-w-[220px] sm:max-w-none">
              {w.name}
            </span>
          </nav>

          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <WorkshopLogo
                name={w.name}
                url={w.logo_url}
                className="h-24 w-24 shrink-0 text-3xl shadow-xl ring-4 ring-white/10 sm:h-28 sm:w-28"
              />

              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-signal px-3 py-1 text-xs font-black uppercase tracking-wider text-signal-foreground">
                    {w.area}
                  </span>
                  <Badge
                    variant="secondary"
                    className="border-white/20 bg-white/10 text-white text-[11px] font-bold backdrop-blur-xs"
                  >
                    <ShieldCheck className="mr-1.5 h-3.5 w-3.5 text-signal-light" /> Anggota Resmi
                    PPBMR
                  </Badge>
                </div>

                <h1 className="font-display text-3xl font-black leading-tight sm:text-4xl md:text-5xl">
                  {w.name}
                </h1>

                <p className="flex items-start gap-1.5 text-sm opacity-90 sm:text-base">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-signal-light" />
                  <span>
                    {w.address}, <span className="font-semibold text-white">{w.area}</span>
                  </span>
                </p>

                {w.hours && (
                  <p className="flex items-center gap-1.5 text-xs opacity-80 sm:text-sm">
                    <Clock className="h-3.5 w-3.5 text-signal-light" />
                    <span>Jam Buka: {w.hours}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Quick Actions di Desktop Hero */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2 md:pt-0">
              {waConsultUrl && (
                <Button
                  asChild
                  size="lg"
                  className="rounded-2xl bg-emerald-600 font-bold text-white shadow-md hover:bg-emerald-500 transition-all"
                >
                  <a href={waConsultUrl} target="_blank" rel="noreferrer">
                    <MessageSquare className="mr-2 h-4 w-4" />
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
                size="lg"
                label="Buka Rute"
              />

              <Button
                type="button"
                variant="outline"
                size="lg"
                onClick={handleShare}
                className="rounded-2xl border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                title="Salin tautan profil bengkel"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                <span className="ml-2 hidden sm:inline">{copied ? "Tersalin!" : "Bagikan"}</span>
              </Button>
            </div>
          </div>
        </div>
        <div className="stripe-signal h-2.5 opacity-95" />
      </section>

      {/* =========================================================================
          2. MAIN CONTENT & SIDEBAR
      ========================================================================== */}
      <main className="mx-auto w-full max-w-6xl px-4 py-8 md:py-10">
        {/* TOP SPOTLIGHT PROMO BANNER (Jika Promo Aktif) */}
        {hasActivePromo && (
          <section className="mb-8 overflow-hidden rounded-3xl border border-signal/30 bg-gradient-to-r from-signal/15 via-signal/10 to-transparent p-6 shadow-card">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-1 text-xs font-black uppercase tracking-wider text-signal-foreground shadow-xs">
                  <Tag className="h-3.5 w-3.5" /> Promo Spesial Hari Ini
                </div>
                <h2 className="font-display text-2xl font-black text-foreground sm:text-3xl">
                  {w.promo_title || "Promo Spesial Pelanggan"}
                </h2>
                {w.promo_text && (
                  <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {w.promo_text}
                  </p>
                )}
              </div>

              {waPromoUrl && (
                <Button
                  asChild
                  size="lg"
                  className="shrink-0 rounded-2xl bg-signal font-bold text-signal-foreground shadow-md hover:bg-signal/90"
                >
                  <a href={waPromoUrl} target="_blank" rel="noreferrer">
                    <MessageSquare className="mr-2 h-4 w-4" /> Klaim Promo via WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </section>
        )}

        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          {/* ==================== KOLOM KIRI (KONTEN UTAMA) ==================== */}
          <div className="space-y-8">
            {/* KARTU 1: LAYANAN & SPESIALISASI */}
            {w.services && w.services.length > 0 && (
              <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Wrench className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary sm:text-2xl">
                      Layanan & Spesialisasi
                    </h2>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      Keahlian teknis dan layanan pengerjaan yang tersedia di {w.name}.
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 sm:gap-2.5">
                  {w.services.map((s) => (
                    <span
                      key={s}
                      className="rounded-xl border border-secondary bg-secondary/80 px-3.5 py-1.5 text-xs font-semibold text-secondary-foreground sm:text-sm transition-colors hover:bg-secondary"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* KARTU 2: JAMINAN KUALITAS & BENEFIT */}
            {w.benefits && w.benefits.length > 0 && (
              <section className="rounded-3xl border-2 border-signal/25 bg-card p-6 sm:p-8 shadow-card">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-signal/15 text-signal">
                    <CheckCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary sm:text-2xl">
                      Keunggulan & <span className="text-signal">Benefit Bengkel</span>
                    </h2>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      Standar mutu pelayanan resmi paguyuban PPBMR bagi kenyamanan Anda.
                    </p>
                  </div>
                </div>

                <ul className="mt-6 grid gap-3.5 sm:grid-cols-2">
                  {w.benefits.map((b) => (
                    <li
                      key={b}
                      className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-muted/30 p-3 text-sm font-medium text-foreground"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-signal" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* KARTU 3: TENTANG BENGKEL & CERITA PROFIL */}
            {profileStory && (
              <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-2xs">
                <div className="flex items-center gap-2.5 border-b pb-4">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary sm:text-2xl">
                      Tentang {w.name}
                    </h2>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      Profil organisasi, sejarah pendirian, dan komitmen layanan.
                    </p>
                  </div>
                </div>

                {/* Deskripsi ringkas pembuka jika ada deskripsi khusus */}
                {w.description && w.profile_article && w.description !== w.profile_article && (
                  <p className="mt-5 text-base font-medium leading-relaxed text-foreground/90">
                    {w.description}
                  </p>
                )}

                {/* Render Markdown Cerita Profil */}
                <div className="mt-5 text-foreground leading-relaxed">
                  <MarkdownView content={profileStory} />
                </div>
              </section>
            )}

            {/* KARTU 4: ARTIKEL DARI BENGKEL INI */}
            <section className="rounded-3xl border bg-card p-6 sm:p-8 shadow-2xs">
              <div className="flex items-center justify-between border-b pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-primary sm:text-2xl">
                      Artikel & Tips dari {w.name}
                    </h2>
                    <p className="text-xs text-muted-foreground sm:text-sm">
                      Edukasi dan panduan perawatan kendaraan oleh teknisi bengkel ini.
                    </p>
                  </div>
                </div>

                {articles.length > 0 && (
                  <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                    <Link to="/artikel">
                      Semua Artikel <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </Button>
                )}
              </div>

              {articles.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed p-8 text-center text-muted-foreground">
                  <FileText className="mx-auto h-8 w-8 opacity-40" />
                  <p className="mt-2 text-sm">
                    Belum ada artikel yang dipublikasikan oleh bengkel ini.
                  </p>
                </div>
              ) : (
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {articles.map((a) => {
                    const cleanExcerpt = stripMarkdownExcerpt(a.content, 95);
                    const categoryName = a.article_categories?.name;

                    return (
                      <article
                        key={a.id}
                        className="group flex flex-col justify-between overflow-hidden rounded-2xl border bg-card p-4 transition-all hover:border-primary/50 hover:shadow-card"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span>{formatDate(a.published_at)}</span>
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

                          <h3 className="mt-2.5 font-display text-base font-bold text-foreground transition-colors group-hover:text-primary">
                            <Link to="/artikel/$id" params={{ id: a.id }}>
                              {a.title}
                            </Link>
                          </h3>

                          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground line-clamp-2">
                            {cleanExcerpt}
                          </p>
                        </div>

                        <div className="mt-4 border-t pt-2.5 text-right">
                          <Link
                            to="/artikel/$id"
                            params={{ id: a.id }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-primary group-hover:text-signal"
                          >
                            Baca Selengkapnya <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* ==================== KOLOM KANAN (DESKTOP STICKY SIDEBAR) ==================== */}
          <aside className="space-y-6 lg:sticky lg:top-24 lg:h-fit">
            {/* Peta Google Maps */}
            <div className="overflow-hidden rounded-3xl border bg-card shadow-card">
              <iframe
                title={`Peta Lokasi ${w.name}`}
                src={embedUrl(w.lat, w.lng, 16, w.name)}
                className="h-72 w-full border-0 sm:h-80"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="border-t bg-primary-deep p-4 text-primary-foreground">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-signal-light flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" /> Titik Lokasi Bengkel
                    </p>
                    <p className="mt-1 truncate text-xs opacity-85">{w.address}</p>
                  </div>
                  <DirectionsMenu
                    lat={w.lat}
                    lng={w.lng}
                    name={w.name}
                    address={w.address}
                    mapsUrl={w.maps_url ?? undefined}
                    size="sm"
                  />
                </div>
              </div>
            </div>

            {/* Kartu Informasi Kontak & Operasional */}
            <div className="rounded-3xl border bg-card p-6 shadow-2xs space-y-4">
              <h3 className="font-display text-base font-bold text-primary">
                Kontak & Operasional
              </h3>

              <div className="space-y-3 text-sm">
                {w.phone && (
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Telepon / Kontak</div>
                      <a
                        href={`tel:${w.phone}`}
                        className="font-semibold text-foreground hover:text-primary transition-colors"
                      >
                        {w.phone}
                      </a>
                    </div>
                  </div>
                )}

                {w.hours && (
                  <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Clock className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground">Jam Buka</div>
                      <div className="font-semibold text-foreground">{w.hours}</div>
                    </div>
                  </div>
                )}
              </div>

              {waConsultUrl && (
                <Button
                  asChild
                  className="w-full rounded-2xl bg-emerald-600 font-bold text-white shadow-sm hover:bg-emerald-500 transition-all"
                >
                  <a href={waConsultUrl} target="_blank" rel="noreferrer">
                    <MessageSquare className="mr-2 h-4 w-4" /> Hubungi via WhatsApp
                  </a>
                </Button>
              )}
            </div>

            {/* Kartu Media Sosial */}
            <div className="rounded-3xl border bg-card p-6 shadow-2xs">
              <h3 className="font-display text-base font-bold text-primary mb-3">
                Saluran Media Sosial
              </h3>
              <SocialLinks w={w} />
            </div>
          </aside>
        </div>
      </main>

      {/* =========================================================================
          3. MOBILE STICKY BOTTOM ACTION BAR (< 1024px)
      ========================================================================== */}
      <nav
        aria-label="Aksi Cepat Mobile"
        className="fixed bottom-0 inset-x-0 z-30 border-t border-border bg-background/95 p-3 shadow-2xl backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-md items-center gap-2.5">
          {waConsultUrl && (
            <Button
              asChild
              className="flex-1 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-sm text-xs sm:text-sm h-11"
            >
              <a href={waConsultUrl} target="_blank" rel="noreferrer">
                <MessageSquare className="mr-1.5 h-4 w-4" /> Chat WhatsApp
              </a>
            </Button>
          )}

          <div className="flex-1">
            <DirectionsMenu
              lat={w.lat}
              lng={w.lng}
              name={w.name}
              address={w.address}
              mapsUrl={w.maps_url ?? undefined}
              label="Petunjuk Arah"
              size="default"
              className="w-full"
            />
          </div>
        </div>
      </nav>
    </div>
  );
}
