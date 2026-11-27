import type { ReactNode } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1">
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">{title}</h2>
        <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl leading-relaxed">
          {description}
        </p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export interface SubNavItem<T extends string> {
  id: T;
  label: string;
  badge?: number;
}

export function AdminSubNav<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel = "Sub navigasi",
}: {
  items: SubNavItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel?: string;
}) {
  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3"
    >
      {items.map((item) => {
        const isActive = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onChange(item.id)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 sm:min-h-9 items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive
                ? "bg-primary text-primary-foreground shadow-2xs"
                : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <span>{item.label}</span>
            {item.badge != null && item.badge > 0 && (
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-extrabold leading-none",
                  isActive
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-amber-500/20 text-amber-800 dark:text-amber-300",
                )}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export function AdminLoadingState({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2.5 rounded-2xl border border-border bg-card py-12 px-4 text-sm text-muted-foreground"
    >
      <Loader2 className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function AdminErrorState({
  message = "Gagal memuat data dari server.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3"
    >
      <AlertCircle className="mx-auto h-9 w-9 text-destructive" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-bold text-sm text-foreground">Terjadi kendala memuat data</p>
        <p className="text-xs text-muted-foreground max-w-md mx-auto">{message}</p>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="min-h-11 sm:min-h-9 gap-1.5 font-bold text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Coba Lagi
        </Button>
      )}
    </div>
  );
}

export function AdminEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center space-y-3">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
      </div>
      <div className="space-y-1">
        <p className="font-bold text-sm sm:text-base text-foreground">{title}</p>
        <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function AdminPagination({
  safePage,
  totalPages,
  startIndex,
  endIndex,
  totalItems,
  itemLabel = "data",
  onPageChange,
}: {
  safePage: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  totalItems: number;
  itemLabel?: string;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
      <span className="text-muted-foreground">
        Menampilkan <strong className="text-foreground">{startIndex}</strong> sampai{" "}
        <strong className="text-foreground">{endIndex}</strong> dari{" "}
        <strong className="text-foreground">{totalItems}</strong> {itemLabel} (Halaman{" "}
        <strong className="text-foreground">{safePage}</strong> / {totalPages})
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={safePage <= 1}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="min-h-11 sm:min-h-9 gap-1 px-3 text-xs font-bold"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Sebelumnya
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          className="min-h-11 sm:min-h-9 gap-1 px-3 text-xs font-bold"
        >
          Selanjutnya
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
