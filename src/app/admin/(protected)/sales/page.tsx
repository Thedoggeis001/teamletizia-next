import Link from "next/link";
import { requireAdminForPage } from "@/lib/admin-auth";
import { laravelAdminGet } from "@/lib/laravel-admin-server";

export const dynamic = "force-dynamic";

type PeriodKey = "today" | "last_7_days" | "last_30_days" | "all_time";

type PeriodSummary = {
  orders: number;
  revenue: number;
  average_order: number;
  discounts: number;
  shipping: number;
};

type DailyRow = {
  date: string;
  orders: number;
  revenue: number;
};

type TopProduct = {
  product_id: number;
  name: string;
  type: string | null;
  units_sold: number;
  gross_revenue: number;
};

type SalesData = {
  currency: string;
  timezone: string;
  generated_at: string;
  periods: Record<PeriodKey, PeriodSummary>;
  daily: DailyRow[];
  top_products: {
    last_30_days: TopProduct[];
    all_time: TopProduct[];
  };
  orders_without_payment_date: number;
};

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Oggi" },
  { key: "last_7_days", label: "Ultimi 7 giorni" },
  { key: "last_30_days", label: "Ultimi 30 giorni" },
  { key: "all_time", label: "Totale" },
];

const euroFormatter = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

function formatEuro(value: number): string {
  return euroFormatter.format(Number.isFinite(value) ? value : 0);
}

/** "2026-12-30" → "30 dic" (la data arriva già calcolata sull'ora italiana) */
function formatDay(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return date;

  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
}

function typeLabel(type: string | null): string {
  if (type === "physical") return "Fisico";
  if (type === "digital") return "Digitale";
  return "-";
}

