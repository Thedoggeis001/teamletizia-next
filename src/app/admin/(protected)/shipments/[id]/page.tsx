import { notFound } from "next/navigation";
import { requireAdminForPage } from "@/lib/admin-auth";
import { laravelAdminGet } from "@/lib/laravel-admin-server";
import { getCountryName } from "@/lib/countries";
import {
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS,
  SHIPPING_ZONE_LABELS,
  type ShipmentOrder,
  formatAdminDate,
  formatEuro,
  formatWeight,
  physicalItems,
  shipmentItemLabel,
} from "@/lib/admin-shipments";
import ShipmentActions, { CopyButton } from "./ShipmentActions";

export default async function AdminShipmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdminForPage();

  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const order = await laravelAdminGet<ShipmentOrder>(`/shipments/${id}`);
  if (!order) notFound();

  const items = physicalItems(order);

  const addressLines = [
    order.shipping_name,
    order.shipping_line1,
    order.shipping_line2,
    [order.shipping_postal_code, order.shipping_city].filter(Boolean).join(" "),
    order.shipping_country ? getCountryName(order.shipping_country) : null,
  ].filter((line): line is string => !!line && line.trim() !== "");

  const addressText = addressLines.join("\n");

  return (
    <main style={{ maxWidth: 920, margin: "40px auto", padding: "0 16px", display: "grid", gap: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0 }}>Ordine #{order.id}</h1>
        <span
          style={{
            padding: "6px 14px",
            borderRadius: 999,
            border: "1px solid currentColor",
            color: SHIPMENT_STATUS_COLORS[order.shipping_status],
          }}
        >
          {SHIPMENT_STATUS_LABELS[order.shipping_status] ?? order.shipping_status}
        </span>
      </div>

      {order.needs_attention ? (
        <section style={{ ...cardStyle, borderColor: "rgba(255,196,0,0.5)", background: "rgba(255,196,0,0.06)" }}>
          <h2 style={h2Style}>⚠ Da controllare</h2>
          <p style={{ margin: 0, whiteSpace: "pre-wrap", fontSize: 14 }}>
            {order.attention_note || "Questo ordine è stato segnalato durante il pagamento."}
          </p>
        </section>
      ) : null}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 20 }}>
        <section style={cardStyle}>
          <h2 style={h2Style}>Spedire a</h2>

          {addressLines.length > 0 ? (
            <>
              <address style={{ fontStyle: "normal", lineHeight: 1.6 }}>
                {addressLines.map((line) => (
                  <div key={line}>{line}</div>
                ))}
                {order.shipping_phone ? <div style={{ opacity: 0.75 }}>Tel. {order.shipping_phone}</div> : null}
              </address>

              <div style={{ marginTop: 12 }}>
                <CopyButton text={addressText} label="Copia indirizzo" />
              </div>
            </>
          ) : (
            <p style={{ color: "#ff6b81", margin: 0 }}>Indirizzo mancante: contatta il cliente.</p>
          )}
        </section>

        <section style={cardStyle}>
          <h2 style={h2Style}>Cliente e pagamento</h2>
          <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
            <div>{order.user?.name ?? "-"}</div>
            <div style={{ opacity: 0.75 }}>{order.user?.email ?? "-"}</div>
            <div>Pagato il {formatAdminDate(order.paid_at)}</div>
            <div>Totale: {formatEuro(order.total_amount)}</div>
            <div>
              Spedizione: {Number(order.shipping_amount ?? 0) > 0 ? formatEuro(order.shipping_amount) : "gratuita"}
              {order.shipping_zone ? ` · ${SHIPPING_ZONE_LABELS[order.shipping_zone] ?? order.shipping_zone}` : ""}
            </div>
          </div>
        </section>
      </div>

      <section style={cardStyle}>
        <h2 style={h2Style}>Da mettere nel pacco</h2>

        {items.length === 0 ? (
          <p style={{ margin: 0, opacity: 0.75 }}>Nessun articolo fisico.</p>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td style={tdStyle}>{shipmentItemLabel(item)}</td>
                  <td style={{ ...tdStyle, textAlign: "right", whiteSpace: "nowrap" }}>× {item.quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <p style={{ margin: "12px 0 0", opacity: 0.7, fontSize: 14 }}>
          Peso totale: {formatWeight(order.shipping_weight_grams)}
        </p>
      </section>

      <section style={cardStyle}>
        <h2 style={h2Style}>Spedizione</h2>

        {order.shipped_at || order.delivered_at ? (
          <div style={{ display: "grid", gap: 4, fontSize: 14, marginBottom: 16 }}>
            {order.shipped_at ? <div>Spedito il {formatAdminDate(order.shipped_at)}</div> : null}
            {order.delivered_at ? <div>Consegnato il {formatAdminDate(order.delivered_at)}</div> : null}
            <div style={{ opacity: 0.7 }}>
              Email &quot;shipped&quot; al cliente:{" "}
              {order.shipped_email_sent_at ? `inviata il ${formatAdminDate(order.shipped_email_sent_at)}` : "non inviata"}
            </div>
          </div>
        ) : null}

        <ShipmentActions
          orderId={order.id}
          status={order.shipping_status}
          carrier={order.shipping_carrier ?? ""}
          trackingNumber={order.tracking_number ?? ""}
          trackingUrl={order.tracking_url ?? ""}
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

const tdStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  padding: "10px 6px",
};