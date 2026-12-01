import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { getAccountRole } from "@/lib/auth-helpers";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  Wrench,
  FileText,
  Store,
  ShieldCheck,
  LogIn,
  LogOut,
  Menu,
  ChevronDown,
  PenSquare,
  AlertTriangle,
  KeyRound,
} from "lucide-react";
import { toast } from "sonner";

const LOGO_PPBMR_URL = "/logo-ppbmr.webp";

export function SiteHeader() {
  const { session, isAdmin, isMember } = useAuth();
  const navigate = useNavigate();

  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const { data: adminPendingCount = 0 } = useQuery({
    queryKey: ["admin-pending-count"],
    enabled: isAdmin,
    queryFn: async () => {
      const { count, error } = await supabase
        .from("articles")
        .select("*", { count: "exact", head: true })
        .eq("status", "pending");
      if (error) return 0;
      return count ?? 0;
    },
  });

  const userEmail = session?.user?.email ?? "";
  const userInitial = userEmail ? userEmail.charAt(0).toUpperCase() : "U";
  const roleLabel = getAccountRole(isAdmin, isMember).label;

  const linkClass =
    "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-muted-foreground transition-all hover:bg-muted/70 hover:text-foreground";
  const activeClass = {
    className: "bg-primary/10 text-primary hover:bg-primary/15 font-bold shadow-2xs",
  };

  const mobileLinkClass =
    "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-muted-foreground transition-all hover:bg-muted hover:text-foreground";
  const mobileActiveClass = {
    className: "bg-primary/10 text-primary font-bold hover:bg-primary/15",
  };

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await supabase.auth.signOut();
      toast.success("Anda berhasil keluar dari akun.");
      setIsLogoutDialogOpen(false);
      setIsMobileMenuOpen(false);
      navigate({ to: "/" });
    } catch {
      toast.error("Gagal keluar dari akun. Silakan coba lagi.");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur-md">
        {/* Top Signal Stripe */}
        <div className="h-1 bg-signal" />

        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-2.5 sm:py-3">
          {/* Logo & Brand Identity */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <img
              src={LOGO_PPBMR_URL}
              alt="Logo PPBMR"
              width={80}
              height={42}
              className="h-9 sm:h-10 w-auto object-contain transition-transform group-hover:scale-102"
              loading="eager"
            />
            <div className="leading-tight">
              <div className="font-display text-lg font-black text-primary tracking-tight">
                PPBMR
              </div>
              <div className="hidden sm:block text-[11px] font-medium text-muted-foreground">
                Bengkel Resmi & Terpercaya • Malang Raya
              </div>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5">
            <Link
              to="/"
              className={linkClass}
              activeProps={activeClass}
              activeOptions={{ exact: true }}
            >
              <Wrench className="h-3.5 w-3.5 text-primary" />
              <span>Daftar Bengkel</span>
            </Link>

            <Link to="/artikel" className={linkClass} activeProps={activeClass}>
              <FileText className="h-3.5 w-3.5 text-primary" />
              <span>Artikel</span>
            </Link>

            {isMember && (
              <Link to="/dashboard" className={linkClass} activeProps={activeClass}>
                <Store className="h-3.5 w-3.5 text-primary" />
                <span>Bengkel Saya</span>
              </Link>
            )}

            {isAdmin && (
              <Link to="/admin" className={linkClass} activeProps={activeClass}>
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                <span>Admin</span>
                {adminPendingCount > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[10px] font-black text-amber-700 dark:text-amber-300">
                    {adminPendingCount}
                  </span>
                )}
              </Link>
            )}
          </nav>

          {/* Desktop Auth Section */}
          <div className="hidden md:flex items-center gap-2.5">
            {session ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-muted/30 px-2.5 py-1.5 text-left transition-all hover:bg-muted hover:border-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    aria-label="Menu Akun Pengguna"
                  >
                    <Avatar className="h-7 w-7 border border-primary/20">
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-black">
                        {userInitial}
                      </AvatarFallback>
                    </Avatar>
                    <div className="max-w-[140px] truncate leading-none">
                      <p className="truncate text-xs font-bold text-foreground">
                        {userEmail.split("@")[0]}
                      </p>
                      <span className="text-[10px] text-muted-foreground">{roleLabel}</span>
                    </div>
                    <ChevronDown className="h-3.5 w-3.5 text-muted-foreground opacity-70" />
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent align="end" className="w-56 p-1.5 shadow-card">
                  <DropdownMenuLabel className="p-2 space-y-1">
                    <p className="text-xs font-bold text-foreground truncate">{userEmail}</p>
                    <Badge
                      variant="outline"
                      className="text-[10px] font-semibold border-primary/30 text-primary bg-primary/5"
                    >
                      {roleLabel}
                    </Badge>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />

                  <DropdownMenuItem asChild>
                    <Link to="/akun" className="cursor-pointer gap-2 text-xs font-semibold">
                      <KeyRound className="h-3.5 w-3.5 text-primary" />
                      <span>Akun & Kata Sandi</span>
                    </Link>
                  </DropdownMenuItem>

                  {isMember && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link
                          to="/dashboard"
                          className="cursor-pointer gap-2 text-xs font-semibold"
                        >
                          <Store className="h-3.5 w-3.5 text-primary" />
                          <span>Kelola Bengkel Saya</span>
                        </Link>
                      </DropdownMenuItem>

                      <DropdownMenuItem asChild>
                        <Link
                          to="/dashboard"
                          search={{ tab: "articles", sub: "write" }}
                          className="cursor-pointer gap-2 text-xs font-semibold"
                        >
                          <PenSquare className="h-3.5 w-3.5 text-primary" />
                          <span>Tulis Artikel Baru</span>
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}

                  {isAdmin && (
                    <DropdownMenuItem asChild>
                      <Link to="/admin" className="cursor-pointer gap-2 text-xs font-semibold">
                        <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                        <span>Panel Admin PPBMR</span>
                      </Link>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuSeparator />

                  <DropdownMenuItem
                    onClick={() => setIsLogoutDialogOpen(true)}
                    className="cursor-pointer gap-2 text-xs font-bold text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Keluar dari Akun</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                asChild
                size="sm"
                variant="signal"
                className="gap-1.5 text-xs font-bold h-9 px-3.5"
              >
                <Link to="/auth">
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Masuk</span>
                </Link>
              </Button>
            )}
          </div>

          {/* Mobile Hamburger Trigger */}
          <div className="flex md:hidden items-center gap-2">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 rounded-xl border border-border"
                  aria-label="Buka Menu Navigasi"
                >
                  <Menu className="h-5 w-5 text-foreground" />
                </Button>
              </SheetTrigger>

              <SheetContent
                side="right"
                className="w-[85%] max-w-sm p-5 flex flex-col justify-between"
              >
                <div className="space-y-6">
                  {/* Sheet Header */}
                  <SheetHeader className="text-left border-b pb-4">
                    <SheetTitle className="flex items-center gap-2.5">
                      <img
                        src={LOGO_PPBMR_URL}
                        alt="Logo PPBMR"
                        width={60}
                        height={32}
                        className="h-8 w-auto object-contain"
                        loading="eager"
                      />
                      <div>
                        <div className="font-display text-base font-black text-primary">PPBMR</div>
                        <div className="text-[10px] text-muted-foreground font-normal">
                          Bengkel Resmi • Malang Raya
                        </div>
                      </div>
                    </SheetTitle>
                  </SheetHeader>

                  {/* Account Card (Jika Login) */}
                  {session && (
                    <div className="rounded-2xl border border-border bg-muted/30 p-3.5 space-y-2">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9 border border-primary/20">
                          <AvatarFallback className="bg-primary/10 text-primary text-sm font-black">
                            {userInitial}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-bold text-foreground">{userEmail}</p>
                          <Badge
                            variant="outline"
                            className="text-[10px] font-semibold border-primary/30 text-primary bg-primary/5 mt-0.5"
                          >
                            {roleLabel}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Nav Links List */}
                  <nav className="flex flex-col gap-1.5">
                    <Link
                      to="/"
                      className={mobileLinkClass}
                      activeProps={mobileActiveClass}
                      activeOptions={{ exact: true }}
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      <Wrench className="h-4 w-4 text-primary" />
                      <span>Daftar Bengkel</span>
                    </Link>

                    <Link
                      to="/artikel"
                      className={mobileLinkClass}
                      activeProps={mobileActiveClass}
                      onClick={() => setIsMobileMenuOpen(false)}
                    >
                      <FileText className="h-4 w-4 text-primary" />
                      <span>Artikel & Edukasi</span>
                    </Link>

                    {session && (
                      <Link
                        to="/akun"
                        className={mobileLinkClass}
                        activeProps={mobileActiveClass}
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <KeyRound className="h-4 w-4 text-primary" />
                        <span>Akun & Kata Sandi</span>
                      </Link>
                    )}

                    {isMember && (
                      <>
                        <Link
                          to="/dashboard"
                          className={mobileLinkClass}
                          activeProps={mobileActiveClass}
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          <Store className="h-4 w-4 text-primary" />
                          <span>Kelola Bengkel Saya</span>
                        </Link>

                        <Link
                          to="/dashboard"
                          search={{ tab: "articles", sub: "write" }}
                          className={mobileLinkClass}
                          activeProps={mobileActiveClass}
                          onClick={() => setIsMobileMenuOpen(false)}
                        >
                          <PenSquare className="h-4 w-4 text-primary" />
                          <span>Tulis Artikel Baru</span>
                        </Link>
                      </>
                    )}

                    {isAdmin && (
                      <Link
                        to="/admin"
                        className={mobileLinkClass}
                        activeProps={mobileActiveClass}
                        onClick={() => setIsMobileMenuOpen(false)}
                      >
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        <span>Panel Admin PPBMR</span>
                        {adminPendingCount > 0 && (
                          <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-black text-amber-700 dark:text-amber-300">
                            {adminPendingCount}
                          </span>
                        )}
                      </Link>
                    )}
                  </nav>
                </div>

                {/* Sheet Footer Action */}
                <div className="border-t pt-4">
                  {session ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setIsMobileMenuOpen(false);
                        setIsLogoutDialogOpen(true);
                      }}
                      className="w-full justify-center gap-2 text-xs font-bold text-destructive hover:bg-destructive/10 hover:text-destructive border-destructive/20 h-10"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Keluar dari Akun</span>
                    </Button>
                  ) : (
                    <Button
                      asChild
                      variant="signal"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="w-full justify-center gap-2 text-xs font-bold h-10 shadow-md"
                    >
                      <Link to="/auth">
                        <LogIn className="h-4 w-4" />
                        <span>Masuk ke Akun PPBMR</span>
                      </Link>
                    </Button>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* AlertDialog Konfirmasi Logout Aman */}
      <AlertDialog open={isLogoutDialogOpen} onOpenChange={setIsLogoutDialogOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground font-black text-base">
              <AlertTriangle className="h-5 w-5 text-destructive" />
              Konfirmasi Keluar Akun
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed">
              Apakah Anda yakin ingin keluar dari akun PPBMR? Anda perlu memasukkan email dan kata
              sandi kembali untuk mengelola profil bengkel atau menulis artikel.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2 pt-2">
            <AlertDialogCancel disabled={isLoggingOut} className="text-xs font-bold">
              Batal
            </AlertDialogCancel>
            <Button
              type="button"
              variant="destructive"
              disabled={isLoggingOut}
              onClick={handleLogout}
              className="text-xs font-bold gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              {isLoggingOut ? "Sedang Keluar…" : "Ya, Keluar Akun"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
