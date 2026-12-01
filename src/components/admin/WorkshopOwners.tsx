import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, ChevronsUpDown, Search, UserCheck, UserX } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_PAGE_SIZE, paginateItems } from "@/lib/admin-helpers";
import { AssignWorkshopOwnerRpcSchema } from "@/lib/schemas/admin";
import { parseWithSchema } from "@/lib/schemas/common";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPagination,
} from "@/components/admin/AdminLayoutPrimitives";

interface ProfileOption {
  id: string;
  email: string | null;
  full_name: string | null;
}

export function WorkshopOwners() {
  const qc = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "unassigned" | "assigned">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedEmails, setSelectedEmails] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    workshopId: string;
    workshopName: string;
    previousEmail: string;
    nextEmail: string;
  } | null>(null);

  const {
    data: ws = [],
    isLoading: isLoadingWs,
    isError: isErrorWs,
    refetch: refetchWs,
  } = useQuery({
    queryKey: ["admin-workshops"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("workshops")
        .select("id,name,area,owner_id,logo_url,maps_url,whatsapp,phone")
        .order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: profiles = [] } = useQuery<ProfileOption[]>({
    queryKey: ["admin-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id,email,full_name")
        .order("full_name", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter]);

  const profileMap = useMemo(() => {
    const map = new Map<string, ProfileOption>();
    for (const p of profiles) {
      map.set(p.id, p);
    }
    return map;
  }, [profiles]);

  const counts = useMemo(
    () => ({
      all: ws.length,
      unassigned: ws.filter((w) => !w.owner_id).length,
      assigned: ws.filter((w) => !!w.owner_id).length,
    }),
    [ws],
  );

  const filteredWorkshops = useMemo(() => {
    return ws.filter((w) => {
      if (statusFilter === "unassigned" && w.owner_id) return false;
      if (statusFilter === "assigned" && !w.owner_id) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const owner = w.owner_id ? profileMap.get(w.owner_id) : null;
        const hay =
          `${w.name} ${w.area} ${owner?.email ?? ""} ${owner?.full_name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ws, statusFilter, searchQuery, profileMap]);

  const paginated = useMemo(
    () => paginateItems(filteredWorkshops, currentPage, ADMIN_PAGE_SIZE),
    [filteredWorkshops, currentPage],
  );

  async function executeAssign(workshopId: string, targetEmail: string) {
    const validation = parseWithSchema(AssignWorkshopOwnerRpcSchema, {
      _workshop_id: workshopId,
      _email: targetEmail,
    });
    if (!validation.ok) {
      toast.error(validation.message);
      return;
    }

    setSavingId(workshopId);
    const { error } = await supabase.rpc("assign_workshop_owner", validation.data);
    setSavingId(null);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(
      targetEmail.trim()
        ? "Pemilik bengkel berhasil diperbarui."
        : "Hak kepemilikan bengkel berhasil dilepas.",
    );
    setPendingAction(null);
    setSelectedEmails((prev) => {
      const next = { ...prev };
      delete next[workshopId];
      return next;
    });
    qc.invalidateQueries({ queryKey: ["admin-workshops"] });
    qc.invalidateQueries({ queryKey: ["admin-workshops-full"] });
    qc.invalidateQueries({ queryKey: ["admin-kpi-stats"] });
    qc.invalidateQueries({ queryKey: ["admin-access-workshops"] });
  }

  function handleSaveClick(w: (typeof ws)[number], currentEmail: string, draftEmail: string) {
    const cleanNext = draftEmail.trim();
    if (!cleanNext) {
      toast.error(
        "Pilih akun pemilik terlebih dahulu, atau tekan tombol Lepas untuk menghapus pemilik.",
      );
      return;
    }

    if (currentEmail && currentEmail.toLowerCase() !== cleanNext.toLowerCase()) {
      setPendingAction({
        workshopId: w.id,
        workshopName: w.name,
        previousEmail: currentEmail,
        nextEmail: cleanNext,
      });
      return;
    }

    void executeAssign(w.id, cleanNext);
  }

  const hasActiveFilter = Boolean(searchQuery.trim()) || statusFilter !== "all";

  return (
    <div className="space-y-4">
      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <p className="text-xs text-muted-foreground leading-relaxed">
          <span className="font-bold text-foreground">Panduan Penugasan:</span> Pemilik bengkel
          harus mendaftar akun PPBMR terlebih dahulu. Cari dan pilih akun berdasarkan nama atau
          email di bawah untuk memberikan hak kelola bengkel dan artikelnya.
        </p>

        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Cari bengkel atau pemilik"
            placeholder="Cari nama bengkel, wilayah, nama pemilik, atau email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-sm h-11 sm:h-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "Semua Bengkel", count: counts.all },
              { id: "unassigned", label: "Belum Ada Pemilik", count: counts.unassigned },
              { id: "assigned", label: "Sudah Terhubung", count: counts.assigned },
            ] as const
          ).map((item) => {
            const active = statusFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatusFilter(item.id)}
                className={`inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  active
                    ? "bg-primary text-primary-foreground shadow-2xs"
                    : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    active
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : "bg-background text-foreground"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {isLoadingWs && <AdminLoadingState label="Memuat daftar bengkel dan akun..." />}

      {!isLoadingWs && isErrorWs && (
        <AdminErrorState
          message="Gagal memuat daftar penugasan pemilik bengkel."
          onRetry={() => void refetchWs()}
        />
      )}

      {!isLoadingWs && !isErrorWs && filteredWorkshops.length === 0 && (
        <AdminEmptyState
          title="Tidak ada bengkel yang cocok"
          description="Coba ubah kata kunci pencarian atau reset filter status penugasan."
          action={
            hasActiveFilter ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setStatusFilter("all");
                }}
                className="min-h-11 sm:min-h-9 text-xs font-bold"
              >
                Reset Filter
              </Button>
            ) : undefined
          }
        />
      )}

      {!isLoadingWs && !isErrorWs && paginated.items.length > 0 && (
        <div className="space-y-3">
          {paginated.items.map((w) => {
            const currentOwner = w.owner_id ? profileMap.get(w.owner_id) : null;
            const currentEmail = currentOwner?.email ?? "";
            const draftEmail = selectedEmails[w.id] ?? currentEmail;
            const hasOwner = Boolean(currentEmail);
            const isDirty = draftEmail.trim().toLowerCase() !== currentEmail.toLowerCase();

            return (
              <div
                key={w.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-2xs md:flex-row md:items-center md:justify-between"
              >
                <div className="md:w-72 lg:w-80 space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-foreground leading-tight">
                      {w.name}
                    </span>
                    <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
                      {w.area}
                    </span>
                  </div>

                  {hasOwner ? (
                    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 border border-emerald-500/20">
                      <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {currentOwner?.full_name
                          ? `${currentOwner.full_name} (${currentEmail})`
                          : currentEmail}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:text-amber-300 border border-amber-500/20">
                      <UserX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      Belum Ada Pemilik
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <OwnerAccountCombobox
                    profiles={profiles}
                    valueEmail={draftEmail}
                    workshopName={w.name}
                    onSelect={(email) => setSelectedEmails((prev) => ({ ...prev, [w.id]: email }))}
                  />

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingId === w.id || !draftEmail.trim() || !isDirty}
                      onClick={() => handleSaveClick(w, currentEmail, draftEmail)}
                      className="min-h-11 sm:min-h-9 px-4 font-bold text-xs flex-1 sm:flex-initial"
                    >
                      {savingId === w.id ? "Menyimpan..." : "Simpan"}
                    </Button>

                    {hasOwner && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={savingId === w.id}
                        onClick={() =>
                          setPendingAction({
                            workshopId: w.id,
                            workshopName: w.name,
                            previousEmail: currentEmail,
                            nextEmail: "",
                          })
                        }
                        className="min-h-11 sm:min-h-9 px-3 text-xs font-bold text-destructive border-destructive/25 hover:bg-destructive/10 hover:text-destructive"
                      >
                        Lepas
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <AdminPagination
            safePage={paginated.safePage}
            totalPages={paginated.totalPages}
            startIndex={paginated.startIndex}
            endIndex={paginated.endIndex}
            totalItems={paginated.totalItems}
            itemLabel="bengkel"
            onPageChange={setCurrentPage}
          />
        </div>
      )}

      <AlertDialog open={!!pendingAction} onOpenChange={(open) => !open && setPendingAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.nextEmail ? "Ganti Pemilik Bengkel?" : "Lepas Pemilik Bengkel?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.nextEmail
                ? `Pemilik bengkel "${pendingAction.workshopName}" akan dipindahkan dari ${pendingAction.previousEmail} ke ${pendingAction.nextEmail}. Akun lama tidak lagi dapat mengelola bengkel ini.`
                : `Akun ${pendingAction?.previousEmail} akan dilepas dari "${pendingAction?.workshopName}" dan tidak lagi dapat mengelola profil maupun artikel bengkel tersebut.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={!!savingId}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={!!savingId}
              onClick={(e) => {
                e.preventDefault();
                if (pendingAction) {
                  void executeAssign(pendingAction.workshopId, pendingAction.nextEmail);
                }
              }}
              className={
                pendingAction?.nextEmail
                  ? "font-bold"
                  : "bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
              }
            >
              {savingId
                ? "Memproses..."
                : pendingAction?.nextEmail
                  ? "Ya, Ganti Pemilik"
                  : "Ya, Lepas Pemilik"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function OwnerAccountCombobox({
  profiles,
  valueEmail,
  workshopName,
  onSelect,
}: {
  profiles: ProfileOption[];
  valueEmail: string;
  workshopName: string;
  onSelect: (email: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const selectedProfile = useMemo(
    () =>
      profiles.find((p) => p.email && p.email.toLowerCase() === valueEmail.trim().toLowerCase()) ??
      null,
    [profiles, valueEmail],
  );

  const buttonLabel = selectedProfile
    ? selectedProfile.full_name
      ? `${selectedProfile.full_name} (${selectedProfile.email})`
      : selectedProfile.email
    : valueEmail.trim() || "Cari & pilih akun pemilik...";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={`Pilih akun pemilik untuk ${workshopName}`}
          className="min-h-11 sm:min-h-9 flex-1 justify-between font-normal text-xs px-3 overflow-hidden"
        >
          <span className={cn("truncate text-left", !valueEmail.trim() && "text-muted-foreground")}>
            {buttonLabel}
          </span>
          <ChevronsUpDown className="ml-2 h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(92vw,380px)] p-0">
        <Command>
          <CommandInput placeholder="Ketik nama atau email akun..." className="text-xs" />
          <CommandList>
            <CommandEmpty>Akun tidak ditemukan di daftar pengguna terdaftar.</CommandEmpty>
            <CommandGroup>
              {profiles.map((p) => {
                if (!p.email) return null;
                const isSelected = p.email.toLowerCase() === valueEmail.trim().toLowerCase();
                return (
                  <CommandItem
                    key={p.id}
                    value={`${p.full_name ?? ""} ${p.email}`}
                    onSelect={() => {
                      onSelect(p.email ?? "");
                      setOpen(false);
                    }}
                    className="cursor-pointer py-2 text-xs"
                  >
                    <Check
                      className={cn(
                        "mr-2 h-3.5 w-3.5 shrink-0",
                        isSelected ? "opacity-100 text-primary" : "opacity-0",
                      )}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">
                        {p.full_name || "(Tanpa Nama)"}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground truncate">
                        {p.email}
                      </p>
                    </div>
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
