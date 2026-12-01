import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { resolveMapsLink } from "@/lib/autofill.functions";
import { parseMapsLink } from "@/lib/maps";
import { executeResolveMaps, ResolveMapsInputSchema } from "@/lib/schemas/autofill";
import { parseWithSchema } from "@/lib/schemas/common";
import { WorkshopApplicationSchema } from "@/lib/schemas/workshop";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { AREAS } from "./constants";

export function WorkshopApplicationPanel({ uid, userEmail }: { uid: string; userEmail: string }) {
  const qc = useQueryClient();
  const runResolveMaps = useServerFn(resolveMapsLink);

  const [workshopName, setWorkshopName] = useState("");
  const [area, setArea] = useState<string>("Kota Malang");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [resolving, setResolving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    data: applications = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["my-workshop-applications", uid],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshop_applications")
        .select("*")
        .eq("applicant_id", uid)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const hasPending = applications.some((a) => a.status === "pending");

  async function detectCoords() {
    const raw = mapsUrl.trim();
    if (!raw) return;

    const validation = parseWithSchema(ResolveMapsInputSchema, { mapsUrl: raw });
    if (!validation.ok) {
      setFieldErrors((prev) => ({
        ...prev,
        maps_url: validation.fieldErrors["mapsUrl"] ?? validation.message,
      }));
      toast.error(validation.message);
      return;
    }

    setFieldErrors((prev) => ({ ...prev, maps_url: undefined }));
    const localPt = parseMapsLink(validation.data.mapsUrl);
    if (localPt) {
      setCoords(localPt);
      toast.success("Koordinat Maps terdeteksi!");
      return;
    }
    setResolving(true);
    const result = await executeResolveMaps(
      validation.data.mapsUrl,
      (input) => runResolveMaps(input),
      "Gagal mengurai link Google Maps.",
    );
    setResolving(false);

    if (!result.ok) {
      setFieldErrors((prev) => ({
        ...prev,
        maps_url: result.fieldErrors["mapsUrl"] ?? result.message,
      }));
      toast.error(result.message);
      return;
    }

    const res = result.data;
    if (res.lat != null && res.lng != null) {
      setCoords({ lat: res.lat, lng: res.lng });
      toast.success("Koordinat Maps terdeteksi!");
    } else {
      toast.error("Koordinat tidak ditemukan di link tersebut.");
    }
  }

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    const pt = coords ?? (mapsUrl.trim() ? parseMapsLink(mapsUrl.trim()) : null);
    const validation = parseWithSchema(WorkshopApplicationSchema, {
      workshop_name: workshopName,
      area,
      address,
      phone,
      maps_url: mapsUrl,
      lat: pt?.lat ?? null,
      lng: pt?.lng ?? null,
      notes,
    });
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      toast.error(validation.message);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    const { error } = await supabase.from("workshop_applications").insert({
      applicant_id: uid,
      ...validation.data,
      status: "pending",
    });
    setSubmitting(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Pengajuan bengkel berhasil dikirim ke Pengurus PPBMR!");
    setWorkshopName("");
    setAddress("");
    setPhone("");
    setMapsUrl("");
    setNotes("");
    setCoords(null);
    setFieldErrors({});
    qc.invalidateQueries({ queryKey: ["my-workshop-applications", uid] });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-6 px-3 py-6 sm:px-4 sm:py-10">
      <div className="rounded-2xl border border-border bg-card p-5 sm:p-8 text-center space-y-2.5">
        <div className="mx-auto flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <h1 className="text-xl sm:text-3xl font-black text-primary">Bengkel Belum Terhubung</h1>
        <p className="mx-auto max-w-lg text-xs sm:text-sm text-muted-foreground leading-relaxed">
          Akun Anda (<span className="font-semibold text-foreground break-all">{userEmail}</span>)
          belum terhubung ke bengkel terdaftar. Jika Anda anggota baru, ajukan pendaftaran bengkel
          Anda di bawah ini atau hubungi pengurus PPBMR untuk ditautkan.
        </p>
      </div>

      {isLoading && (
        <div className="rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Memuat riwayat pengajuan Anda…
        </div>
      )}

      {isError && (
        <div className="rounded-2xl border border-destructive/40 bg-destructive/5 p-5 text-center space-y-3">
          <p className="text-sm font-medium text-foreground">
            Gagal memuat riwayat pengajuan bengkel.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void refetch()}
            className="min-h-11"
          >
            Coba Muat Ulang
          </Button>
        </div>
      )}

      {!isLoading && !isError && applications.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-muted-foreground">
            Riwayat Pengajuan Anda
          </h2>
          {applications.map((app) => (
            <div key={app.id} className="rounded-2xl border border-border bg-card p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-extrabold text-sm text-foreground">
                    {app.workshop_name}
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground">({app.area})</span>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                    app.status === "pending"
                      ? "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300"
                      : app.status === "approved"
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                        : "border-destructive/30 bg-destructive/10 text-destructive"
                  }`}
                >
                  {app.status === "pending"
                    ? "Menunggu Persetujuan Admin"
                    : app.status === "approved"
                      ? "Disetujui"
                      : "Ditolak"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">{app.address}</p>
              {app.admin_note && (
                <div className="rounded-xl bg-muted/50 border border-border p-2.5 text-xs">
                  <span className="font-bold text-foreground">Catatan Admin:</span> {app.admin_note}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {!hasPending && (
        <form
          noValidate
          onSubmit={submitApplication}
          className="rounded-2xl border border-border bg-card p-4 sm:p-8 space-y-4"
        >
          <div>
            <h2 className="text-lg font-black text-foreground">
              Formulir Pengajuan Bengkel Baru PPBMR
            </h2>
            <p className="text-xs text-muted-foreground">
              Setelah disetujui oleh admin, bengkel Anda akan langsung aktif dan terhubung ke akun
              ini.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="app-name" className="mb-1.5 block text-xs font-bold">
                Nama Bengkel *
              </Label>
              <Input
                id="app-name"
                value={workshopName}
                aria-invalid={Boolean(fieldErrors["workshop_name"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, workshop_name: undefined }));
                  setWorkshopName(e.target.value);
                }}
                placeholder="Nama resmi bengkel Anda"
                className="min-h-11"
              />
              <FieldError message={fieldErrors["workshop_name"]} />
            </div>

            <div>
              <Label htmlFor="app-area" className="mb-1.5 block text-xs font-bold">
                Wilayah *
              </Label>
              <select
                id="app-area"
                value={area}
                aria-invalid={Boolean(fieldErrors["area"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, area: undefined }));
                  setArea(e.target.value);
                }}
                className="flex min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <FieldError message={fieldErrors["area"]} />
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="app-address" className="mb-1.5 block text-xs font-bold">
                Alamat Lengkap *
              </Label>
              <Input
                id="app-address"
                value={address}
                aria-invalid={Boolean(fieldErrors["address"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, address: undefined }));
                  setAddress(e.target.value);
                }}
                placeholder="Jl. ..."
                className="min-h-11"
              />
              <FieldError message={fieldErrors["address"]} />
            </div>

            <div>
              <Label htmlFor="app-phone" className="mb-1.5 block text-xs font-bold">
                Nomor WhatsApp / Telepon
              </Label>
              <Input
                id="app-phone"
                value={phone}
                aria-invalid={Boolean(fieldErrors["phone"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                  setPhone(e.target.value);
                }}
                placeholder="0812..."
                className="min-h-11"
              />
              <FieldError message={fieldErrors["phone"]} />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="app-maps" className="block text-xs font-bold">
                Link Google Maps (Opsional)
              </Label>
              <div className="flex flex-col sm:flex-row gap-2">
                <Input
                  id="app-maps"
                  value={mapsUrl}
                  aria-invalid={Boolean(fieldErrors["maps_url"])}
                  onChange={(e) => {
                    setFieldErrors((prev) => ({ ...prev, maps_url: undefined }));
                    setMapsUrl(e.target.value);
                  }}
                  placeholder="https://maps.app.goo.gl/..."
                  className="min-w-0 flex-1 min-h-11"
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={resolving || !mapsUrl.trim()}
                  onClick={() => void detectCoords()}
                  className="w-full sm:w-auto shrink-0 text-xs font-bold min-h-11 px-4"
                >
                  {resolving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cek Titik"}
                </Button>
              </div>
              <FieldError message={fieldErrors["maps_url"]} className="mt-0" />
              {coords && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                  Koordinat terdeteksi ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <Label htmlFor="app-notes" className="mb-1.5 block text-xs font-bold">
                Catatan / Keterangan Tambahan
              </Label>
              <Textarea
                id="app-notes"
                rows={2}
                value={notes}
                aria-invalid={Boolean(fieldErrors["notes"])}
                onChange={(e) => {
                  setFieldErrors((prev) => ({ ...prev, notes: undefined }));
                  setNotes(e.target.value);
                }}
                placeholder="Ceritakan singkat layanan utama atau status keanggotaan PPBMR Anda..."
              />
              <FieldError message={fieldErrors["notes"]} />
            </div>
          </div>

          <Button
            type="submit"
            variant="signal"
            disabled={submitting}
            className="w-full sm:w-auto min-h-11 font-bold px-6"
          >
            {submitting ? "Mengirim Pengajuan…" : "Kirim Pengajuan Bengkel"}
          </Button>
        </form>
      )}
    </div>
  );
}
