import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin-auth";
import {
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS,
  formatAdminDate,
  formatEuro,
  shipmentItemLabel,
} from "@/lib/admin-shipments";
import { ORDER_FILTERS, isOrderFilter, type AdminOrder, type OrderFilter } from "@/lib/admin-orders";

type Paginated = {
  current_page?: number;
  last_page?: number;
  data?: AdminOrder[];
};

type OrdersResponse = {
  message?: string;
  data?: Paginated | null;
  counts?: Partial<Record<OrderFilter, number>>;
};

async function getOrders(filter: OrderFilter, q: string, page: number): Promise<OrdersResponse> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase) throw new Error("NEXT_PUBLIC_API_URL mancante");
  if (!adminToken) throw new Error("LARAVEL_ADMIN_TOKEN mancante");

  const params = new URLSearchParams({ filter, page: String(page) });
  if (q) params.set("q", q);

  const res = await fetch(`${apiBase}/api/admin/orders?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    cache: "no-store",
  });

  const data: OrdersResponse | null = await res.json().catch(() => null);

  if (!res.ok || !data) {
    console.error("ADMIN ORDERS ERROR:", data);
    throw new Error(data?.message || "Errore caricamento ordini");
  }

  return data;
}

function listHref(filter: OrderFilter, q: string, page = 1): string {
  const params = new URLSearchParams({ filter });
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  return `/admin/orders?${params.toString()}`;
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; page?: string }>;
}) {
  await requireAdminForPage();

  const params = await searchParams;
  const filter: OrderFilter = isOrderFilter(params.filter) ? params.filter : "all";
  const q = (params.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await getOrders(filter, q, page);
  const orders = result.data?.data ?? [];
  const currentPage = result.data?.current_page ?? 1;
  const lastPage = result.data?.last_page ?? 1;
  const counts = result.counts ?? {};

  return (
    <main style={{ maxWidth: 1100, margin: "40px auto", padding: "0 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0 }}>Ordini</h1>
        <Link href="/admin/shipments" className="btn">
          Ordini da spedire
        </Link>
      </div>
      <p style={{ opacity: 0.75, marginTop: 8 }}>Tutti gli ordini pagati, dal più recente.</p>

      <nav style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "20px 0" }}>
        {ORDER_FILTERS.map((item) => {
          const active = item.value === filter;
          const count = counts[item.value] ?? 0;

          return (
            <Link
              key={item.value}
              href={listHref(item.value, q)}
              style={{
                ...tabStyle,
                borderColor: active ? "#ff0a78" : "rgba(255,255,255,0.18)",
                background: active ? "rgba(255,10,120,0.12)" : "transparent",
                color: item.value === "attention" && count > 0 ? "#ffc400" : undefined,
              }}
            >
              {item.label} <strong>({count})</strong>
            </Link>
          );
        })}
      </nav>

      <form action="/admin/orders" method="GET" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
        <input type="hidden" name="filter" value={filter} />
        <input
          name="q"
          className="input"
          defaultValue={q}
          placeholder="Cerca: numero ordine, nome o email"
          style={{ flex: 1, minWidth: 240 }}
        />
        <button type="submit" className="btn">
          Cerca
        </button>
        {q ? (
          <Link href={listHref(filter, "")} className="btn">
            Azzera
          </Link>
        ) : null}
      </form>

      {orders.length === 0 ? (
        <div style={{ border: "1px solid rgba(255,255,255,0.15)", borderRadius: 12, padding: 20 }}>
          {q ? "Nessun ordine trovato." : filter === "attention" ? "Nessun ordine da controllare. 🎉" : "Nessun ordine."}
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th style={thStyle}>Ordine</th>
                <th style={thStyle}>Pagato il</th>
                <th style={thStyle}>Cliente</th>
                <th style={thStyle}>Articoli</th>
                <th style={thStyle}>Totale</th>
                <th style={thStyle}>Consegna</th>
                <th style={thStyle}></th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <td style={tdStyle}>
                    <strong>#{order.id}</strong>
                    {order.needs_attention ? (
                      <div style={{ color: "#ffc400", fontSize: 12, marginTop: 4 }}>⚠ Da controllare</div>
                    ) : null}
                    {order.admin_note ? (
                      <div style={{ opacity: 0.6, fontSize: 12, marginTop: 4 }}>📝 Nota</div>
                    ) : null}
                  </td>

                  <td style={tdStyle}>{formatAdminDate(order.paid_at)}</td>

                  <td style={tdStyle}>
                    <div>{order.user?.name ?? "-"}</div>
                    <div style={{ opacity: 0.6, fontSize: 13 }}>{order.user?.email ?? ""}</div>
                  </td>

                  <td style={tdStyle}>
                    {(order.items ?? []).map((item) => (
                      <div key={item.id} style={{ fontSize: 14 }}>
                        {item.quantity} × {shipmentItemLabel(item)}
                      </div>
                    ))}
                  </td>

                  <td style={tdStyle}>
                    {formatEuro(order.total_amount)}
                    {order.coupon_code ? (
                      <div style={{ opacity: 0.6, fontSize: 12 }}>Coupon {order.coupon_code}</div>
                    ) : null}
                  </td>

                  <td style={tdStyle}>
                    {order.shipping_status ? (
                      <span style={{ color: SHIPMENT_STATUS_COLORS[order.shipping_status], fontSize: 14 }}>
                        {SHIPMENT_STATUS_LABELS[order.shipping_status]}
                      </span>
                    ) : (
                      <span style={{ opacity: 0.7, fontSize: 14 }}>Digitale</span>
                    )}
                  </td>

                  <td style={tdStyle}>
                    <Link href={`/admin/orders/${order.id}`} style={linkStyle}>
                      Apri
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {lastPage > 1 ? (
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 20 }}>
          {currentPage > 1 ? (
            <Link href={listHref(filter, q, currentPage - 1)} className="btn">
              ← Precedente
            </Link>
          ) : null}
          <span style={{ opacity: 0.7 }}>
            Pagina {currentPage} di {lastPage}
          </span>
          {currentPage < lastPage ? (
            <Link href={listHref(filter, q, currentPage + 1)} className="btn">
              Successiva →
            </Link>
          ) : null}
        </div>
      ) : null}
    </main>
  );
}

const thStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.15)",
  padding: "12px 10px",
};

const tdStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  padding: "12px 10px",
  verticalAlign: "top",
};

const tabStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "8px 14px",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: 999,
  textDecoration: "none",
};

const linkStyle: React.CSSProperties = {
  textDecoration: "none",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: 8,
  padding: "6px 10px",
};