import Link from "next/link";
import { prisma } from "@/lib/prisma";
import LogoutButton from "./logout-button";

export const dynamic = "force-dynamic";

type StockRow = {
  product_id: number;
  product_name: string;
  variant_id: number | null;
  variant_name: string | null;
  stock: number;
};

type DashboardData = {
  sales_last_30_days: { orders: number; revenue: number };
  stock: {
    threshold: number | null;
    out_of_stock_count: number;
    low_stock_count: number;
    out_of_stock: StockRow[];
    low_stock: StockRow[];
  };
  missing_keys: {
    orders_count: number;
    keys_missing: number;
    orders: { order_id: number; missing: number }[];
  };
};

const LIST_PREVIEW = 5;

const euroFormatter = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });

function formatEuro(value: number): string {
  return euroFormatter.format(Number.isFinite(value) ? value : 0);
}

/** GET verso Laravel (/api/admin/...); se qualcosa va storto la dashboard si apre lo stesso */
async function adminGetJson<T>(path: string): Promise<T | null> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase || !adminToken) return null;

  try {
    const res = await fetch(`${apiBase}/api/admin${path}`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      cache: "no-store",
    });

    if (!res.ok) return null;

    return ((await res.json().catch(() => null)) as T | null) ?? null;
  } catch {
    return null;
  }
}

async function getCounts(path: string): Promise<Record<string, number> | null> {
  const body = await adminGetJson<{ counts?: Record<string, number> }>(path);
  return body?.counts ?? null;
}

async function getDashboard(): Promise<DashboardData | null> {
  const body = await adminGetJson<{ data?: DashboardData }>("/dashboard");
  return body?.data ?? null;
}

/** Messaggi di contatto non letti (database del sito) */
async function getUnreadMessages(): Promise<number | null> {
  try {
    return await prisma.contactMessage.count({ where: { readAt: null } });
  } catch {
    return null;
  }
}

function stockLabel(row: StockRow): string {
  return row.variant_name ? `${row.product_name} (${row.variant_name})` : row.product_name;
}

