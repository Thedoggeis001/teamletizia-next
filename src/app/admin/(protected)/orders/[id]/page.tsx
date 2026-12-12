import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminForPage } from "@/lib/admin-auth";
import {
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS,
  formatAdminDate,
  formatEuro,
  shipmentItemLabel,
} from "@/lib/admin-shipments";
import type { AdminOrderDetailResponse } from "@/lib/admin-orders";
import { AssignKeysButton, ReviewForm } from "./OrderAdminActions";

async function getOrderDetail(id: string): Promise<AdminOrderDetailResponse | null> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase) throw new Error("NEXT_PUBLIC_API_URL mancante");
  if (!adminToken) throw new Error("LARAVEL_ADMIN_TOKEN mancante");

  const res = await fetch(`${apiBase}/api/admin/orders/${id}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    cache: "no-store",
  });

  if (res.status === 404) return null;

  const data: AdminOrderDetailResponse | null = await res.json().catch(() => null);

  if (!res.ok || !data) {
    console.error("ADMIN ORDER DETAIL ERROR:", data);
    throw new Error(data?.message || "Errore caricamento ordine");
  }

  return data;
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminForPage();

  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const detail = await getOrderDetail(id);
  const order = detail?.data;
  if (!detail || !order) notFound();

  const items = order.items ?? [];
  const keys = order.product_keys ?? [];
  const keySummary = detail.keys ?? [];
  const totalMissing = keySummary.reduce((sum, row) => sum + row.missing, 0);
  const totalAvailableForMissing = keySummary.reduce(
    (sum, row) => sum + (row.missing > 0 ? Math.min(row.missing, row.available) : 0),
    0
  );

  const discount = Number(order.discount_amount ?? 0);
  const shipping = Number(order.shipping_amount ?? 0);

  return (
    <main style={{ maxWidth: 920, margin: "40px auto", padding: "0 16px", display: "grid", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0 }}>Ordine #{order.id}</h1>
          <p style={{ margin: "6px 0 0", opacity: 0.7 }}>Pagato il {formatAdminDate(order.paid_at)}</p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {order.needs_attention ? (
            <span style={{ ...badgeStyle, color: "#ffc400" }}>⚠ Da controllare</span>
          ) : (
            <span style={{ ...badgeStyle, color: "#7dff9b" }}>OK</span>
          )}

          {order.shipping_status ? (
            <Link
              href={`/admin/shipments/${order.id}`}
              style={{ ...badgeStyle, color: SHIPMENT_STATUS_COLORS[order.shipping_status], textDecoration: "none" }}
            >
              🚚 {SHIPMENT_STATUS_LABELS[order.shipping_status]} →
            </Link>
          ) : null}
        </div>
      </div>

      {order.attention_note ? (
        <section
          style={{
            ...cardStyle,
            borderColor: order.needs_attention ? "rgba(255,196,0,0.5)" : "rgba(255,255,255,0.12)",
            background: order.needs_attention ? "rgba(255,196,0,0.06)" : undefined,
          }}
        >
          <h2 style={h2Style}>{order.needs_attention ? "⚠ Da controllare" : "Segnalazione (risolta)"}</h2>
          <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14 }}>{order.attention_note}</p>
          {order.attention_resolved_at ? (
            <p style={{ margin: "8px 0 0", opacity: 0.6, fontSize: 13 }}>
              Segnato come controllato il {formatAdminDate(order.attention_resolved_at)}
            </p>
          ) : null}
        </section>
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
        <section style={cardStyle}>
          <h2 style={h2Style}>Cliente</h2>
          <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
            <div>{order.user?.name ?? "-"}</div>
            {order.user?.email ? (
              <a href={`mailto:${order.user.email}?subject=${encodeURIComponent(`Order #${order.id}`)}`}>
                {order.user.email}
              </a>
            ) : null}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={h2Style}>Pagamento</h2>
          <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
            <div>Totale: {formatEuro(order.total_amount)}</div>
            <div style={{ opacity: 0.7, wordBreak: "break-all" }}>Stripe: {order.payment_reference ?? "-"}</div>
          </div>
        </section>
      </div>

      <section style={cardStyle}>
        <h2 style={h2Style}>Articoli</h2>

        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {items.map((item) => {
              const unit = Number(item.unit_price ?? 0);

              return (
                <tr key={item.id}>
                  <td style={tdStyle}>
                    {shipmentItemLabel(item)}
                    <div style={{ opacity: 0.6, fontSize: 12 }}>{item.product?.type === "digital" ? "Digitale" : "Fisico"}</div>
                  </td>
                  <td style={{ ...tdStyle, whiteSpace: "nowrap" }}>
                    {item.quantity} × {formatEuro(unit)}
                  </td>
                  <td style={{ ...tdStyle, textAlign: "right", whiteSpace: "nowrap" }}>
                    {formatEuro(unit * Number(item.quantity))}
                  </td>
                </tr>
              );
            })}

            {discount > 0 ? (
              <tr>
                <td style={tdStyle} colSpan={2}>
                  Sconto{order.coupon_code ? ` (${order.coupon_code})` : ""}
                </td>
                <td style={{ ...tdStyle, textAlign: "right" }}>- {formatEuro(discount)}</td>
              </tr>
            ) : null}

            {order.shipping_status ? (
              <tr>
                <td style={tdStyle} colSpan={2}>Spedizione</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>{shipping > 0 ? formatEuro(shipping) : "Gratuita"}</td>
              </tr>
            ) : null}

            <tr>
              <td style={{ ...tdStyle, fontWeight: 700 }} colSpan={2}>Totale</td>
              <td style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>{formatEuro(order.total_amount)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      {keySummary.length > 0 ? (
        <section style={cardStyle}>
          <h2 style={h2Style}>Key digitali</h2>

          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th style={thStyle}>Prodotto</th>
                <th style={thStyle}>Servono</th>
                <th style={thStyle}>Assegnate</th>
                <th style={thStyle}>Mancanti</th>
                <th style={thStyle}>Libere ora</th>
              </tr>
            </thead>
            <tbody>
              {keySummary.map((row) => (
                <tr key={row.product_id}>
                  <td style={tdStyle}>
                    <Link href={`/admin/store-products/${row.product_id}/edit`}>{row.product_name}</Link>
                  </td>
                  <td style={tdStyle}>{row.needed}</td>
                  <td style={tdStyle}>{row.assigned}</td>
                  <td style={{ ...tdStyle, color: row.missing > 0 ? "#ff6b81" : undefined, fontWeight: row.missing > 0 ? 700 : 400 }}>
                    {row.missing}
                  </td>
                  <td style={tdStyle}>{row.available}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {totalMissing > 0 ? (
            <div style={{ marginTop: 14 }}>
              <AssignKeysButton
                orderId={order.id}
                canAssign={totalAvailableForMissing > 0}
                missing={totalMissing}
              />
            </div>
          ) : null}

          {keys.length > 0 ? (
            <div style={{ marginTop: 16, display: "grid", gap: 6 }}>
              <div style={{ opacity: 0.7, fontSize: 13 }}>Key assegnate:</div>
              {keys.map((key) => (
                <code
                  key={key.id}
                  style={{
                    fontSize: 13,
                    padding: "6px 10px",
                    borderRadius: 8,
                    background: "rgba(0,0,0,0.3)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    wordBreak: "break-all",
                  }}
                >
                  {key.key_value}
                </code>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <section style={cardStyle}>
        <h2 style={h2Style}>Controllo e note interne</h2>
        <p style={{ margin: "0 0 12px", opacity: 0.6, fontSize: 13 }}>
          La nota interna la vedi solo tu: il cliente non la vede mai.
        </p>

        <ReviewForm
          orderId={order.id}
          initialNote={order.admin_note ?? ""}
          needsAttention={!!order.needs_attention}
        />
      </section>
    </main>
  );
}

const cardStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 14,
  padding: 18,
};

const h2Style: React.CSSProperties = { margin: "0 0 12px", fontSize: 18 };

const badgeStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "6px 14px",
  borderRadius: 999,
  border: "1px solid currentColor",
  fontSize: 14,
};

const thStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.15)",
  padding: "8px 6px",
};

const tdStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  padding: "10px 6px",
  verticalAlign: "top",
};