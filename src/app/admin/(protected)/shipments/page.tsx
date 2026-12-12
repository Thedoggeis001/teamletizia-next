import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin-auth";
import { getCountryName } from "@/lib/countries";
import {
  SHIPMENT_STATUS_COLORS,
  SHIPMENT_STATUS_LABELS,
  type ShipmentOrder,
  type ShipmentStatus,
  formatAdminDate,
  formatWeight,
  physicalItems,
  shipmentItemLabel,
} from "@/lib/admin-shipments";

type Filter = ShipmentStatus | "all";

type Paginated = {
  current_page?: number;
  last_page?: number;
  total?: number;
  data?: ShipmentOrder[];
};

type ShipmentsResponse = {
  message?: string;
  data?: Paginated | null;
  counts?: Partial<Record<ShipmentStatus, number>>;
};

const FILTERS: { value: Filter; label: string }[] = [
  { value: "to_ship", label: "Da spedire" },
  { value: "shipped", label: "Spediti" },
  { value: "delivered", label: "Consegnati" },
  { value: "all", label: "Tutti" },
];

function isFilter(value: string | undefined): value is Filter {
  return value === "to_ship" || value === "shipped" || value === "delivered" || value === "all";
}

async function getShipments(status: Filter, q: string, page: number): Promise<ShipmentsResponse> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase) throw new Error("NEXT_PUBLIC_API_URL mancante");
  if (!adminToken) throw new Error("LARAVEL_ADMIN_TOKEN mancante");

  const params = new URLSearchParams({ status, page: String(page) });
  if (q) params.set("q", q);

  const res = await fetch(`${apiBase}/api/admin/shipments?${params.toString()}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    cache: "no-store",
  });

  const data: ShipmentsResponse | null = await res.json().catch(() => null);

  if (!res.ok || !data) {
    console.error("ADMIN SHIPMENTS ERROR:", data);
    throw new Error(data?.message || "Errore caricamento ordini da spedire");
  }

  return data;
}

function listHref(status: Filter, q: string, page = 1): string {
  const params = new URLSearchParams({ status });
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  return `/admin/shipments?${params.toString()}`;
}

export default async function AdminShipmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; page?: string }>;
}) {
  await requireAdminForPage();

  const params = await searchParams;
  const status: Filter = isFilter(params.status) ? params.status : "to_ship";
  const q = (params.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);

  const result = await getShipments(status, q, page);
  const orders = result.data?.data ?? [];
  const currentPage = result.data?.current_page ?? 1;
  const lastPage = result.data?.last_page ?? 1;
  const counts = result.counts ?? {};

  const totalAll = (counts.to_ship ?? 0) + (counts.shipped ?? 0) + (counts.delivered ?? 0);

  return (
    <main style={{ maxWidth: 1100, margin: "40px auto", padding: "0 16px" }}>
      <h1 style={{ margin: 0 }}>Ordini da spedire</h1>
      <p style={{ opacity: 0.75, marginTop: 8 }}>
        Ordini pagati con prodotti fisici. Apri un ordine per inserire corriere e tracking.
      </p>

      <nav style={{ display: "flex", gap: 10, flexWrap: "wrap", margin: "20px 0" }}>
        {FILTERS.map((filter) => {
          const active = filter.value === status;
          const count = filter.value === "all" ? totalAll : counts[filter.value] ?? 0;

          return (
            <Link
              key={filter.value}
              href={listHref(filter.value, q)}
              style={{
                ...tabStyle,
                borderColor: active ? "#ff0a78" : "rgba(255,255,255,0.18)",
                background: active ? "rgba(255,10,120,0.12)" : "transparent",
              }}
            >
              {filter.label} <strong>({count})</strong>
            </Link>
          );
        })}
      </nav>

      <form action="/admin/shipments" method="GET" style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 20 }}>
        <input type="hidden" name="status" value={status} />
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
          <Link href={listHref(status, "")} className="btn">
            Azzera
          </Link>
        ) : null}
      </form>

      {orders.length === 0 ? (
        <div style={{ border: "1px solid rgba(255,255,255,0.15)", borderRadius: 12, padding: 20 }}>
          {q ? "Nessun ordine trovato." : status === "to_ship" ? "Nessun ordine da spedire. 🎉" : "Nessun ordine."}
        </div>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 900 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th style={thStyle}>Ordine</th>
                <th style={thStyle}>Pagato il</th>
                <th style={thStyle}>Cliente</th>
                <th style={thStyle}>Destinazione</th>
                <th style={thStyle}>Articoli</th>
                <th style={thStyle}>Peso</th>
                <th style={thStyle}>Stato</th>
                <th style={thStyle}></th>
              </tr>
            </thead>

            <tbody>
              {orders.map((order) => {
                const items = physicalItems(order);

                return (
                  <tr key={order.id}>
                    <td style={tdStyle}>
                      <strong>#{order.id}</strong>
                      {order.needs_attention ? (
                        <div style={{ color: "#ffc400", fontSize: 12, marginTop: 4 }}>⚠ Da controllare</div>
                      ) : null}
                    </td>

                    <td style={tdStyle}>{formatAdminDate(order.paid_at)}</td>

                    <td style={tdStyle}>
                      <div>{order.shipping_name || order.user?.name || "-"}</div>
                      <div style={{ opacity: 0.6, fontSize: 13 }}>{order.user?.email ?? ""}</div>
                    </td>

                    <td style={tdStyle}>
                      {order.shipping_city ? `${order.shipping_city}, ` : ""}
                      {getCountryName(order.shipping_country)}
                    </td>

                    <td style={tdStyle}>
                      {items.map((item) => (
                        <div key={item.id} style={{ fontSize: 14 }}>
                          {item.quantity} × {shipmentItemLabel(item)}
                        </div>
                      ))}
                    </td>

                    <td style={tdStyle}>{formatWeight(order.shipping_weight_grams)}</td>

                    <td style={tdStyle}>
                      <span style={{ ...badgeStyle, color: SHIPMENT_STATUS_COLORS[order.shipping_status] }}>
                        {SHIPMENT_STATUS_LABELS[order.shipping_status] ?? order.shipping_status}
                      </span>
                      {order.tracking_number ? (
                        <div style={{ opacity: 0.6, fontSize: 12, marginTop: 4 }}>{order.tracking_number}</div>
                      ) : null}
                    </td>

                    <td style={tdStyle}>
                      <Link href={`/admin/shipments/${order.id}`} style={linkStyle}>
                        Apri
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {lastPage > 1 ? (
        <div style={{ display: "flex", gap: 12, alignItems: "center", marginTop: 20 }}>
          {currentPage > 1 ? (
            <Link href={listHref(status, q, currentPage - 1)} className="btn">
              ← Precedente
            </Link>
          ) : null}
          <span style={{ opacity: 0.7 }}>
            Pagina {currentPage} di {lastPage}
          </span>
          {currentPage < lastPage ? (
            <Link href={listHref(status, q, currentPage + 1)} className="btn">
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

const badgeStyle: React.CSSProperties = {
  display: "inline-block",
  padding: "4px 10px",
  borderRadius: 999,
  border: "1px solid currentColor",
  fontSize: 13,
};

const linkStyle: React.CSSProperties = {
  textDecoration: "none",
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: 8,
  padding: "6px 10px",
};