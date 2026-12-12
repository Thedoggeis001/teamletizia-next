import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin-auth";
import { laravelAdminGet } from "@/lib/laravel-admin-server";
import {
  AdminCoupon,
  COUPON_STATUS_COLORS,
  COUPON_STATUS_LABELS,
  formatCouponPeriod,
  formatCouponValue,
} from "@/lib/admin-coupons";
import CouponRowActions from "./CouponRowActions";

function productsLabel(coupon: AdminCoupon): string {
  const names = coupon.products.map((product) => product.name);
  if (names.length <= 3) return names.join(", ");
  return `${names.slice(0, 3).join(", ")} e altri ${names.length - 3}`;
}

export default async function AdminCouponsPage() {
  await requireAdminForPage();

  const coupons = (await laravelAdminGet<AdminCoupon[]>("/coupons")) ?? [];

  return (
    <main style={{ maxWidth: 1200, margin: "40px auto", padding: "0 16px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>Coupon</h1>
          <p style={{ opacity: 0.8, marginTop: 8 }}>Totale coupon: {coupons.length}</p>
        </div>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link href="/admin/store-products" style={secondaryLinkStyle}>
            Prodotti
          </Link>
          <Link href="/admin/coupons/new" style={primaryLinkStyle}>
            + Nuovo coupon
          </Link>
        </div>
      </div>

      {coupons.length === 0 ? (
        <div style={{ border: "1px solid rgba(255,255,255,0.15)", borderRadius: 12, padding: 20 }}>
          Nessun coupon. Creane uno con &quot;+ Nuovo coupon&quot;.
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 1100 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th style={thStyle}>Codice</th>
                <th style={thStyle}>Sconto</th>
                <th style={thStyle}>Prodotti</th>
                <th style={thStyle}>Periodo</th>
                <th style={thStyle}>Minimo</th>
                <th style={thStyle}>1 volta per cliente</th>
                <th style={thStyle}>Utilizzi</th>
                <th style={thStyle}>Stato</th>
                <th style={thStyle}>Azioni</th>
              </tr>
            </thead>

            <tbody>
              {coupons.map((coupon) => (
                <tr key={coupon.id}>
                  <td style={tdStyle}>
                    <div style={{ fontWeight: 700, letterSpacing: 0.5 }}>{coupon.code}</div>
                    {coupon.description ? (
                      <div style={{ opacity: 0.7, fontSize: 13, marginTop: 4, maxWidth: 220 }}>
                        {coupon.description}
                      </div>
                    ) : null}
                  </td>

                  <td style={tdStyle}>{formatCouponValue(coupon)}</td>

                  <td style={{ ...tdStyle, maxWidth: 240 }}>{productsLabel(coupon)}</td>

                  <td style={tdStyle}>{formatCouponPeriod(coupon)}</td>

                  <td style={tdStyle}>
                    {coupon.min_order_amount !== null ? `€${coupon.min_order_amount.toFixed(2)}` : "-"}
                  </td>

                  <td style={tdStyle}>{coupon.once_per_customer ? "Sì" : "No"}</td>

                  <td style={tdStyle}>{coupon.paid_uses}</td>

                  <td style={tdStyle}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: `1px solid ${COUPON_STATUS_COLORS[coupon.status]}`,
                        color: COUPON_STATUS_COLORS[coupon.status],
                        whiteSpace: "nowrap",
                      }}
                    >
                      {COUPON_STATUS_LABELS[coupon.status]}
                    </span>
                  </td>

                  <td style={tdStyle}>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <Link href={`/admin/coupons/${coupon.id}/edit`} style={secondaryLinkStyle}>
                        Modifica
                      </Link>

                      <CouponRowActions
                        couponId={coupon.id}
                        code={coupon.code}
                        isActive={coupon.is_active}
                        paidUses={coupon.paid_uses}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

const thStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.15)",
  padding: "12px 10px",
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  padding: "12px 10px",
  verticalAlign: "middle",
};

const secondaryLinkStyle: React.CSSProperties = {
  display: "inline-block",
  textDecoration: "none",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: 8,
  padding: "6px 10px",
};

const primaryLinkStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "10px 16px",
  border: "1px solid #ff0a78",
  borderRadius: 8,
  textDecoration: "none",
};