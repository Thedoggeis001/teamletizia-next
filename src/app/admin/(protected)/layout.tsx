import { ReactNode, Suspense } from "react";
import { requireAdminForPage } from "@/lib/admin-auth";
import AdminBackLink from "@/components/admin/AdminBackLink";

export default async function AdminProtectedLayout({
  children,
}: {
  children: ReactNode;
}) {
  await requireAdminForPage();

  return (
    <>
      {/* Freccia "Torna a ..." in cima a tutte le pagine admin (non compare nella dashboard) */}
      <div style={{ maxWidth: 1200, margin: "24px auto 0", padding: "0 16px" }}>
        <Suspense fallback={null}>
          <AdminBackLink />
        </Suspense>
      </div>

      {children}
    </>
  );
}