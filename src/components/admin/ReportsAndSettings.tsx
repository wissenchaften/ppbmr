import type { AdminReportsSub } from "@/lib/admin-helpers";
import { AdminPageHeader, AdminSubNav } from "@/components/admin/AdminLayoutPrimitives";
import { AuditAndAnalytics } from "@/components/admin/AuditAndAnalytics";
import { SiteSettingsManagement } from "@/components/admin/SiteSettingsManagement";

export function ReportsAndSettings({
  activeSub,
  onSubChange,
}: {
  activeSub: AdminReportsSub;
  onSubChange: (sub: AdminReportsSub) => void;
}) {
  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Laporan & Pengaturan"
        description="Pantau interaksi pengunjung direktori, telusuri jejak audit aktivitas admin, dan kelola kontak Sekretariat PPBMR."
      />

      <AdminSubNav
        ariaLabel="Sub menu laporan dan pengaturan"
        activeId={activeSub}
        onChange={onSubChange}
        items={[
          { id: "analytics", label: "Analitik Pengunjung" },
          { id: "audit", label: "Riwayat Aktivitas" },
          { id: "settings", label: "Pengaturan Situs" },
        ]}
      />

      {activeSub === "settings" ? (
        <SiteSettingsManagement />
      ) : (
        <AuditAndAnalytics section={activeSub} />
      )}
    </div>
  );
}
