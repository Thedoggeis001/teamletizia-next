import { notFound } from "next/navigation";
import { requireAdminForPage } from "@/lib/admin-auth";
import { AdminCoupon } from "@/lib/admin-coupons";
import { getProductsForCoupons, laravelAdminGet } from "@/lib/laravel-admin-server";
import CouponForm from "../../CouponForm";

/** Accetta solo indirizzi interni dell'admin come pagina di ritorno */
function safeReturnTo(value: string | undefined): string {
  if (value && value.startsWith("/admin/") && !value.startsWith("//")) return value;
  return "/admin/coupons";
}

export default async function EditCouponPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  await requireAdminForPage();

  const { id } = await params;
  const { returnTo } = await searchParams;

  if (!/^\d+$/.test(id)) notFound();

  const [coupon, products] = await Promise.all([
    laravelAdminGet<AdminCoupon>(`/coupons/${id}`),
    getProductsForCoupons(),
  ]);

  if (!coupon) notFound();

  return (
    <main style={{ maxWidth: 820, margin: "40px auto", padding: "0 16px" }}>
      <h1>Modifica coupon {coupon.code}</h1>

      {coupon.paid_uses > 0 ? (
        <p style={{ opacity: 0.75 }}>
          Usato in {coupon.paid_uses} ordini pagati. Le modifiche valgono solo per i prossimi ordini.
        </p>
      ) : null}

      <CouponForm coupon={coupon} products={products} returnTo={safeReturnTo(returnTo)} />
    </main>
  );
}