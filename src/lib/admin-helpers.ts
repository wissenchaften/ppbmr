export const WORKSHOP_AREAS = [
  "Kota Malang",
  "Kabupaten Malang",
  "Kota Batu",
  "Mojokerto",
  "Lamongan",
  "Jombang",
  "Blitar",
  "Pasuruan",
  "Sidoarjo",
  "Tuban",
  "Jawa Timur Lainnya",
] as const;

export interface ModerationPatch {
  status: "published" | "rejected" | "pending";
  visibility?: "public" | "members";
}

export interface ModerationUpdatePayload extends ModerationPatch {
  admin_note: string | null;
  published_at?: null;
}

/**
 * Builds the database update payload for admin article moderation actions.
 * Clears `published_at` whenever an article transitions out of `published`.
 */
export function buildModerationUpdatePayload(
  patch: ModerationPatch,
  rawNote?: string,
): ModerationUpdatePayload {
  const admin_note = rawNote?.trim() || null;
  if (patch.status === "published") {
    return { ...patch, admin_note };
  }
  return { ...patch, admin_note, published_at: null };
}

/**
 * Converts a display name into a clean URL-safe slug.
 */
export function slugifyText(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Normalizes an Indonesian phone/WhatsApp input into international digits (62...).
 */
export function normalizeWhatsappDigits(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.trim().replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

/**
 * Builds the WhatsApp URL for the PPBMR Secretariat join CTA.
 */
export function buildSecretariatWaUrl(phoneOrUrl: string | null | undefined): string {
  const trimmed = phoneOrUrl?.trim() ?? "";
  if (trimmed.startsWith("https://wa.me/")) {
    return trimmed;
  }
  const digits = normalizeWhatsappDigits(trimmed) || "6285103472727";
  const text = encodeURIComponent(
    "Halo Pengurus PPBMR, saya pemilik bengkel di Malang dan tertarik bergabung dengan paguyuban.",
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export const ARTICLE_STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  draft: {
    label: "Draf",
    className: "bg-muted text-muted-foreground border-border",
  },
  pending: {
    label: "Menunggu Review",
    className: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25",
  },
  published: {
    label: "Terbit",
    className: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border-emerald-500/25",
  },
  rejected: {
    label: "Ditolak",
    className: "bg-destructive/10 text-destructive border-destructive/25",
  },
};

/**
 * Counts unique active workshop areas for directory statistics.
 */
export function countActiveAreas(workshops: Array<{ area?: string | null }>): number {
  const unique = new Set(
    workshops.map((w) => w.area?.trim()).filter((area): area is string => Boolean(area)),
  );
  return unique.size;
}

export interface WorkshopQualityFlags {
  hasLogo: boolean;
  hasMapsUrl: boolean;
  hasWhatsapp: boolean;
  isComplete: boolean;
  missingLabels: string[];
}

/**
 * Evaluates core directory data quality indicators for admin monitoring.
 */
export function getWorkshopQualityFlags(w: {
  logo_url?: string | null;
  maps_url?: string | null;
  whatsapp?: string | null;
  phone?: string | null;
}): WorkshopQualityFlags {
  const hasLogo = Boolean(w.logo_url?.trim());
  const hasMapsUrl = Boolean(w.maps_url?.trim());
  const hasWhatsapp = Boolean((w.whatsapp || w.phone)?.trim());

  const missingLabels: string[] = [];
  if (!hasLogo) missingLabels.push("Logo");
  if (!hasMapsUrl) missingLabels.push("Link Maps");
  if (!hasWhatsapp) missingLabels.push("Kontak WA/Telp");

  return {
    hasLogo,
    hasMapsUrl,
    hasWhatsapp,
    isComplete: missingLabels.length === 0,
    missingLabels,
  };
}

/**
 * Validates that an admin rejection includes a non-empty revision note.
 */
export function isRejectionNoteValid(note: string | null | undefined): boolean {
  return Boolean(note && note.trim().length > 0);
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value == null ? "" : String(value);
  const needsFormulaGuard = /^[=+\-@]/.test(str);
  const safe = needsFormulaGuard ? `'${str}` : str;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface CsvWorkshopRow {
  name: string;
  slug: string;
  area: string;
  address: string;
  phone?: string | null;
  whatsapp?: string | null;
  hours?: string | null;
  is_active?: boolean;
  sort_order?: number | null;
  owner_id?: string | null;
  maps_url?: string | null;
  logo_url?: string | null;
  services?: string[];
}

/**
 * Generates an Excel-friendly UTF-8 CSV string (with BOM) of PPBMR workshops.
 */
export function buildWorkshopsCsv(
  workshops: CsvWorkshopRow[],
  ownerEmailById: Map<string, string> = new Map(),
): string {
  const headers = [
    "Nama Bengkel",
    "Slug",
    "Wilayah",
    "Alamat",
    "Telepon",
    "WhatsApp",
    "Jam Operasional",
    "Status Aktif",
    "Urutan Tampil",
    "Email Pemilik",
    "Link Maps",
    "Logo Tersedia",
    "Layanan",
  ];

  const rows = workshops.map((w) => [
    w.name,
    w.slug,
    w.area,
    w.address,
    w.phone ?? "",
    w.whatsapp ?? "",
    w.hours ?? "",
    w.is_active === false ? "Nonaktif" : "Aktif",
    w.sort_order ?? "",
    w.owner_id ? (ownerEmailById.get(w.owner_id) ?? "") : "",
    w.maps_url ?? "",
    w.logo_url ? "Ya" : "Belum",
    Array.isArray(w.services) ? w.services.join("; ") : "",
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((r) => r.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

export function formatAuditActionLabel(action: string): string {
  switch (action) {
    case "article_moderated":
      return "Moderasi Artikel";
    case "article_deleted":
      return "Hapus Artikel";
    case "workshop_owner_changed":
      return "Ubah Pemilik Bengkel";
    case "workshop_status_changed":
      return "Ubah Status Bengkel";
    case "workshop_deleted":
      return "Hapus Bengkel";
    case "admin_role_granted":
      return "Beri Hak Admin";
    case "admin_role_revoked":
      return "Cabut Hak Admin";
    case "workshop_application_approved":
      return "Setujui Pengajuan Bengkel";
    case "workshop_application_rejected":
      return "Tolak Pengajuan Bengkel";
    default:
      return action;
  }
}

export function formatAuditStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draf";
    case "pending":
      return "Menunggu Review";
    case "published":
      return "Terbit";
    case "rejected":
      return "Ditolak";
    case "approved":
      return "Disetujui";
    default:
      return status;
  }
}

export const ADMIN_PAGE_SIZE = 15;

export interface PaginatedResult<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  safePage: number;
  startIndex: number;
  endIndex: number;
}

export function paginateItems<T>(
  allItems: T[],
  page: number,
  pageSize: number = ADMIN_PAGE_SIZE,
): PaginatedResult<T> {
  const totalItems = allItems.length;
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page) || 1), totalPages);
  const startOffset = (safePage - 1) * safeSize;
  const items = allItems.slice(startOffset, startOffset + safeSize);
  return {
    items,
    totalItems,
    totalPages,
    safePage,
    startIndex: totalItems === 0 ? 0 : startOffset + 1,
    endIndex: Math.min(startOffset + safeSize, totalItems),
  };
}

export type AdminTab = "overview" | "articles" | "workshops" | "users" | "reports";
export type AdminArticlesSub = "review" | "all" | "categories";
export type AdminWorkshopsSub = "directory" | "applications" | "owners";
export type AdminReportsSub = "analytics" | "audit" | "settings";

export interface AdminSearchParams {
  tab?: AdminTab;
  sub?: string;
}

export function parseAdminSearch(search: Record<string, unknown>): AdminSearchParams {
  const rawTab = typeof search["tab"] === "string" ? search["tab"] : "";
  const rawSub = typeof search["sub"] === "string" ? search["sub"] : "";

  switch (rawTab) {
    case "articles": {
      const sub: AdminArticlesSub = rawSub === "all" || rawSub === "categories" ? rawSub : "review";
      return { tab: "articles", sub };
    }
    case "workshops": {
      const sub: AdminWorkshopsSub =
        rawSub === "applications" || rawSub === "owners" ? rawSub : "directory";
      return { tab: "workshops", sub };
    }
    case "users":
      return { tab: "users" };
    case "reports": {
      const sub: AdminReportsSub =
        rawSub === "audit" || rawSub === "settings" ? rawSub : "analytics";
      return { tab: "reports", sub };
    }
    default:
      return { tab: "overview" };
  }
}
