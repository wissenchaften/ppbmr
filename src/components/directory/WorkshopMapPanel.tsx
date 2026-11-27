import { Link } from "@tanstack/react-router";
import {
  MapPin,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Phone,
  Clock,
  Tag,
  MessageSquare,
  ExternalLink,
  CheckCircle2,
} from "lucide-react";
import { embedUrl, getSafeGoogleMapsUrl } from "@/lib/maps";
import { DirectionsMenu } from "@/components/DirectionsMenu";
import { Button } from "@/components/ui/button";
import { trackEvent } from "@/lib/analytics";
import { buildWhatsAppUrl, formatDistance, parseWorkshopOpenStatus } from "@/lib/index-helpers";
import type { DirectoryWorkshopItem } from "./WorkshopCard";

interface WorkshopMapPanelProps {
  selected: DirectoryWorkshopItem;
  selectedIndex: number;
  totalCount: number;
  onSelectPrevious: () => void;
  onSelectNext: () => void;
  variant?: "sidebar" | "modal";
}

/**
 * Panel peta & detail lokasi bengkel terpilih:
 * - Memusatkan tombol Petunjuk Arah (signal), nomor telepon, jam buka, dan promo detail
 *   sehingga kartu di daftar sebelah kiri tetap ringkas tanpa tombol ganda.
 * - Mendukung navigasi berurutan (Sebelumnya / Berikutnya) baik di sidebar desktop maupun modal tablet/mobile.
 */
