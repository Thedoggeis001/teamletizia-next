import Link from "next/link";
import { prisma } from "@/lib/prisma";
import LogoutButton from "./logout-button";

export const dynamic = "force-dynamic";

type CountsResponse = {
  counts?: Record<string, number>;
};

/** Legge i contatori da Laravel; se qualcosa va storto la dashboard si apre lo stesso */
async function getCounts(path: string): Promise<Record<string, number> | null> {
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

    const data: CountsResponse | null = await res.json().catch(() => null);
    return data?.counts ?? null;
  } catch {
    return null;
  }
}

/** Messaggi di contatto non letti (database del sito) */
async function getUnreadMessages(): Promise<number | null> {
  try {
    return await prisma.contactMessage.count({ where: { readAt: null } });
  } catch {
    return null;
  }
}

export default async function AdminDashboardPage() {
  const [orderCounts, shipmentCounts, unreadMessages] = await Promise.all([
    getCounts("/orders"),
    getCounts("/shipments"),
    getUnreadMessages(),
  ]);

  const toCheck = orderCounts?.attention ?? null;
  const toShip = shipmentCounts?.to_ship ?? null;
  const paidOrders = orderCounts?.all ?? null;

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

      <h2 style={sectionTitleStyle}>Negozio</h2>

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
}: {
  title: string;
  description: string;
  href: string;
  cta: string;
  badge?: Badge | null;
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
            }}
          >
            {badge.text}
          </span>
        ) : null}
      </div>

      <p style={{ opacity: 0.8, lineHeight: 1.5, margin: "0 0 14px", flex: 1 }}>
        {description.replace(/&quot;/g, '"')}
      </p>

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