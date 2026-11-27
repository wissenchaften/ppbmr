import { Link } from "@tanstack/react-router";
import {
  MapPin,
  Clock,
  Tag,
  MessageSquare,
  ChevronRight,
  LocateFixed,
  Map,
  ExternalLink,
  CheckCircle2,
  FileText,
} from "lucide-react";
import { WorkshopLogo } from "@/components/WorkshopLogo";
import { DirectionsMenu } from "@/components/DirectionsMenu";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { buildWhatsAppUrl, formatDistance, parseWorkshopOpenStatus } from "@/lib/index-helpers";
import { getSafeGoogleMapsUrl } from "@/lib/maps";

export interface DirectoryWorkshopItem {
  id: string;
  slug: string;
  name: string;
  address: string;
  area: string;
  phone: string | null;
  whatsapp: string | null;
  hours: string | null;
  services: string[];
  benefits?: string[];
  description?: string | null;
  logo_url: string | null;
  maps_url: string | null;
  lat: number;
  lng: number;
  promo_title: string | null;
  promo_text: string | null;
  distance: number | null;
  published_article_count?: number;
}

interface WorkshopCardProps {
  workshop: DirectoryWorkshopItem;
  isSelected: boolean;
  isTopNearest: boolean;
  onSelectMap: (id: string) => void;
  onOpenMapModal?: (id: string) => void;
}

/**
 * Kartu ringkas bengkel pada direktori utama:
 * - Di desktop (lg+): klik kartu memilih bengkel pada panel peta di kanan, dengan CTA WhatsApp & Profil Lengkap.
 * - Di tablet (sm–md) & mobile (<sm): grid 2 kolom di tablet, tombol Lihat Peta membuka dialog peta,
 *   serta tetap menyediakan Petunjuk Arah, Chat WhatsApp, dan Profil Lengkap.
 */