export default async function AdminSalesPage() {
  await requireAdminForPage();

  let sales: SalesData | null = null;
  let error = "";

  try {
    sales = await laravelAdminGet<SalesData>("/sales");
  } catch (e) {
    error = e instanceof Error ? e.message : "Errore nel caricamento delle vendite.";
  }

  return (
    <main style={{ maxWidth: 1100, margin: "28px auto 40px", padding: "0 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 40 }}>Vendite</h1>
        <Link href="/admin/orders" className="btn">
          Vai agli ordini
        </Link>
      </div>

      <p style={{ marginTop: 10, opacity: 0.8 }}>
        Solo ordini pagati. Giorni calcolati sull&apos;ora italiana.
      </p>
      <p style={{ marginTop: 4, fontSize: 13, opacity: 0.6 }}>
        Negozio dimostrativo: sono pagamenti di prova di Stripe in modalità test, nessun incasso reale.
      </p>

      {error || !sales ? (
        <div style={{ ...boxStyle, borderColor: "rgba(255,80,80,0.5)", color: "#ff8080", marginTop: 20 }}>
          {error || "Nessun dato disponibile."}
        </div>
      ) : (
        <>
          {/* ===== Periodi ===== */}
          <section style={{ ...gridStyle, marginTop: 24 }}>
            {PERIODS.map(({ key, label }) => {
              const period = sales.periods[key];

              return (
                <div key={key} style={boxStyle}>
                  <div style={{ fontSize: 13, letterSpacing: "0.08em", textTransform: "uppercase", opacity: 0.6 }}>
                    {label}
                  </div>
                  <div style={{ fontSize: 30, fontWeight: 700, margin: "8px 0 6px" }}>
                    {formatEuro(period.revenue)}
                  </div>
                  <div style={{ fontSize: 14, opacity: 0.85 }}>
                    {period.orders} {period.orders === 1 ? "ordine" : "ordini"}
                    {period.orders > 0 ? ` · scontrino medio ${formatEuro(period.average_order)}` : ""}
                  </div>
                  <div style={{ fontSize: 13, opacity: 0.6, marginTop: 6, lineHeight: 1.5 }}>
                    Sconti coupon: {formatEuro(period.discounts)}
                    <br />
                    Spedizioni incassate: {formatEuro(period.shipping)}
                  </div>
                </div>
              );
            })}
          </section>

          {sales.orders_without_payment_date > 0 ? (
            <p style={{ fontSize: 13, opacity: 0.6, marginTop: 10 }}>
              {sales.orders_without_payment_date}{" "}
              {sales.orders_without_payment_date === 1 ? "ordine vecchio" : "ordini vecchi"} senza data di pagamento
              (checkout di prova iniziale): {sales.orders_without_payment_date === 1 ? "conta" : "contano"} solo
              nel Totale.
            </p>
          ) : null}

          {/* ===== Grafico 30 giorni ===== */}
          <DailyChart days={sales.daily} />

          {/* ===== Prodotti più venduti ===== */}
          <h2 style={sectionTitleStyle}>Prodotti più venduti</h2>
          <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>
            <TopProductsTable title="Ultimi 30 giorni" products={sales.top_products.last_30_days} />
            <TopProductsTable title="Da sempre" products={sales.top_products.all_time} />
          </section>
          <p style={{ fontSize: 13, opacity: 0.6, marginTop: 10 }}>
            Incasso lordo = prezzo × quantità, prima degli sconti e senza spedizione.
          </p>
        </>
      )}
    </main>
  );
}

function DailyChart({ days }: { days: DailyRow[] }) {
  const max = Math.max(0, ...days.map((day) => day.revenue));
  const total = days.reduce((sum, day) => sum + day.revenue, 0);
  const orders = days.reduce((sum, day) => sum + day.orders, 0);

  return (
    <section style={{ ...boxStyle, marginTop: 24 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <strong>Incasso giorno per giorno (ultimi 30 giorni)</strong>
        <span style={{ fontSize: 14, opacity: 0.8 }}>
          {formatEuro(total)} · {orders} {orders === 1 ? "ordine" : "ordini"}
        </span>
      </div>

      {max === 0 ? (
        <p style={{ opacity: 0.7, margin: 0 }}>Nessuna vendita negli ultimi 30 giorni.</p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`Grafico dell'incasso degli ultimi 30 giorni, totale ${formatEuro(total)}`}
            style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 160 }}
          >
            {days.map((day) => {
              const height = day.revenue > 0 ? Math.max((day.revenue / max) * 100, 3) : 0;

              return (
                <div
                  key={day.date}
                  title={`${formatDay(day.date)}: ${formatEuro(day.revenue)} (${day.orders} ${day.orders === 1 ? "ordine" : "ordini"})`}
                  style={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}
                >
                  <div
                    style={{
                      width: "100%",
                      height: `${height}%`,
                      minHeight: day.revenue > 0 ? 3 : 1,
                      borderRadius: "4px 4px 0 0",
                      background: day.revenue > 0 ? "#ff0a78" : "rgba(255,255,255,0.08)",
                    }}
                  />
                </div>
              );
            })}
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, opacity: 0.6, marginTop: 8 }}>
            <span>{days[0] ? formatDay(days[0].date) : ""}</span>
            <span>{days[14] ? formatDay(days[14].date) : ""}</span>
            <span>{days.length ? formatDay(days[days.length - 1].date) : ""}</span>
          </div>
          <p style={{ fontSize: 12, opacity: 0.5, margin: "8px 0 0" }}>
            Passa il mouse su una barra per vedere il giorno.
          </p>
        </>
      )}
    </section>
  );
}

function TopProductsTable({ title, products }: { title: string; products: TopProduct[] }) {
  return (
    <div style={boxStyle}>
      <strong>{title}</strong>

      {products.length === 0 ? (
        <p style={{ opacity: 0.7, marginBottom: 0 }}>Nessuna vendita.</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 10 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th style={thStyle}>#</th>
                <th style={thStyle}>Prodotto</th>
                <th style={thStyle}>Tipo</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Pezzi</th>
                <th style={{ ...thStyle, textAlign: "right" }}>Incasso lordo</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product, index) => (
                <tr key={product.product_id}>
                  <td style={tdStyle}>{index + 1}</td>
                  <td style={tdStyle}>{product.name}</td>
                  <td style={{ ...tdStyle, opacity: 0.7 }}>{typeLabel(product.type)}</td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>{product.units_sold}</td>
                  <td style={{ ...tdStyle, textAlign: "right" }}>{formatEuro(product.gross_revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const boxStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 16,
  padding: 18,
  background: "rgba(255,255,255,0.02)",
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 16,
};

const sectionTitleStyle: React.CSSProperties = {
  margin: "32px 0 14px",
  fontSize: 14,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.6,
};

const thStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.15)",
  padding: "8px 6px",
  fontSize: 13,
  opacity: 0.8,
};

const tdStyle: React.CSSProperties = {
  borderBottom: "1px solid rgba(255,255,255,0.08)",
  padding: "8px 6px",
  fontSize: 14,
};