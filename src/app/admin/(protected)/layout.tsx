import { ReactNode, Suspense } from "react";
import { requireAdminForPage } from "@/lib/admin-auth";
import AdminBackLink from "@/components/admin/AdminBackLink";
import AdminNav from "@/components/admin/AdminNav";

export default async function AdminProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdminForPage();

  return (
    <>
      <div style={{ maxWidth: 1200, margin: "24px auto 0", padding: "0 16px", display: "grid", gap: 14 }}>
        {/* Menu fisso con tutte le sezioni admin */}
        <AdminNav />

        {/* Freccia "Torna a ..." (non compare nella dashboard) */}
        <Suspense fallback={null}>
          <AdminBackLink />
        </Suspense>
      </div>

      {children}
    </>
  );
}