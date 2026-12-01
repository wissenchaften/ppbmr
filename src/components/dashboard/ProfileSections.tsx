import { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Megaphone,
  MessageCircle,
  Phone,
  Share2,
  ShieldCheck,
  Sparkles,
  Tag,
} from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import { businessMapsUrl } from "@/lib/maps";
import { getFieldError } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ChipInput } from "@/components/ChipInput";
import { MarkdownEditor } from "@/components/MarkdownEditor";
import { WorkshopLogoUploader } from "@/components/WorkshopLogoUploader";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  AREAS,
  HOURS_PRESETS,
  POPULAR_BENEFITS,
  POPULAR_SERVICES,
  PROMO_PRESETS,
  PROMO_VALIDITY_CHIPS,
  STORY_TEMPLATES,
  WRITING_TIPS,
  cleanPhoneToWhatsapp,
  getFacebookHandle,
  getInstagramHandle,
  getPhoneDisplay,
  getTikTokHandle,
  getYouTubeHandle,
  type ProfileSection,
  type WorkshopFormState,
} from "./constants";

interface ProfileSectionsProps {
  section: ProfileSection;
  workshop: Tables<"workshops">;
  userId: string;
  form: WorkshopFormState;
  onChangeForm: (updater: (prev: WorkshopFormState) => WorkshopFormState) => void;
  isPromoActive: boolean;
  onChangePromoActive: (active: boolean) => void;
  isSaving: boolean;
  parsedPoint: { lat: number; lng: number } | null;
  resolvedUrl: string;
  detectedBusinessName: string | null;
  resolvingMaps: boolean;
  fillingAi: boolean;
  fieldErrors?: Record<string, string | undefined>;
  onClearFieldError?: (field: string) => void;
  onResolveMaps: (urlOverride?: string) => Promise<void>;
  onAutofill: (mode: "empty-only" | "overwrite") => Promise<void>;
}

