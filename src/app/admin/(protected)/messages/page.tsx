import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireAdminForPage } from "@/lib/admin-auth";
import MessageActions from "./MessageActions";

export const dynamic = "force-dynamic";

type Filter = "all" | "unread" | "read";

const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Tutti" },
  { value: "unread", label: "Da leggere" },
  { value: "read", label: "Letti" },
];

const PAGE_SIZE = 100;
const REPLY_SUBJECT = "Re: your message to Team Letizia";

function parseFilter(value: string | string[] | undefined): Filter {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "unread" || v === "read" ? v : "all";
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  }).format(date);
}

function buildReplyHref(email: string, name: string, message: string): string {
  const quoted = message
    .slice(0, 1200)
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");

  const body = `Hi ${name},\n\n\n\n---\n${quoted}`;
  const to = encodeURIComponent(email).replace(/%40/g, "@");

  return `mailto:${to}?subject=${encodeURIComponent(REPLY_SUBJECT)}&body=${encodeURIComponent(body)}`;
}

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdminForPage();

  const params = await searchParams;
  const filter = parseFilter(params.filter);

  const where =
    filter === "unread"
      ? { readAt: null }
      : filter === "read"
        ? { readAt: { not: null } }
        : {};

  const [messages, total, unread] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        message: true,
        lang: true,
        readAt: true,
        createdAt: true,
      },
    }),
    prisma.contactMessage.count(),
    prisma.contactMessage.count({ where: { readAt: null } }),
  ]);

  const counts: Record<Filter, number> = {
    all: total,
    unread,
    read: total - unread,
  };

  return (
    <main style={{ maxWidth: 1100, margin: "28px auto 40px", padding: "0 16px" }}>
      <h1 style={{ margin: 0, fontSize: 40 }}>Messaggi</h1>
      <p style={{ marginTop: 10, opacity: 0.8 }}>
        Messaggi arrivati dal modulo Contact del sito.
      </p>

      <nav style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "20px 0" }}>
        {FILTERS.map((f) => {
          const active = f.value === filter;
          return (
            <Link
              key={f.value}
              href={f.value === "all" ? "/admin/messages" : `/admin/messages?filter=${f.value}`}
              aria-current={active ? "page" : undefined}
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                textDecoration: "none",
                fontSize: 14,
                border: `1px solid ${active ? "#ff0a78" : "rgba(255,255,255,0.15)"}`,
                background: active ? "rgba(255,10,120,0.12)" : "transparent",
              }}
            >
              {f.label} ({counts[f.value]})
            </Link>
          );
        })}
      </nav>

      {messages.length === 0 ? (
        <p style={{ opacity: 0.7 }}>
          {filter === "unread" ? "Nessun messaggio da leggere. 🎉" : "Nessun messaggio."}
        </p>
      ) : (
        <div style={{ display: "grid", gap: 14 }}>
          {messages.map((m) => {
            const isRead = m.readAt !== null;

            return (
              <article
                key={m.id}
                style={{
                  border: `1px solid ${isRead ? "rgba(255,255,255,0.12)" : "rgba(255,196,0,0.45)"}`,
                  borderRadius: 16,
                  padding: 18,
                  background: "rgba(255,255,255,0.02)",
                }}
              >
                <header
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: 18 }}>{m.name}</strong>{" "}
                    {!isRead ? <span style={newBadge}>NUOVO</span> : null}
                    <div style={{ fontSize: 14, opacity: 0.8, marginTop: 4 }}>{m.email}</div>
                  </div>

                  <div style={{ fontSize: 13, opacity: 0.7, textAlign: "right" }}>
                    <div>{formatDate(m.createdAt)}</div>
                    {m.lang ? <div>Lingua: {m.lang}</div> : null}
                    {m.readAt ? <div>Letto il {formatDate(m.readAt)}</div> : null}
                  </div>
                </header>

                <p
                  style={{
                    whiteSpace: "pre-wrap",
                    overflowWrap: "anywhere",
                    lineHeight: 1.5,
                    margin: "0 0 14px",
                  }}
                >
                  {m.message}
                </p>

                <MessageActions
                  id={m.id}
                  isRead={isRead}
                  replyHref={buildReplyHref(m.email, m.name, m.message)}
                />
              </article>
            );
          })}
        </div>
      )}

      {counts[filter] > PAGE_SIZE ? (
        <p style={{ marginTop: 16, fontSize: 13, opacity: 0.7 }}>
          Mostrati i {PAGE_SIZE} messaggi più recenti su {counts[filter]}.
        </p>
      ) : null}
    </main>
  );
}

const newBadge: React.CSSProperties = {
  marginLeft: 6,
  padding: "2px 8px",
  borderRadius: 999,
  border: "1px solid currentColor",
  fontSize: 11,
  fontWeight: 700,
  color: "#ffc400",
};