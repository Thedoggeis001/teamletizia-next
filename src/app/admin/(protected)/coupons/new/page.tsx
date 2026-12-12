import { requireAdminForPage } from "@/lib/admin-auth";
import { getProductsForCoupons } from "@/lib/laravel-admin-server";
import CouponForm from "../CouponForm";

export default async function NewCouponPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string }>;
}) {
  await requireAdminForPage();

  const { product } = await searchParams;
  const products = await getProductsForCoupons();

  // Se arrivo dalla pagina di un prodotto (?product=5), lo spunto e poi ci torno
  const preselectedProductId = product && /^\d+$/.test(product) ? Number(product) : undefined;
  const returnTo = preselectedProductId
    ? `/admin/store-products/${preselectedProductId}/edit`
    : "/admin/coupons";

  return (
    <main style={{ maxWidth: 820, margin: "40px auto", padding: "0 16px" }}>
      <h1>Nuovo coupon</h1>

      <CouponForm
        products={products}
        preselectedProductId={preselectedProductId}
        returnTo={returnTo}
      />
    </main>
  );
}