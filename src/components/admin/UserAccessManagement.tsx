import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Search, Shield, ShieldOff, Store, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { ADMIN_PAGE_SIZE, paginateItems } from "@/lib/admin-helpers";
import { SetAdminRoleRpcSchema } from "@/lib/schemas/admin";
import { parseWithSchema } from "@/lib/schemas/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  AdminPageHeader,
  AdminPagination,
} from "@/components/admin/AdminLayoutPrimitives";

export function UserAccessManagement() {
  const qc = useQueryClient();
  const { session } = useAuth();
  const currentUserId = session?.user.id;

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "member" | "plain">("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pendingChange, setPendingChange] = useState<{
    userId: string;
    label: string;
    grant: boolean;
  } | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const {
    data: profiles = [],
    isLoading: loadingProfiles,
    isError: errorProfiles,
    refetch: refetchProfiles,
  } = useQuery({
    queryKey: ["admin-access-profiles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const {
    data: roles = [],
    isError: errorRoles,
    refetch: refetchRoles,
  } = useQuery({
    queryKey: ["admin-access-roles"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("*");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: workshops = [] } = useQuery({
    queryKey: ["admin-access-workshops"],
    queryFn: async () => (await supabase.from("workshops").select("id,name,owner_id")).data ?? [],
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, roleFilter]);

  const enrichedUsers = useMemo(() => {
    const roleMap = new Map<string, Set<string>>();
    for (const r of roles) {
      if (!roleMap.has(r.user_id)) roleMap.set(r.user_id, new Set());
      roleMap.get(r.user_id)!.add(r.role);
    }

    const workshopMap = new Map<string, string[]>();
    for (const w of workshops) {
      if (!w.owner_id) continue;
      if (!workshopMap.has(w.owner_id)) workshopMap.set(w.owner_id, []);
      workshopMap.get(w.owner_id)!.push(w.name);
    }

    return profiles.map((p) => {
      const userRoles = roleMap.get(p.id) ?? new Set<string>();
      const ownedWorkshops = workshopMap.get(p.id) ?? [];
      const isAdmin = userRoles.has("admin");
      const isMember = userRoles.has("member") || ownedWorkshops.length > 0;
      return {
        ...p,
        isAdmin,
        isMember,
        ownedWorkshops,
      };
    });
  }, [profiles, roles, workshops]);

  const counts = useMemo(
    () => ({
      all: enrichedUsers.length,
      admin: enrichedUsers.filter((u) => u.isAdmin).length,
      member: enrichedUsers.filter((u) => u.isMember).length,
      plain: enrichedUsers.filter((u) => !u.isAdmin && !u.isMember).length,
    }),
    [enrichedUsers],
  );

  const filtered = useMemo(() => {
    return enrichedUsers.filter((u) => {
      if (roleFilter === "admin" && !u.isAdmin) return false;
      if (roleFilter === "member" && !u.isMember) return false;
      if (roleFilter === "plain" && (u.isAdmin || u.isMember)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay =
          `${u.full_name ?? ""} ${u.email ?? ""} ${u.ownedWorkshops.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [enrichedUsers, roleFilter, searchQuery]);

  const paginated = useMemo(
    () => paginateItems(filtered, currentPage, ADMIN_PAGE_SIZE),
    [filtered, currentPage],
  );

  async function confirmRoleChange() {
    if (!pendingChange) return;
    const validation = parseWithSchema(SetAdminRoleRpcSchema, {
      _target_user_id: pendingChange.userId,
      _grant: pendingChange.grant,
    });
    if (!validation.ok) {
      toast.error(validation.message);
      return;
    }

    setIsUpdating(true);
    const { error } = await supabase.rpc("set_admin_role", validation.data);
    setIsUpdating(false);

    if (error) {
      toast.error(error.message);
      return;
    }

    toast.success(
      pendingChange.grant
        ? `Hak Admin berhasil diberikan kepada ${pendingChange.label}.`
        : `Hak Admin dicabut dari ${pendingChange.label}.`,
    );
    setPendingChange(null);
    qc.invalidateQueries({ queryKey: ["admin-access-roles"] });
  }

  const hasActiveFilter = Boolean(searchQuery.trim()) || roleFilter !== "all";
  const hasError = errorProfiles || errorRoles;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Pengguna & Hak Akses"
        description="Kelola akun terdaftar dan berikan atau cabut hak akses Admin PPBMR. Untuk menugaskan pemilik ke bengkel, buka menu Bengkel & Pemilik."
      />

      <div className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-2xs">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            aria-label="Cari pengguna"
            placeholder="Cari pengguna berdasarkan nama, email, atau nama bengkel..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 text-sm h-11 sm:h-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: "Semua Akun", count: counts.all },
              { id: "admin", label: "Admin", count: counts.admin },
              { id: "member", label: "Pemilik Bengkel", count: counts.member },
              { id: "plain", label: "Pengguna Biasa", count: counts.plain },
            ] as const
          ).map((item) => {
            const active = roleFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoleFilter(item.id)}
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

      {loadingProfiles && <AdminLoadingState label="Memuat daftar pengguna..." />}

      {!loadingProfiles && hasError && (
        <AdminErrorState
          message="Gagal memuat daftar akun pengguna dan hak akses."
          onRetry={() => {
            void refetchProfiles();
            void refetchRoles();
          }}
        />
      )}

      {!loadingProfiles && !hasError && filtered.length === 0 && (
        <AdminEmptyState
          icon={<Users className="h-5 w-5" aria-hidden="true" />}
          title="Tidak ada pengguna ditemukan"
          description="Coba ubah kata kunci pencarian atau reset filter peran pengguna."
          action={
            hasActiveFilter ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setRoleFilter("all");
                }}
                className="min-h-11 sm:min-h-9 text-xs font-bold"
              >
                Reset Filter
              </Button>
            ) : undefined
          }
        />
      )}

      {!loadingProfiles && !hasError && paginated.items.length > 0 && (
        <>
          {/* Desktop Clean Table */}
          <div className="hidden md:block rounded-2xl border border-border bg-card shadow-2xs overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[34%] font-bold text-xs text-foreground">
                    Akun Pengguna
                  </TableHead>
                  <TableHead className="font-bold text-xs text-foreground">Peran</TableHead>
                  <TableHead className="font-bold text-xs text-foreground">
                    Bengkel Terhubung
                  </TableHead>
                  <TableHead className="text-right font-bold text-xs text-foreground">
                    Hak Admin
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.items.map((u) => {
                  const displayLabel = u.email || u.full_name || u.id;
                  const isSelf = u.id === currentUserId;
                  return (
                    <TableRow key={u.id}>
                      <TableCell className="py-3.5">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-foreground truncate">
                              {u.full_name || "(Tanpa Nama)"}
                            </span>
                            {isSelf && (
                              <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                                Akun Anda
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-mono text-muted-foreground truncate">
                            {u.email ?? "Email tidak tersedia"}
                          </p>
                        </div>
                      </TableCell>

                      <TableCell className="py-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {u.isAdmin && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-signal/15 px-2.5 py-0.5 text-[11px] font-bold text-signal">
                              <Shield className="h-3 w-3" aria-hidden="true" /> Admin
                            </span>
                          )}
                          {u.isMember && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                              <Store className="h-3 w-3" aria-hidden="true" /> Pemilik Bengkel
                            </span>
                          )}
                          {!u.isAdmin && !u.isMember && (
                            <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                              Pengguna Biasa
                            </span>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="py-3.5">
                        {u.ownedWorkshops.length > 0 ? (
                          <span className="text-xs font-semibold text-foreground">
                            {u.ownedWorkshops.join(", ")}
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Tidak ada</span>
                        )}
                      </TableCell>

                      <TableCell className="py-3.5 text-right">
                        {u.isAdmin ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isSelf && counts.admin <= 1}
                            onClick={() =>
                              setPendingChange({ userId: u.id, label: displayLabel, grant: false })
                            }
                            className="h-9 gap-1.5 text-xs font-bold text-destructive border-destructive/25 hover:bg-destructive/10 hover:text-destructive"
                          >
                            <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> Cabut Admin
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPendingChange({ userId: u.id, label: displayLabel, grant: true })
                            }
                            className="h-9 gap-1.5 text-xs font-bold"
                          >
                            <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" />{" "}
                            Jadikan Admin
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Compact Cards */}
          <div className="grid gap-3 md:hidden">
            {paginated.items.map((u) => {
              const displayLabel = u.email || u.full_name || u.id;
              const isSelf = u.id === currentUserId;
              return (
                <div
                  key={u.id}
                  className="rounded-2xl border border-border bg-card p-4 shadow-2xs space-y-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm text-foreground">
                        {u.full_name || "(Tanpa Nama)"}
                      </span>
                      {isSelf && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                          Akun Anda
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-muted-foreground truncate">
                      {u.email ?? "Email tidak tersedia"}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {u.isAdmin && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-signal/15 px-2.5 py-0.5 text-[11px] font-bold text-signal">
                          <Shield className="h-3 w-3" aria-hidden="true" /> Admin
                        </span>
                      )}
                      {u.isMember && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                          <Store className="h-3 w-3" aria-hidden="true" /> Pemilik Bengkel
                        </span>
                      )}
                      {!u.isAdmin && !u.isMember && (
                        <span className="rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          Pengguna Biasa
                        </span>
                      )}
                    </div>
                    {u.ownedWorkshops.length > 0 && (
                      <p className="text-xs text-muted-foreground pt-1">
                        Bengkel:{" "}
                        <span className="font-semibold text-foreground">
                          {u.ownedWorkshops.join(", ")}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-border">
                    {u.isAdmin ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isSelf && counts.admin <= 1}
                        onClick={() =>
                          setPendingChange({ userId: u.id, label: displayLabel, grant: false })
                        }
                        className="min-h-11 w-full gap-1.5 text-xs font-bold text-destructive border-destructive/25 hover:bg-destructive/10"
                      >
                        <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> Cabut Hak Admin
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setPendingChange({ userId: u.id, label: displayLabel, grant: true })
                        }
                        className="min-h-11 w-full gap-1.5 text-xs font-bold"
                      >
                        <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Jadikan
                        Admin
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <AdminPagination
            safePage={paginated.safePage}
            totalPages={paginated.totalPages}
            startIndex={paginated.startIndex}
            endIndex={paginated.endIndex}
            totalItems={paginated.totalItems}
            itemLabel="pengguna"
            onPageChange={setCurrentPage}
          />
        </>
      )}

      <AlertDialog open={!!pendingChange} onOpenChange={(open) => !open && setPendingChange(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingChange?.grant ? "Berikan Hak Admin?" : "Cabut Hak Admin?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingChange?.grant
                ? `Akun "${pendingChange.label}" akan memiliki akses penuh ke seluruh Panel Admin PPBMR (moderasi artikel, data bengkel, kategori, dan pengaturan).`
                : `Hak Admin akan dicabut dari "${pendingChange?.label}". Sistem tetap menolak pencabutan apabila hanya tersisa 1 admin aktif.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>Batal</AlertDialogCancel>
            <AlertDialogAction
              disabled={isUpdating}
              onClick={(e) => {
                e.preventDefault();
                void confirmRoleChange();
              }}
              className={
                pendingChange?.grant
                  ? "font-bold"
                  : "bg-destructive text-destructive-foreground hover:bg-destructive/90 font-bold"
              }
            >
              {isUpdating
                ? "Memproses..."
                : pendingChange?.grant
                  ? "Ya, Jadikan Admin"
                  : "Ya, Cabut Admin"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
