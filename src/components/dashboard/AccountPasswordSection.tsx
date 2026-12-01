import { useState } from "react";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ChangePasswordSchema } from "@/lib/schemas/auth";
import { parseWithSchema } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AccountPasswordSectionProps {
  userEmail: string;
  roleLabel: string;
}

export function AccountPasswordSection({ userEmail, roleLabel }: AccountPasswordSectionProps) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string | undefined>>({});
  const [isUpdating, setIsUpdating] = useState(false);

  async function handleUpdatePassword(e: React.FormEvent) {
    e.preventDefault();
    const validation = parseWithSchema(ChangePasswordSchema, {
      password: newPassword,
      confirmPassword,
    });
    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors);
      toast.error(validation.message);
      return;
    }

    setFieldErrors({});
    setIsUpdating(true);
    const { error } = await supabase.auth.updateUser({ password: validation.data.password });
    setIsUpdating(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success("Kata sandi akun berhasil diperbarui!");
    setNewPassword("");
    setConfirmPassword("");
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b pb-3">
          <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-foreground">Informasi Akun Masuk</h2>
            <p className="text-xs text-muted-foreground">
              Akun yang terhubung sebagai pengelola bengkel di portal PPBMR.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-1 min-w-0">
            <div className="text-[11px] font-semibold text-muted-foreground">Email Akun</div>
            <div className="text-sm font-bold text-foreground break-all">{userEmail || "-"}</div>
          </div>
          <div className="rounded-xl border border-border bg-muted/30 p-3.5 space-y-1 min-w-0">
            <div className="text-[11px] font-semibold text-muted-foreground">Peran Akses</div>
            <div className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{roleLabel}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5 border-b pb-3">
          <div className="rounded-xl bg-primary/10 p-2 text-primary shrink-0">
            <KeyRound className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-foreground">Ubah Kata Sandi</h2>
            <p className="text-xs text-muted-foreground">
              Perbarui kata sandi akun PPBMR Anda secara berkala agar tetap aman.
            </p>
          </div>
        </div>

        <form noValidate onSubmit={handleUpdatePassword} className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="new-password" className="mb-1.5 block text-xs font-bold">
              Kata Sandi Baru
            </Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              aria-invalid={Boolean(fieldErrors["password"])}
              onChange={(e) => {
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
                setNewPassword(e.target.value);
              }}
              placeholder="Minimal 6 karakter"
              className="min-h-11"
            />
            <FieldError message={fieldErrors["password"]} />
          </div>
          <div>
            <Label htmlFor="confirm-password" className="mb-1.5 block text-xs font-bold">
              Konfirmasi Kata Sandi Baru
            </Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              aria-invalid={Boolean(fieldErrors["confirmPassword"])}
              onChange={(e) => {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                setConfirmPassword(e.target.value);
              }}
              placeholder="Ulangi kata sandi baru"
              className="min-h-11"
            />
            <FieldError message={fieldErrors["confirmPassword"]} />
          </div>
          <div className="sm:col-span-2 flex justify-end pt-1">
            <Button
              type="submit"
              variant="outline"
              disabled={isUpdating}
              className="w-full sm:w-auto min-h-11 font-bold px-5"
            >
              {isUpdating ? "Menyimpan…" : "Perbarui Kata Sandi"}
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
