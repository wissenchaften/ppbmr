import { useEffect, useRef, useState } from "react";
import { Navigation, LocateFixed, MapPin, Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { directionsUrl } from "@/lib/maps";
import { trackEvent } from "@/lib/analytics";
import { toast } from "sonner";

type Props = {
  workshopId?: string | undefined;
  lat: number;
  lng: number;
  name?: string | undefined;
  address?: string | undefined;
  mapsUrl?: string | undefined;
  label?: string | undefined;
  size?: "sm" | "default" | "lg" | undefined;
  variant?: "signal" | "default" | "outline" | undefined;
  className?: string | undefined;
  stopPropagation?: boolean | undefined;
  menuPlacement?: "bottom" | "top" | undefined;
  menuAlign?: "left" | "right" | "responsive" | undefined;
};

/** Tombol petunjuk arah: pengunjung memilih titik awal - lokasi saat ini (izin lokasi) atau tentukan sendiri di Google Maps. */
export function DirectionsMenu({
  workshopId,
  lat,
  lng,
  name,
  address,
  mapsUrl,
  label = "Petunjuk arah",
  size = "sm",
  variant = "signal",
  className,
  stopPropagation,
  menuPlacement = "bottom",
  menuAlign = "responsive",
}: Props) {
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const openDirections = (origin?: { lat: number; lng: number }) => {
    trackEvent({ eventType: "directions_click", workshopId });
    const destinationName = name ? (address ? `${name}, ${address}` : name) : undefined;
    window.open(directionsUrl(lat, lng, { origin, destinationName }), "_blank", "noreferrer");
    setOpen(false);
  };

  const fromMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Peramban tidak mendukung lokasi. Pilih titik awal sendiri di Google Maps.");
      openDirections();
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        openDirections({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error("Izin lokasi tidak diberikan. Silakan tentukan titik awal sendiri.");
        openDirections();
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div
      ref={ref}
      className={`relative ${className ?? ""}`}
      onClick={stopPropagation ? (e) => e.stopPropagation() : undefined}
    >
      <Button
        type="button"
        size={size}
        variant={variant}
        onClick={() => setOpen((v) => !v)}
        disabled={locating}
        aria-expanded={open}
        aria-haspopup="menu"
        className={
          className?.includes("w-full")
            ? "w-full min-h-11 rounded-xl px-2.5 sm:px-3 text-xs font-bold"
            : "min-h-11 sm:min-h-9 rounded-xl"
        }
      >
        {locating ? (
          <Loader2 className="animate-spin shrink-0" aria-hidden="true" />
        ) : (
          <Navigation className="shrink-0" aria-hidden="true" />
        )}{" "}
        <span className="truncate">{label}</span>
      </Button>
      {open && (
        <div
          role="menu"
          className={`absolute z-50 w-64 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-card ${
            menuAlign === "right"
              ? "right-0"
              : menuAlign === "left"
                ? "left-0"
                : "left-0 sm:left-auto sm:right-0"
          } ${menuPlacement === "top" ? "bottom-full mb-1" : "mt-1"}`}
        >
          <button
            type="button"
            onClick={fromMyLocation}
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-medium hover:bg-secondary"
          >
            <LocateFixed className="h-4 w-4 shrink-0 text-signal" />
            Dari lokasi saya saat ini
          </button>
          <button
            type="button"
            onClick={() => openDirections()}
            className="flex w-full items-center gap-2 border-t px-4 py-3 text-left text-sm font-medium hover:bg-secondary"
          >
            <MapPin className="h-4 w-4 shrink-0 text-primary" />
            Tentukan titik awal sendiri
          </button>
          {mapsUrl && (
            <button
              type="button"
              onClick={() => {
                trackEvent({ eventType: "directions_click", workshopId });
                window.open(mapsUrl, "_blank", "noreferrer");
                setOpen(false);
              }}
              className="flex w-full items-center gap-2 border-t px-4 py-3 text-left text-sm font-bold text-primary hover:bg-secondary"
            >
              <ExternalLink className="h-4 w-4 shrink-0 text-primary" />
              Buka Profil Bisnis di Maps
            </button>
          )}
        </div>
      )}
    </div>
  );
}