export function WorkshopMapPanel({
  selected,
  selectedIndex,
  totalCount,
  onSelectPrevious,
  onSelectNext,
  variant = "sidebar",
}: WorkshopMapPanelProps) {
  const hasPrev = selectedIndex > 0;
  const hasNext = selectedIndex >= 0 && selectedIndex < totalCount - 1;
  const telHref = selected.phone ? `tel:${selected.phone.replace(/[^+\d]/g, "")}` : null;
  const waUrl = buildWhatsAppUrl(selected.whatsapp || selected.phone, selected.name);
  const hasPromo = Boolean(selected.promo_title && selected.promo_title.trim());
  const googleReviewsUrl = getSafeGoogleMapsUrl(selected.maps_url);
  const openStatus = parseWorkshopOpenStatus(selected.hours);
  const tagline = selected.description?.trim() || "";
  const benefits = Array.isArray(selected.benefits) ? selected.benefits.filter(Boolean) : [];

  const content = (
    <div
      className={`flex flex-col bg-card ${
        variant === "sidebar"
          ? "max-h-[calc(100dvh-7rem)] rounded-2xl border shadow-card"
          : "max-h-[calc(100dvh-8.5rem)] rounded-xl border"
      }`}
    >
      <div
        className={`relative shrink-0 overflow-hidden bg-muted ${
          variant === "sidebar" ? "rounded-t-2xl" : "rounded-t-xl"
        }`}
      >
        <iframe
          key={selected.id}
          title={`Peta Lokasi ${selected.name}`}
          src={embedUrl(selected.lat, selected.lng, 15, selected.name)}
          className={`w-full border-0 ${variant === "modal" ? "h-44 sm:h-60" : "h-56 xl:h-68"}`}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      <div
        className={`flex min-h-0 flex-1 flex-col border-t bg-primary-deep text-primary-foreground ${
          variant === "sidebar" ? "rounded-b-2xl" : "rounded-b-xl"
        }`}
      >
        {/* Header posisi & navigasi antar bengkel (tetap tersemat) */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 px-4 pt-3.5 pb-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs font-semibold text-white/90">
            <MapPin className="h-3.5 w-3.5 text-signal shrink-0" aria-hidden="true" />
            <span>
              Bengkel {selectedIndex + 1} dari {totalCount}
            </span>
            {typeof selected.distance === "number" && (
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-bold text-white">
                {formatDistance(selected.distance)}
              </span>
            )}
          </div>

          {totalCount > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!hasPrev}
                onClick={onSelectPrevious}
                aria-label="Bengkel sebelumnya di peta"
                className="h-auto min-h-10 sm:min-h-8 rounded-lg border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="ml-0.5">Sebelumnya</span>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!hasNext}
                onClick={onSelectNext}
                aria-label="Bengkel berikutnya di peta"
                className="h-auto min-h-10 sm:min-h-8 rounded-lg border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 hover:text-white disabled:opacity-40"
              >
                <span className="mr-0.5">Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>

        {/* Info Detail Bengkel Terpilih (dapat di-scroll internal bila konten panjang) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3 space-y-2">
          <h3 className="font-display text-base font-extrabold leading-snug text-white sm:text-lg break-words">
            {selected.name}
          </h3>
          {tagline && (
            <p className="text-xs font-medium text-white/90 line-clamp-2 break-words">{tagline}</p>
          )}
          <p className="text-xs leading-relaxed text-white/85 line-clamp-2 break-words">
            {selected.address}, {selected.area}
          </p>

          {(selected.phone || selected.hours || openStatus) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-0.5 text-xs text-white/90">
              {openStatus && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    openStatus.isOpen
                      ? "bg-emerald-500/25 text-emerald-100 border border-emerald-400/35"
                      : "bg-white/10 text-white/85 border border-white/20"
                  }`}
                >
                  {openStatus.label}
                </span>
              )}
              {selected.phone && telHref && (
                <a
                  href={telHref}
                  className="inline-flex items-center gap-1.5 font-semibold text-white hover:underline break-all"
                >
                  <Phone className="h-3.5 w-3.5 shrink-0 text-signal" aria-hidden="true" />
                  <span>{selected.phone}</span>
                </a>
              )}
              {selected.hours && (
                <span className="inline-flex min-w-0 items-center gap-1.5 text-white/80">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="line-clamp-1 break-words">{selected.hours}</span>
                </span>
              )}
            </div>
          )}

          {benefits.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {benefits.slice(0, 3).map((benefit) => (
                <span
                  key={benefit}
                  className="inline-flex max-w-full items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/95"
                >
                  <CheckCircle2 className="h-3 w-3 shrink-0 text-orange-300" aria-hidden="true" />
                  <span className="truncate">{benefit}</span>
                </span>
              ))}
              {benefits.length > 3 && (
                <span className="inline-flex items-center rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[11px] font-medium text-white/80">
                  +{benefits.length - 3} keunggulan
                </span>
              )}
            </div>
          )}

          {googleReviewsUrl && (
            <div>
              <a
                href={googleReviewsUrl}
                target="_blank"
                rel="noreferrer"
                aria-label={`Ulasan Google Maps ${selected.name}`}
                className="inline-flex min-h-11 lg:min-h-8 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ExternalLink className="h-3 w-3 shrink-0 text-orange-300" aria-hidden="true" />
                <span>Ulasan Google Maps</span>
              </a>
            </div>
          )}

          {hasPromo && (
            <div className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs text-white">
              <div className="flex items-start gap-1.5 font-bold">
                <Tag className="mt-0.5 h-3.5 w-3.5 shrink-0 text-signal" aria-hidden="true" />
                <span className="line-clamp-2 break-words">{selected.promo_title}</span>
              </div>
              {selected.promo_text && (
                <p className="mt-0.5 text-[11px] text-white/80 line-clamp-2 break-words">
                  {selected.promo_text}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Aksi Utama Lokasi & Kontak (tetap tersemat di bawah) */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <DirectionsMenu
              workshopId={selected.id}
              lat={selected.lat}
              lng={selected.lng}
              name={selected.name}
              address={selected.address}
              mapsUrl={selected.maps_url ?? undefined}
              label="Petunjuk Arah"
              size="sm"
              variant="signal"
              menuPlacement="top"
              menuAlign="left"
            />

            {variant === "modal" && waUrl && (
              <Button
                asChild
                size="sm"
                variant="outline"
                className="h-auto min-h-11 sm:min-h-9 rounded-xl border-white/25 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 hover:text-white"
              >
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() =>
                    trackEvent({ eventType: "whatsapp_click", workshopId: selected.id })
                  }
                >
                  <MessageSquare className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  WhatsApp
                </a>
              </Button>
            )}
          </div>

          <Link
            to="/bengkel/$slug"
            params={{ slug: selected.slug }}
            className="ml-auto inline-flex min-h-11 sm:min-h-9 items-center gap-1 text-xs font-bold text-white hover:underline"
          >
            <span>Buka Halaman Profil</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );

  if (variant === "modal") {
    return content;
  }

  return (
    <aside className="lg:sticky lg:top-24 lg:h-fit" aria-label="Peta lokasi bengkel terpilih">
      {content}
    </aside>
  );
}
