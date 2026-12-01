import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, MessageSquare, Settings } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { buildSecretariatWaUrl } from "@/lib/admin-helpers";
import { SiteSettingWhatsappSchema } from "@/lib/schemas/admin";
import { parseWithSchema } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminErrorState, AdminLoadingState } from "@/components/admin/AdminLayoutPrimitives";

export function SiteSettingsManagement() {
  const qc = useQueryClient();
  const [waNumber, setWaNumber] = useState("");
  const [waError, setWaError] = useState<string | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);

  const {
    data: settings = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => {
      const { data, error } = await supabase.from("site_settings").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    const waRow = settings.find((s) => s.key === "secretariat_whatsapp");
    if (waRow) {
      setWaNumber(waRow.value);
    }
  }, [settings]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const validation = parseWithSchema(SiteSettingWhatsappSchema, waNumber);
    if (!validation.ok) {
      setWaError(validation.message);
      toast.error(validation.message);
      return;
    }

    setWaError(undefined);
    const digits = validation.data;
    setIsSaving(true);
    const { error } = await supabase.from("site_settings").upsert({
      key: "secretariat_whatsapp",
      value: digits,
      updated_at: new Date().toISOString(),
    });
    setIsSaving(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    setWaNumber(digits);
    toast.success("Pengaturan WhatsApp Sekretariat berhasil disimpan.");
    qc.invalidateQueries({ queryKey: ["site-settings"] });
  }

  const previewUrl = buildSecretariatWaUrl(waNumber);

  return (
    <form
      onSubmit={handleSave}
      className="space-y-6 rounded-2xl border border-border bg-card p-6 shadow-2xs"
    >
      <div className="flex items-center gap-2.5 border-b border-border pb-4">
        <div className="rounded-xl bg-primary/10 p-2.5 text-primary">
          <Settings className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h3 className="font-black text-lg text-foreground">Pengaturan Organisasi & Situs</h3>
          <p className="text-xs text-muted-foreground">
            Atur kontak resmi Sekretariat PPBMR yang tampil di tombol ajakan bergabung pada halaman
            utama.
          </p>
        </div>
      </div>

      {isLoading && <AdminLoadingState label="Memuat pengaturan situs..." />}

      {!isLoading && isError && (
        <AdminErrorState
          message="Gagal memuat data pengaturan situs."
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && (
        <div className="space-y-4 max-w-xl">
          <div className="space-y-1.5">
            <Label
              htmlFor="secretariat-wa-input"
              className="font-bold text-xs flex items-center gap-1.5"
            >
              <MessageSquare className="h-4 w-4 text-emerald-700" aria-hidden="true" />
              Nomor WhatsApp Sekretariat PPBMR
            </Label>
            <Input
              id="secretariat-wa-input"
              value={waNumber}
              aria-invalid={Boolean(waError)}
              onChange={(e) => {
                setWaError(undefined);
                setWaNumber(e.target.value);
              }}
              placeholder="Contoh: 081234567890 atau 6281234567890"
              className="font-mono text-sm h-11 sm:h-10"
            />
            <FieldError message={waError} className="mt-0" />
            <p className="text-[11px] text-muted-foreground">
              Format otomatis dinormalisasi menjadi kode negara 62 saat disimpan.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              type="submit"
              variant="signal"
              disabled={isSaving}
              className="min-h-11 sm:min-h-10 gap-1.5 font-bold"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              {isSaving ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>

            <Button
              asChild
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 sm:min-h-10 gap-1.5 text-xs font-bold"
            >
              <a href={previewUrl} target="_blank" rel="noreferrer">
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Uji Tautan WA
                Sekretariat
              </a>
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