export function WorkshopCard({
  workshop: w,
  isSelected,
  isTopNearest,
  onSelectMap,
  onOpenMapModal,
}: WorkshopCardProps) {
  const waUrl = buildWhatsAppUrl(w.whatsapp || w.phone, w.name);
  const hasPromo = Boolean(w.promo_title && w.promo_title.trim());
  const googleReviewsUrl = getSafeGoogleMapsUrl(w.maps_url);
  const openStatus = parseWorkshopOpenStatus(w.hours);
  const tagline = w.description?.trim() || "";
  const benefits = Array.isArray(w.benefits) ? w.benefits.filter(Boolean) : [];
  const articleCount = w.published_article_count ?? 0;

  const handleCardMapTrigger = () => {
    onSelectMap(w.id);
    if (onOpenMapModal && typeof window !== "undefined" && window.innerWidth < 1024) {
      onOpenMapModal(w.id);
    }
  };

  return (
    <li
      className={`group relative flex h-full flex-col rounded-2xl border bg-card p-4 sm:p-4 lg:p-5 transition-colors ${
        isSelected
          ? "border-primary bg-primary/[0.025] ring-2 ring-primary/20 shadow-card"
          : "hover:border-primary/40 hover:shadow-2xs"
      }`}
    >
      {/* Tombol stretched untuk memilih bengkel di panel peta desktop (lg+) */}
      <button
        type="button"
        onClick={handleCardMapTrigger}
        aria-pressed={isSelected}
        aria-label={`Tampilkan ${w.name} di peta`}
        className="hidden lg:block absolute inset-0 z-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      />

      {/* Strip Promo 1 Baris Ringkas */}
      {hasPromo && (
        <div className="relative z-10 mb-3 flex items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-900 pointer-events-none">
          <Tag className="h-3.5 w-3.5 shrink-0 text-orange-700" aria-hidden="true" />
          <span className="truncate">Promo: {w.promo_title}</span>
        </div>
      )}

      {/* Baris Utama: Logo + Identitas Pindai Cepat */}
      <div className="flex flex-1 items-start gap-3">
        <WorkshopLogo
          name={w.name}
          url={w.logo_url}
          className="h-12 w-12 shrink-0 text-sm lg:h-14 lg:w-14 lg:text-base"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="min-w-0 font-display text-base sm:text-lg font-black leading-snug text-primary break-words">
              <Link
                to="/bengkel/$slug"
                params={{ slug: w.slug }}
                className="relative z-10 rounded-sm transition-colors hover:text-orange-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {w.name}
              </Link>
            </h3>

            {/* Status tunggal ringkas (jarak / terdekat / aktif di peta) */}
            <div className="flex shrink-0 flex-col items-end gap-1">
              {typeof w.distance === "number" ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    isTopNearest
                      ? "bg-emerald-700 text-white"
                      : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  <LocateFixed className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {isTopNearest
                    ? `#1 Terdekat · ${formatDistance(w.distance)}`
                    : formatDistance(w.distance)}
                </span>
              ) : (
                isTopNearest && (
                  <span className="inline-flex items-center rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    #1 Terdekat
                  </span>
                )
              )}

              {isSelected && (
                <span className="hidden lg:inline-flex items-center rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                  Aktif di Peta
                </span>
              )}
            </div>
          </div>

          {tagline && (
            <p className="mt-1 text-xs sm:text-[13px] font-medium text-foreground/85 line-clamp-2 break-words">
              {tagline}
            </p>
          )}

          <p className="mt-1.5 flex items-start gap-1.5 text-xs sm:text-sm text-muted-foreground leading-snug">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" aria-hidden="true" />
            <span className="min-w-0 line-clamp-2 break-words">
              {w.address}, <span className="font-semibold text-foreground">{w.area}</span>
            </span>
          </p>

          {(w.hours || openStatus || googleReviewsUrl || articleCount > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
              {openStatus && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                    openStatus.isOpen
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-border bg-muted text-muted-foreground"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 rounded-full ${
                      openStatus.isOpen ? "bg-emerald-600" : "bg-muted-foreground/70"
                    }`}
                  />
                  {openStatus.label}
                </span>
              )}
              {w.hours && (
                <p className="inline-flex items-center gap-1.5 text-xs text-foreground/80">
                  <Clock
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <span className="truncate">{w.hours}</span>
                </p>
              )}
              {googleReviewsUrl && (
                <a
                  href={googleReviewsUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Ulasan Google Maps ${w.name}`}
                  className="relative z-10 inline-flex min-h-11 lg:min-h-8 items-center gap-1 rounded-full border border-border bg-muted/70 px-3 lg:px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <ExternalLink className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
                  <span>Ulasan Google Maps</span>
                </a>
              )}
              {articleCount > 0 && (
                <Link
                  to="/bengkel/$slug"
                  params={{ slug: w.slug }}
                  hash="artikel-bengkel"
                  className="relative z-10 inline-flex min-h-11 lg:min-h-8 items-center gap-1 rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{articleCount} Artikel Tips</span>
                </Link>
              )}
            </div>
          )}

          {/* Maksimal 3 tag layanan agar kartu mudah dipindai */}
          {w.services.length > 0 && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {w.services.slice(0, 3).map((service) => (
                <span
                  key={service}
                  className="inline-flex rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground"
                >
                  {service}
                </span>
              ))}
              {w.services.length > 3 && (
                <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  +{w.services.length - 3} layanan lain
                </span>
              )}
            </div>
          )}

          {/* Sorotan Keunggulan / Benefit Bengkel (maks 3 poin nilai jual) */}
          {benefits.length > 0 && (
            <ul
              aria-label={`Keunggulan ${w.name}`}
              className="mt-2 flex flex-wrap items-center gap-1.5"
            >
              {benefits.slice(0, 3).map((benefit) => (
                <li
                  key={benefit}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-200/80 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-900"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>{benefit}</span>
                </li>
              ))}
              {benefits.length > 3 && (
                <li className="inline-flex rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  +{benefits.length - 3} keunggulan
                </li>
              )}
            </ul>
          )}
        </div>
      </div>

      {/* Bar Tombol Aksi */}
      <div className="relative z-10 mt-3.5 border-t pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Petunjuk Arah tampil di kartu hanya saat panel peta samping tidak tampil (<lg) */}
            <div className="lg:hidden">
              <DirectionsMenu
                workshopId={w.id}
                lat={w.lat}
                lng={w.lng}
                name={w.name}
                address={w.address}
                mapsUrl={w.maps_url ?? undefined}
                label="Rute"
                size="sm"
                variant="signal"
                stopPropagation
                menuAlign="left"
              />
            </div>

            {waUrl && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-auto min-h-11 sm:min-h-9 rounded-xl border-emerald-700/30 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900"
              >
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Chat WhatsApp ${w.name}`}
                  onClick={() => trackEvent({ eventType: "whatsapp_click", workshopId: w.id })}
                >
                  <MessageSquare
                    className="mr-1.5 h-3.5 w-3.5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <span>WhatsApp</span>
                </a>
              </Button>
            )}

            {onOpenMapModal && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenMapModal(w.id)}
                aria-label={`Peta lokasi ${w.name}`}
                className="lg:hidden h-auto min-h-11 sm:min-h-9 rounded-xl px-2.5 text-xs font-semibold text-foreground"
              >
                <Map className="mr-1.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span>Peta</span>
              </Button>
            )}
          </div>

          <Link
            to="/bengkel/$slug"
            params={{ slug: w.slug }}
            className="ml-auto inline-flex min-h-11 sm:min-h-9 items-center gap-1 rounded-xl px-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary/5 hover:text-orange-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span>Profil Lengkap</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </li>
  );
}