export function ProfileSections({
  section,
  workshop,
  userId,
  form,
  onChangeForm,
  isPromoActive,
  onChangePromoActive,
  isSaving,
  parsedPoint,
  resolvedUrl,
  detectedBusinessName,
  resolvingMaps,
  fillingAi,
  fieldErrors,
  onClearFieldError,
  onResolveMaps,
  onAutofill,
}: ProfileSectionsProps) {
  const [showStoryHelper, setShowStoryHelper] = useState(false);
  const [pendingTemplate, setPendingTemplate] = useState<(typeof STORY_TEMPLATES)[number] | null>(
    null,
  );
  const [isTemplateDialogOpen, setIsTemplateDialogOpen] = useState(false);
  const [isAutofillDialogOpen, setIsAutofillDialogOpen] = useState(false);
  const [copiedWaMessage, setCopiedWaMessage] = useState(false);

  const setField = <K extends keyof WorkshopFormState>(key: K, value: WorkshopFormState[K]) => {
    onClearFieldError?.(key);
    if (key === "maps_url") onClearFieldError?.("mapsUrl");
    onChangeForm((prev) => ({ ...prev, [key]: value }));
  };

  const hasExistingProfileData = Boolean(
    form.name.trim() ||
    form.address.trim() ||
    form.phone.trim() ||
    form.hours.trim() ||
    form.services.length > 0 ||
    form.benefits.length > 0 ||
    form.description.trim() ||
    form.profile_article.trim(),
  );

  const handleRequestAutofill = () => {
    if (!form.maps_url.trim()) return;
    if (hasExistingProfileData) {
      setIsAutofillDialogOpen(true);
    } else {
      void onAutofill("overwrite");
    }
  };

  const handleApplyPromoPreset = (preset: (typeof PROMO_PRESETS)[number]) => {
    onChangeForm((prev) => ({
      ...prev,
      promo_title: preset.title,
      promo_text: preset.text,
    }));
    toast.success(`Template promo "${preset.name}" diterapkan.`);
  };

  const handleAddValidity = (chipText: string) => {
    const current = form.promo_text.trim();
    if (current.includes(chipText)) {
      toast.info("Ketentuan ini sudah tercantum di detail promo.");
      return;
    }
    const nextText = current ? `${current}\n• Ketentuan: ${chipText}` : `• Ketentuan: ${chipText}`;
    setField("promo_text", nextText);
    toast.success("Ketentuan masa berlaku ditambahkan.");
  };

  const handleSelectTemplate = (tpl: (typeof STORY_TEMPLATES)[number]) => {
    if (form.profile_article.trim()) {
      setPendingTemplate(tpl);
      setIsTemplateDialogOpen(true);
    } else {
      setField("profile_article", tpl.content);
      setShowStoryHelper(false);
      toast.success(`Template "${tpl.title}" diterapkan.`);
    }
  };

  const handleApplyPendingTemplate = (mode: "replace" | "append") => {
    if (!pendingTemplate) return;
    if (mode === "replace") {
      setField("profile_article", pendingTemplate.content);
      toast.success("Template menggantikan isi cerita sebelumnya.");
    } else {
      onChangeForm((prev) => ({
        ...prev,
        profile_article: prev.profile_article
          ? `${prev.profile_article}\n\n${pendingTemplate.content}`
          : pendingTemplate.content,
      }));
      toast.success("Template disisipkan di bawah tulisan saat ini.");
    }
    setIsTemplateDialogOpen(false);
    setPendingTemplate(null);
    setShowStoryHelper(false);
  };

  const simulatedWaText = `Halo ${form.name.trim() || workshop.name}, saya tertarik dengan promo "${form.promo_title.trim() || "Promo Spesial Hari Ini"}" yang ada di website PPBMR. Apakah kuotanya masih tersedia untuk booking servis?`;

  const handleCopyWaSimulation = () => {
    navigator.clipboard.writeText(simulatedWaText);
    setCopiedWaMessage(true);
    toast.success("Contoh pesan WhatsApp disalin.");
    setTimeout(() => setCopiedWaMessage(false), 2000);
  };

  const rawWaNumber = getPhoneDisplay(form.whatsapp);
  const waTestLink = cleanPhoneToWhatsapp(form.whatsapp);
  const wasPromoSavedActive = Boolean(workshop.promo_title || workshop.promo_text);

  if (section === "identity") {
    return (
      <div className="space-y-4 sm:space-y-6">
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-start sm:items-center gap-2.5 border-b pb-3.5">
            <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
              <Building2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                Identitas & Alamat Bengkel
              </h2>
              <p className="text-xs text-muted-foreground">
                Nama resmi, wilayah operasional, alamat lengkap, dan logo bengkel Anda.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="ws-name" className="mb-1.5 block text-xs font-bold">
                Nama Bengkel
              </Label>
              <Input
                id="ws-name"
                value={form.name}
                aria-invalid={Boolean(fieldErrors?.["name"])}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="Nama resmi bengkel Anda"
                className="min-h-11"
              />
              <FieldError message={fieldErrors?.["name"]} />
            </div>

            <div>
              <Label htmlFor="ws-area" className="mb-1.5 block text-xs font-bold">
                Wilayah Operasional
              </Label>
              <select
                id="ws-area"
                value={form.area}
                aria-invalid={Boolean(fieldErrors?.["area"])}
                onChange={(e) => setField("area", e.target.value)}
                className="flex min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {AREAS.map((areaOption) => (
                  <option key={areaOption} value={areaOption}>
                    {areaOption}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors?.["area"]} />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="ws-address" className="mb-1.5 block text-xs font-bold">
                Alamat Lengkap
              </Label>
              <Input
                id="ws-address"
                value={form.address}
                aria-invalid={Boolean(fieldErrors?.["address"])}
                onChange={(e) => setField("address", e.target.value)}
                placeholder="Contoh: Jl. Soekarno Hatta No. 12, Lowokwaru, Kota Malang"
                className="min-h-11"
              />
              <FieldError message={fieldErrors?.["address"]} />
            </div>

            <div className="sm:col-span-2 pt-1">
              <Label className="mb-1.5 block text-xs font-bold">Logo Bengkel</Label>
              <WorkshopLogoUploader
                value={form.logo_url}
                onChange={(url) => setField("logo_url", url)}
                workshopId={workshop.id}
                userId={userId}
                workshopName={form.name || workshop.name}
                disabled={isSaving}
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-start sm:items-center gap-2.5 border-b pb-3.5">
            <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                Titik Lokasi Google Maps
              </h2>
              <p className="text-xs text-muted-foreground">
                Tempel tautan Google Maps bengkel agar tombol petunjuk arah pelanggan akurat.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <Label htmlFor="ws-maps" className="block text-xs font-bold">
              Link Google Maps / Google Bisnisku
            </Label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                id="ws-maps"
                placeholder="https://maps.app.goo.gl/... atau link tempat Google Maps"
                value={form.maps_url}
                aria-invalid={Boolean(fieldErrors?.["maps_url"] ?? fieldErrors?.["mapsUrl"])}
                onChange={(e) => setField("maps_url", e.target.value)}
                onBlur={() => {
                  if (form.maps_url.trim() && form.maps_url !== (workshop.maps_url ?? "")) {
                    void onResolveMaps();
                  }
                }}
                className="min-w-0 flex-1 min-h-11"
              />
              <Button
                type="button"
                variant="outline"
                disabled={resolvingMaps || !form.maps_url.trim()}
                onClick={() => void onResolveMaps()}
                className="w-full sm:w-auto gap-1.5 text-xs font-bold min-h-11 px-4 shrink-0"
              >
                {resolvingMaps ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                ) : (
                  <MapPin className="h-4 w-4 text-primary" />
                )}
                {resolvingMaps ? "Mengecek…" : "Cek Titik Lokasi"}
              </Button>
            </div>
            <FieldError
              message={
                fieldErrors?.["maps_url"] ??
                fieldErrors?.["mapsUrl"] ??
                fieldErrors?.["lat"] ??
                fieldErrors?.["lng"]
              }
              className="mt-0"
            />

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {parsedPoint ? (
                <>
                  <span className="inline-flex max-w-full items-start gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-2.5 py-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span className="min-w-0 break-words">
                      Titik Terhubung: {detectedBusinessName || form.name || "Titik Peta"} (
                      {parsedPoint.lat.toFixed(5)}, {parsedPoint.lng.toFixed(5)})
                    </span>
                  </span>
                  <a
                    href={businessMapsUrl({
                      mapsUrl: resolvedUrl || form.maps_url,
                      name: detectedBusinessName || form.name || workshop.name,
                      address: form.address || workshop.address,
                      lat: parsedPoint.lat,
                      lng: parsedPoint.lng,
                    })}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 sm:min-h-9 items-center gap-1 text-xs text-primary hover:underline font-bold px-1"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" /> Uji Titik di Google Maps
                  </a>
                </>
              ) : resolvingMaps ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-primary bg-primary/10 border border-primary/20 rounded-lg px-2.5 py-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" /> Mendeteksi koordinat
                  dari link Google Maps…
                </span>
              ) : form.maps_url.trim() ? (
                <span className="inline-flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    Link belum terurai. Klik &quot;Cek Titik Lokasi&quot; untuk memeriksa koordinat.
                  </span>
                </span>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Belum ada link Google Maps yang dimasukkan.
                </p>
              )}
            </div>
          </div>

          {/* Bantuan Opsional Isi Otomatis AI */}
          <div className="rounded-xl border border-border bg-muted/30 p-3.5 sm:p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                <Sparkles className="h-4 w-4 text-primary shrink-0" />
                <span>Bantuan Isi Otomatis dari Google Maps</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Opsional: bantu mengisi kolom profil (nama, alamat, jam buka, kontak) dari data
                Google Maps atau website bengkel Anda.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={fillingAi || !form.maps_url.trim()}
              onClick={handleRequestAutofill}
              className="w-full sm:w-auto shrink-0 min-h-11 gap-1.5 text-xs font-bold px-4"
            >
              {fillingAi ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-primary" />
              )}
              {fillingAi ? "Mengambil Data…" : "Isi Otomatis (AI)"}
            </Button>
          </div>
        </section>

        <AlertDialog open={isAutofillDialogOpen} onOpenChange={setIsAutofillDialogOpen}>
          <AlertDialogContent className="max-w-md">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-base font-black text-foreground">
                Terapkan Data Isi Otomatis?
              </AlertDialogTitle>
              <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
                Beberapa kolom profil sudah terisi. Pilih apakah Anda hanya ingin mengisi kolom yang
                masih kosong, atau memperbarui semua data yang ditemukan dari Google Maps.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-2">
              <AlertDialogCancel className="text-xs min-h-11 sm:min-h-10">Batal</AlertDialogCancel>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsAutofillDialogOpen(false);
                  void onAutofill("empty-only");
                }}
                className="text-xs font-bold min-h-11 sm:min-h-10"
              >
                Isi Kolom Kosong Saja
              </Button>
              <Button
                type="button"
                variant="signal"
                onClick={() => {
                  setIsAutofillDialogOpen(false);
                  void onAutofill("overwrite");
                }}
                className="text-xs font-bold min-h-11 sm:min-h-10"
              >
                Perbarui Semua
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  if (section === "services") {
    return (
      <div className="space-y-4 sm:space-y-6">
        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-start sm:items-center gap-2.5 border-b pb-3.5">
            <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
              <Clock className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                Jam Buka, Layanan & Fasilitas
              </h2>
              <p className="text-xs text-muted-foreground">
                Informasi operasional serta keahlian teknis dan kenyamanan bengkel Anda.
              </p>
            </div>
          </div>

          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="ws-hours" className="block text-xs font-bold">
                Jam Operasional
              </Label>
              <Input
                id="ws-hours"
                placeholder="Contoh: Senin - Sabtu: 08.00 - 17.00"
                value={form.hours}
                aria-invalid={Boolean(fieldErrors?.["hours"])}
                onChange={(e) => setField("hours", e.target.value)}
                className="min-h-11"
              />
              <FieldError message={fieldErrors?.["hours"]} />
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] text-muted-foreground block font-medium">
                  Pilihan jadwal cepat (ketuk untuk langsung mengisi):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {HOURS_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setField("hours", preset)}
                      className="min-h-11 sm:min-h-10 rounded-xl border border-dashed border-border bg-muted/40 hover:bg-muted hover:text-foreground px-3 py-2 text-left text-xs text-muted-foreground leading-snug transition-colors"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="block text-xs font-bold">
                Layanan Unggulan ({form.services.length} ditambahkan)
              </Label>
              <ChipInput
                items={form.services}
                onChange={(items) => setField("services", items)}
                suggestions={POPULAR_SERVICES}
                placeholder="Ketik layanan servis (misal: Tune Up Mesin) lalu tekan Enter..."
              />
              <FieldError message={getFieldError(fieldErrors, "services")} />
            </div>

            <div className="space-y-1.5">
              <Label className="block text-xs font-bold">
                Fasilitas & Keunggulan Pelanggan ({form.benefits.length} ditambahkan)
              </Label>
              <ChipInput
                items={form.benefits}
                onChange={(items) => setField("benefits", items)}
                suggestions={POPULAR_BENEFITS}
                placeholder="Ketik fasilitas (misal: Ruang Tunggu Ber-AC) lalu tekan Enter..."
              />
              <FieldError message={getFieldError(fieldErrors, "benefits")} />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
          <div className="flex items-start sm:items-center gap-2.5 border-b pb-3.5">
            <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
              <Share2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                Kontak & Media Sosial
              </h2>
              <p className="text-xs text-muted-foreground">
                Kanal agar calon pelanggan dapat menghubungi atau mengikuti bengkel Anda.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="ws-whatsapp"
                  className="text-xs font-bold flex items-center gap-1.5"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-600 shrink-0" /> WhatsApp Bengkel
                </Label>
                {waTestLink && (
                  <a
                    href={waTestLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 sm:min-h-8 items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline px-1"
                  >
                    <ExternalLink className="h-3 w-3" /> Tes Chat WA
                  </a>
                )}
              </div>
              <Input
                id="ws-whatsapp"
                placeholder="08123456789 atau 628123456789"
                value={rawWaNumber}
                aria-invalid={Boolean(fieldErrors?.["whatsapp"])}
                onChange={(e) => setField("whatsapp", e.target.value)}
                className="font-mono min-h-11"
              />
              <FieldError message={fieldErrors?.["whatsapp"]} />
              <p className="text-[11px] text-muted-foreground">
                Digunakan untuk tombol <strong>Chat WhatsApp</strong> dan klaim promo pelanggan.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ws-phone" className="text-xs font-bold flex items-center gap-1.5">
                <Phone className="h-4 w-4 text-primary shrink-0" /> Nomor Telepon Kantor / Darurat
              </Label>
              <Input
                id="ws-phone"
                placeholder="0341-555101 atau 0812..."
                value={form.phone}
                aria-invalid={Boolean(fieldErrors?.["phone"])}
                onChange={(e) => setField("phone", e.target.value)}
                className="min-h-11"
              />
              <FieldError message={fieldErrors?.["phone"]} />
              <p className="text-[11px] text-muted-foreground">
                Ditampilkan sebagai nomor panggilan telepon langsung di kartu kontak.
              </p>
            </div>

            <div>
              <Label
                htmlFor="ws-website"
                className="mb-1.5 block text-xs font-bold flex items-center gap-1.5"
              >
                <Globe className="h-4 w-4 text-muted-foreground shrink-0" /> Website Resmi
              </Label>
              <Input
                id="ws-website"
                placeholder="bengkelanda.com"
                value={form.website}
                aria-invalid={Boolean(fieldErrors?.["website"])}
                onChange={(e) => setField("website", e.target.value)}
                className="min-h-11"
              />
              <FieldError message={fieldErrors?.["website"]} />
            </div>

            <div>
              <Label htmlFor="ws-instagram" className="mb-1.5 block text-xs font-bold">
                Instagram (Username)
              </Label>
              <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-input bg-background shadow-xs focus-within:ring-2 focus-within:ring-ring">
                <span className="flex shrink-0 items-center border-r border-input bg-muted/40 px-2.5 text-[11px] sm:text-xs text-muted-foreground select-none font-mono">
                  instagram.com/
                </span>
                <input
                  id="ws-instagram"
                  type="text"
                  placeholder="nama_bengkel"
                  value={getInstagramHandle(form.instagram)}
                  aria-invalid={Boolean(fieldErrors?.["instagram"])}
                  onChange={(e) => setField("instagram", e.target.value)}
                  className="flex-1 min-w-0 bg-transparent px-2.5 py-2 text-base md:text-xs outline-none"
                />
              </div>
              <FieldError message={fieldErrors?.["instagram"]} />
            </div>

            <div>
              <Label htmlFor="ws-tiktok" className="mb-1.5 block text-xs font-bold">
                TikTok (Username)
              </Label>
              <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-input bg-background shadow-xs focus-within:ring-2 focus-within:ring-ring">
                <span className="flex shrink-0 items-center border-r border-input bg-muted/40 px-2.5 text-[11px] sm:text-xs text-muted-foreground select-none font-mono">
                  tiktok.com/@
                </span>
                <input
                  id="ws-tiktok"
                  type="text"
                  placeholder="nama_bengkel"
                  value={getTikTokHandle(form.tiktok)}
                  aria-invalid={Boolean(fieldErrors?.["tiktok"])}
                  onChange={(e) => setField("tiktok", e.target.value)}
                  className="flex-1 min-w-0 bg-transparent px-2.5 py-2 text-base md:text-xs outline-none"
                />
              </div>
              <FieldError message={fieldErrors?.["tiktok"]} />
            </div>

            <div>
              <Label htmlFor="ws-youtube" className="mb-1.5 block text-xs font-bold">
                YouTube (Channel / Handle)
              </Label>
              <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-input bg-background shadow-xs focus-within:ring-2 focus-within:ring-ring">
                <span className="flex shrink-0 items-center border-r border-input bg-muted/40 px-2.5 text-[11px] sm:text-xs text-muted-foreground select-none font-mono">
                  youtube.com/@
                </span>
                <input
                  id="ws-youtube"
                  type="text"
                  placeholder="bengkelchannel"
                  value={getYouTubeHandle(form.youtube)}
                  aria-invalid={Boolean(fieldErrors?.["youtube"])}
                  onChange={(e) => setField("youtube", e.target.value)}
                  className="flex-1 min-w-0 bg-transparent px-2.5 py-2 text-base md:text-xs outline-none"
                />
              </div>
              <FieldError message={fieldErrors?.["youtube"]} />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="ws-facebook" className="mb-1.5 block text-xs font-bold">
                Facebook (Halaman / Profil)
              </Label>
              <div className="flex min-h-11 items-stretch overflow-hidden rounded-md border border-input bg-background shadow-xs focus-within:ring-2 focus-within:ring-ring">
                <span className="flex shrink-0 items-center border-r border-input bg-muted/40 px-2.5 text-[11px] sm:text-xs text-muted-foreground select-none font-mono">
                  facebook.com/
                </span>
                <input
                  id="ws-facebook"
                  type="text"
                  placeholder="bengkel.official"
                  value={getFacebookHandle(form.facebook)}
                  aria-invalid={Boolean(fieldErrors?.["facebook"])}
                  onChange={(e) => setField("facebook", e.target.value)}
                  className="flex-1 min-w-0 bg-transparent px-2.5 py-2 text-base md:text-xs outline-none"
                />
              </div>
              <FieldError message={fieldErrors?.["facebook"]} />
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (section === "promo") {
    return (
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-4">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="rounded-xl bg-signal/15 p-2.5 text-signal shrink-0">
              <Megaphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground">
                Program Promo Spesial Hari Ini
              </h2>
              <p className="text-xs text-muted-foreground">
                Penawaran terbatas atau diskon servis yang tampil di banner teratas halaman publik.
              </p>
            </div>
          </div>

          <div className="flex w-full sm:w-auto items-center justify-between gap-3 bg-muted/40 px-3.5 py-2.5 rounded-xl border border-border">
            <Label
              htmlFor="promo-toggle"
              className="text-xs font-bold text-foreground cursor-pointer"
            >
              {isPromoActive ? "Status: Aktif" : "Status: Nonaktif"}
            </Label>
            <Switch
              id="promo-toggle"
              checked={isPromoActive}
              onCheckedChange={onChangePromoActive}
              aria-label="Aktifkan Promo"
            />
          </div>
        </div>

        {!isPromoActive ? (
          <div className="space-y-4">
            {wasPromoSavedActive && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Promo akan disembunyikan dari halaman publik setelah Anda menekan tombol{" "}
                  <strong>Simpan Perubahan</strong>.
                </span>
              </div>
            )}
            <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-5 sm:p-8 text-center space-y-3">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                <Tag className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-foreground">Promo Saat Ini Nonaktif</h3>
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                Aktifkan saklar promo untuk memasang diskon servis, paket tune up, atau penawaran
                khusus bagi calon pelanggan Anda.
              </p>
              <Button
                type="button"
                variant="outline"
                onClick={() => onChangePromoActive(true)}
                className="w-full sm:w-auto min-h-11 text-xs font-bold gap-1.5 px-4"
              >
                <Tag className="h-4 w-4 text-signal" /> Aktifkan Promo Sekarang
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="font-bold text-xs flex items-center gap-1.5 text-foreground">
                  <Tag className="h-3.5 w-3.5 text-signal" /> Contoh Promo Cepat
                </Label>
                <span className="text-[11px] text-muted-foreground">
                  Klik salah satu untuk mengisi draf promo
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {PROMO_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPromoPreset(preset)}
                    className="min-h-11 sm:min-h-10 rounded-xl border border-border bg-card px-3 py-1.5 text-left text-xs font-semibold text-foreground transition-colors hover:border-signal hover:bg-signal/5 hover:text-signal"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mb-1.5">
                  <Label htmlFor="ws-promo-title" className="block font-bold text-xs">
                    Judul Promo Spesial
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    {form.promo_title.length}/60 karakter ideal
                  </span>
                </div>
                <Input
                  id="ws-promo-title"
                  placeholder="Contoh: Diskon 20% Paket Ganti Oli + Filter Gratis!"
                  value={form.promo_title}
                  aria-invalid={Boolean(fieldErrors?.["promo_title"])}
                  onChange={(e) => setField("promo_title", e.target.value)}
                  className="bg-background font-semibold min-h-11"
                />
                <FieldError message={fieldErrors?.["promo_title"]} />
              </div>

              <div>
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5 mb-1.5">
                  <Label htmlFor="ws-promo-text" className="block font-bold text-xs">
                    Detail Isi Promo (Syarat, Ketentuan & Masa Berlaku)
                  </Label>
                  <span className="text-[11px] text-muted-foreground">
                    {form.promo_text.length} karakter
                  </span>
                </div>
                <Textarea
                  id="ws-promo-text"
                  rows={3}
                  placeholder="Rincian ketentuan promo, jenis mobil yang berlaku, atau garansi pengerjaan..."
                  value={form.promo_text}
                  aria-invalid={Boolean(fieldErrors?.["promo_text"])}
                  onChange={(e) => setField("promo_text", e.target.value)}
                  className="bg-background leading-relaxed"
                />
                <FieldError message={fieldErrors?.["promo_text"]} />

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="w-full sm:w-auto text-[11px] text-muted-foreground font-medium flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Tambah Batas Waktu:
                  </span>
                  {PROMO_VALIDITY_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleAddValidity(chip)}
                      className="min-h-11 sm:min-h-9 rounded-lg border border-border bg-muted/30 px-2.5 py-1.5 text-left text-[11px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      + {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Pratinjau Tampilan Publik */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-foreground font-bold">
                  <Eye className="h-3.5 w-3.5 text-signal" /> Pratinjau Banner di Halaman Publik
                </span>
              </div>

              <div className="overflow-hidden rounded-2xl border border-signal/35 bg-gradient-to-r from-signal/15 via-signal/10 to-card p-4 sm:p-6 shadow-card">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-signal px-3 py-0.5 text-[11px] font-black uppercase tracking-wider text-signal-foreground">
                      <Tag className="h-3 w-3" /> Promo Spesial Hari Ini
                    </div>
                    <h3 className="font-display text-lg sm:text-2xl font-black text-foreground break-words">
                      {form.promo_title.trim() || "Judul Promo Spesial Bengkel Anda"}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line break-words">
                      {form.promo_text.trim() ||
                        "Detail syarat dan ketentuan penawaran promo akan tampil secara rapi di sini..."}
                    </p>
                  </div>

                  <div className="w-full sm:w-auto shrink-0 self-start sm:self-center">
                    <span className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-xl bg-signal px-4 py-2.5 text-xs font-bold text-signal-foreground opacity-90 select-none">
                      <MessageCircle className="h-4 w-4 shrink-0" /> Klaim Promo via WhatsApp
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Simulasi Pesan Masuk WhatsApp */}
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5 sm:p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                  <MessageCircle className="h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  Contoh Pesan yang Masuk ke WhatsApp Anda
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleCopyWaSimulation}
                  className="min-h-11 sm:min-h-9 gap-1 text-xs font-bold text-emerald-800 dark:text-emerald-300"
                >
                  {copiedWaMessage ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Salin Pesan
                    </>
                  )}
                </Button>
              </div>
              <div className="rounded-lg border border-emerald-500/20 bg-background p-3 text-xs text-foreground leading-relaxed break-words">
                &quot;{simulatedWaText}&quot;
              </div>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex items-start sm:items-center gap-2.5 border-b pb-3.5">
          <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-foreground">
              Slogan & Cerita Bengkel
            </h2>
            <p className="text-xs text-muted-foreground">
              Bangun kepercayaan calon pelanggan dengan slogan singkat, cerita layanan, dan status
              keanggotaan PPBMR.
            </p>
          </div>
        </div>

        {/* Deskripsi Singkat / Slogan */}
        <div className="space-y-1.5">
          <Label htmlFor="ws-description" className="block text-xs font-bold">
            Deskripsi Singkat / Slogan Bengkel
          </Label>
          <Input
            id="ws-description"
            placeholder="Contoh: Spesialis kaki-kaki & AC mobil terpercaya di Malang"
            value={form.description}
            aria-invalid={Boolean(fieldErrors?.["description"])}
            onChange={(e) => setField("description", e.target.value)}
            className="min-h-11"
          />
          <FieldError message={fieldErrors?.["description"]} />
          <p className="text-[11px] text-muted-foreground">
            Tampil tepat di bawah nama bengkel pada bagian atas (Hero) halaman profil publik.
          </p>
        </div>

        {/* Panel Bantuan Menulis & Template Ringkas */}
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Label className="font-bold text-xs text-foreground flex items-center gap-1.5">
              <FileText className="h-4 w-4 text-primary shrink-0" /> Cerita & Profil Lengkap Bengkel
            </Label>
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3">
              <span className="text-[11px] text-muted-foreground font-mono">
                {form.profile_article.length} karakter ·{" "}
                {form.profile_article.trim() ? form.profile_article.trim().split(/\s+/).length : 0}{" "}
                kata
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowStoryHelper((prev) => !prev)}
                className="w-full sm:w-auto min-h-11 sm:min-h-10 gap-1.5 text-xs font-bold"
              >
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                {showStoryHelper ? "Tutup Bantuan Menulis" : "Butuh Bantuan / Contoh Draf?"}
                {showStoryHelper ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>

          {showStoryHelper && (
            <div className="rounded-xl border border-border bg-muted/30 p-3.5 sm:p-4 space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {WRITING_TIPS.map((tip) => (
                  <div
                    key={tip.title}
                    className="rounded-xl border border-border bg-card p-3 space-y-1"
                  >
                    <h4 className="text-xs font-bold text-primary">{tip.title}</h4>
                    <p className="text-[11px] text-muted-foreground leading-relaxed">{tip.desc}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-foreground">
                  Pilih contoh draf siap pakai (klik untuk memasukkan ke editor):
                </p>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {STORY_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl)}
                      className="flex flex-col justify-between text-left rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary hover:bg-primary/5"
                    >
                      <div className="space-y-1.5">
                        <span className="inline-block rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">
                          {tpl.badge}
                        </span>
                        <h4 className="text-xs font-bold text-foreground">{tpl.title}</h4>
                        <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-2">
                          {tpl.desc}
                        </p>
                      </div>
                      <span className="mt-3 text-[11px] font-bold text-primary">
                        Pakai Contoh Ini
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <MarkdownEditor
            value={form.profile_article}
            ariaInvalid={Boolean(fieldErrors?.["profile_article"])}
            onChange={(val) => setField("profile_article", val)}
            placeholder="Ceritakan sejarah berdirinya bengkel, pengalaman teknisi, spesialisasi mobil, dan komitmen layanan..."
            rows={10}
          />
          <FieldError message={fieldErrors?.["profile_article"]} />
          <p className="text-[11px] text-muted-foreground">
            Ditampilkan pada bagian <strong>Tentang Bengkel</strong> di halaman publik. Gunakan tab{" "}
            <strong>Pratinjau</strong> di toolbar editor untuk memeriksa tampilan hasil tulisan.
          </p>
        </div>

        {/* Profil Organisasi PPBMR */}
        <div className="rounded-xl border border-border bg-muted/25 p-3.5 sm:p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label
              htmlFor="ws-org-profile"
              className="font-bold text-xs text-foreground flex items-center gap-1.5"
            >
              <ShieldCheck className="h-4 w-4 text-primary shrink-0" /> Profil Keanggotaan &
              Sertifikasi PPBMR
            </Label>
            <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
              Standar Paguyuban
            </span>
          </div>
          <Textarea
            id="ws-org-profile"
            rows={2}
            placeholder="Misal: Anggota resmi PPBMR Wilayah Malang Raya, teknisi bersertifikasi uji emisi..."
            value={form.organization_profile}
            aria-invalid={Boolean(fieldErrors?.["organization_profile"])}
            onChange={(e) => setField("organization_profile", e.target.value)}
            className="bg-background"
          />
          <FieldError message={fieldErrors?.["organization_profile"]} />
          <p className="text-[11px] text-muted-foreground">
            Selalu ditampilkan pada kotak kredibilitas resmi di bagian Tentang Bengkel pada halaman
            publik, meskipun Anda juga mengisi cerita profil di atas.
          </p>
        </div>
      </section>

      <AlertDialog open={isTemplateDialogOpen} onOpenChange={setIsTemplateDialogOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-foreground font-black text-base">
              Terapkan Contoh Draf?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Editor cerita bengkel sudah berisi teks. Pilih untuk mengganti seluruh tulisan lama
              dengan contoh <strong>&quot;{pendingTemplate?.title}&quot;</strong>, atau
              menyisipkannya di bawah tulisan saat ini.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <AlertDialogCancel
              onClick={() => {
                setIsTemplateDialogOpen(false);
                setPendingTemplate(null);
              }}
              className="text-xs min-h-11 sm:min-h-10"
            >
              Batal
            </AlertDialogCancel>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleApplyPendingTemplate("append")}
              className="text-xs font-bold min-h-11 sm:min-h-10"
            >
              Sisipkan di Bawah
            </Button>
            <Button
              type="button"
              variant="signal"
              onClick={() => handleApplyPendingTemplate("replace")}
              className="text-xs font-bold min-h-11 sm:min-h-10"
            >
              Ganti Seluruh Teks
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