export default async function AdminDashboardPage() {
  const [orderCounts, shipmentCounts, unreadMessages, dashboard] = await Promise.all([
    getCounts("/orders"),
    getCounts("/shipments"),
    getUnreadMessages(),
    getDashboard(),
  ]);

  const toCheck = orderCounts?.attention ?? null;
  const toShip = shipmentCounts?.to_ship ?? null;
  const paidOrders = orderCounts?.all ?? null;

  const sales = dashboard?.sales_last_30_days ?? null;
  const stock = dashboard?.stock ?? null;
  const missingKeys = dashboard?.missing_keys ?? null;

  const stockProblems = stock ? stock.out_of_stock_count + stock.low_stock_count : 0;

  return (
    <main style={{ maxWidth: 1100, margin: "28px auto 40px", padding: "0 16px" }}>
      <div
        style={{
          marginBottom: 28,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 16,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: 48 }}>Admin</h1>
          <p style={{ marginTop: 10, opacity: 0.8 }}>
            Pannello di gestione del negozio e dei contenuti.
          </p>
        </div>

        <LogoutButton />
      </div>

      <h2 style={sectionTitleStyle}>Da tenere d&apos;occhio</h2>

      <section style={gridStyle}>
        <AdminCard
          title="Ordini"
          description="Tutti gli ordini pagati, controllo delle segnalazioni, note interne e key mancanti."
          href={toCheck ? "/admin/orders?filter=attention" : "/admin/orders"}
          cta="Apri ordini"
          badge={
            toCheck === null
              ? null
              : toCheck > 0
                ? { text: `${toCheck} da controllare`, tone: "warning" }
                : { text: `${paidOrders ?? 0} pagati`, tone: "neutral" }
          }
        />

        <AdminCard
          title="Ordini da spedire"
          description="Pacchi da preparare: indirizzo, contenuto, corriere e tracking."
          href="/admin/shipments"
          cta="Apri spedizioni"
          badge={
            toShip === null
              ? null
              : toShip > 0
                ? { text: `${toShip} da spedire`, tone: "warning" }
                : { text: "Niente da spedire", tone: "ok" }
          }
        />

        <AdminCard
          title="Vendite"
          description={
            sales
              ? `Ultimi 30 giorni: ${sales.orders} ${sales.orders === 1 ? "ordine pagato" : "ordini pagati"}. Incassi per periodo, grafico e prodotti più venduti.`
              : "Incassi per periodo, grafico degli ultimi 30 giorni e prodotti più venduti."
          }
          href="/admin/sales"
          cta="Apri vendite"
          badge={sales ? { text: `${formatEuro(sales.revenue)} · 30 gg`, tone: "neutral" } : null}
        />

        <AdminCard
          title="Magazzino"
          description={
            stock && stock.threshold === null
              ? 'Prodotti fisici esauriti. Imposta la soglia "Only X left" in Prodotti per vedere anche quelli in esaurimento.'
              : 'Prodotti fisici esauriti o sotto la soglia "Only X left".'
          }
          href="/admin/store-products"
          cta="Apri prodotti"
          badge={
            stock === null
              ? null
              : stockProblems > 0
                ? {
                    text: [
                      stock.out_of_stock_count > 0 ? `${stock.out_of_stock_count} esauriti` : null,
                      stock.low_stock_count > 0 ? `${stock.low_stock_count} in esaurimento` : null,
                    ]
                      .filter(Boolean)
                      .join(" · "),
                    tone: "warning",
                  }
                : { text: "Tutto disponibile", tone: "ok" }
          }
        >
          {stock && stockProblems > 0 ? (
            <ul style={listStyle}>
              {stock.out_of_stock.slice(0, LIST_PREVIEW).map((row) => (
                <li key={`out-${row.product_id}-${row.variant_id ?? "p"}`}>
                  <Link href={`/admin/store-products/${row.product_id}/edit`} style={listLinkStyle}>
                    {stockLabel(row)}
                  </Link>{" "}
                  <span style={{ color: "#ff8080" }}>esaurito</span>
                </li>
              ))}
              {stock.low_stock.slice(0, LIST_PREVIEW).map((row) => (
                <li key={`low-${row.product_id}-${row.variant_id ?? "p"}`}>
                  <Link href={`/admin/store-products/${row.product_id}/edit`} style={listLinkStyle}>
                    {stockLabel(row)}
                  </Link>{" "}
                  <span style={{ color: "#ffc400" }}>ne restano {row.stock}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </AdminCard>

        <AdminCard
          title="Key mancanti"
          description="Ordini digitali pagati che aspettano ancora una key: caricala nel prodotto e assegnala dall'ordine."
          href={missingKeys && missingKeys.orders_count > 0 ? `/admin/orders/${missingKeys.orders[0]?.order_id}` : "/admin/orders?filter=digital"}
          cta={missingKeys && missingKeys.orders_count > 0 ? "Apri il primo ordine" : "Apri ordini digitali"}
          badge={
            missingKeys === null
              ? null
              : missingKeys.keys_missing > 0
                ? {
                    text: `${missingKeys.keys_missing} key in ${missingKeys.orders_count} ${missingKeys.orders_count === 1 ? "ordine" : "ordini"}`,
                    tone: "warning",
                  }
                : { text: "Nessuna key mancante", tone: "ok" }
          }
        >
          {missingKeys && missingKeys.orders.length > 0 ? (
            <ul style={listStyle}>
              {missingKeys.orders.slice(0, LIST_PREVIEW).map((row) => (
                <li key={row.order_id}>
                  <Link href={`/admin/orders/${row.order_id}`} style={listLinkStyle}>
                    Ordine #{row.order_id}
                  </Link>{" "}
                  <span style={{ color: "#ffc400" }}>
                    {row.missing} {row.missing === 1 ? "key" : "key"} da assegnare
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </AdminCard>

        <AdminCard
          title="Messaggi"
          description="Messaggi arrivati dal modulo Contact: leggi, rispondi via email, elimina."
          href={unreadMessages ? "/admin/messages?filter=unread" : "/admin/messages"}
          cta="Apri messaggi"
          badge={
            unreadMessages === null
              ? null
              : unreadMessages > 0
                ? { text: `${unreadMessages} da leggere`, tone: "warning" }
                : { text: "Nessun messaggio nuovo", tone: "ok" }
          }
        />
      </section>

      {dashboard === null ? (
        <p style={{ fontSize: 13, opacity: 0.6, marginTop: 10 }}>
          Vendite, magazzino e key mancanti non disponibili: il negozio (Laravel) non ha risposto.
        </p>
      ) : null}

      <h2 style={{ ...sectionTitleStyle, marginTop: 32 }}>Negozio</h2>

      <section style={gridStyle}>
        <AdminCard
          title="Prodotti store"
          description="Prodotti, varianti, magazzino, key digitali e avviso &quot;Only X left&quot;."
          href="/admin/store-products"
          cta="Apri prodotti"
        />

        <AdminCard
          title="Nuovo prodotto"
          description="Crea una nuova scheda prodotto con immagine, prezzo, peso e quantità."
          href="/admin/store-products/new"
          cta="Crea prodotto"
        />

        <AdminCard
          title="Coupon"
          description="Codici sconto in percentuale o a importo fisso, con date e limiti."
          href="/admin/coupons"
          cta="Apri coupon"
        />

        <AdminCard
          title="Spedizioni"
          description="Fasce di peso, prezzi per Italia, Europa e mondo, soglie di spedizione gratuita."
          href="/admin/shipping"
          cta="Apri tariffe"
        />
      </section>

      <h2 style={{ ...sectionTitleStyle, marginTop: 32 }}>Contenuti e strumenti</h2>

      <section style={gridStyle}>
        <AdminCard
          title="News"
          description="Scrivi, modifica e pubblica le news del sito."
          href="/admin/news"
          cta="Apri news"
        />

        <AdminCard
          title="Upload test"
          description="Area tecnica per provare il caricamento delle immagini."
          href="/admin/upload-test"
          cta="Apri upload test"
        />
      </section>
    </main>
  );
}

type Badge = { text: string; tone: "warning" | "ok" | "neutral" };

const BADGE_COLORS: Record<Badge["tone"], string> = {
  warning: "#ffc400",
  ok: "#7dff9b",
  neutral: "rgba(255,255,255,0.7)",
};

function AdminCard({
  title,
  description,
  href,
  cta,
  badge = null,
  children,
}: {
  title: string;
  description: string;
  href: string;
  cta: string;
  badge?: Badge | null;
  children?: React.ReactNode;
}) {
  return (
    <div
      style={{
        border: `1px solid ${badge?.tone === "warning" ? "rgba(255,196,0,0.45)" : "rgba(255,255,255,0.12)"}`,
        borderRadius: 18,
        padding: 20,
        background: "rgba(255,255,255,0.02)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <h3 style={{ margin: "0 0 10px", fontSize: 22 }}>{title}</h3>

        {badge ? (
          <span
            style={{
              flexShrink: 0,
              padding: "4px 10px",
              borderRadius: 999,
              border: "1px solid currentColor",
              fontSize: 12,
              fontWeight: 700,
              color: BADGE_COLORS[badge.tone],
              textAlign: "right",
            }}
          >
            {badge.text}
          </span>
        ) : null}
      </div>

      <p style={{ opacity: 0.8, lineHeight: 1.5, margin: "0 0 14px", flex: 1 }}>
        {description.replace(/&quot;/g, '"')}
      </p>

      {children}

      <div>
        <Link
          href={href}
          style={{
            display: "inline-block",
            padding: "10px 14px",
            border: "1px solid #ff0a78",
            borderRadius: 10,
            textDecoration: "none",
          }}
        >
          {cta}
        </Link>
      </div>
    </div>
  );
}

const sectionTitleStyle: React.CSSProperties = {
  margin: "0 0 14px",
  fontSize: 14,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.6,
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: 16,
};

const listStyle: React.CSSProperties = {
  margin: "0 0 14px",
  paddingLeft: 18,
  fontSize: 14,
  lineHeight: 1.7,
};

const listLinkStyle: React.CSSProperties = {
  textDecoration: "underline",
  textUnderlineOffset: 3,
};