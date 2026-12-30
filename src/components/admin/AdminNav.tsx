"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Evento lanciato dalla pagina Messaggi quando cambia lo stato letto/non letto */
export const ADMIN_MESSAGES_CHANGED_EVENT = "admin:messages-changed";

type NavLink = {
  href: string;
  label: string;
  /** true = evidenziato solo sulla pagina esatta (la dashboard) */
  exact?: boolean;
  /** mostra il numero dei messaggi non letti */
  showUnread?: boolean;
};

const LINKS: NavLink[] = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/orders", label: "Ordini" },
  { href: "/admin/sales", label: "Vendite" },
  { href: "/admin/shipments", label: "Da spedire" },
  { href: "/admin/store-products", label: "Prodotti" },
  { href: "/admin/coupons", label: "Coupon" },
  { href: "/admin/shipping", label: "Spedizioni" },
  { href: "/admin/news", label: "News" },
  { href: "/admin/messages", label: "Messaggi", showUnread: true },
];

function isActive(pathname: string, link: NavLink): boolean {
  if (link.exact) return pathname === link.href;
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

/** Menu fisso in cima a tutte le pagine admin */
export default function AdminNav() {
  const pathname = usePathname() ?? "";
  const [unread, setUnread] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadUnread() {
      try {
        const res = await fetch("/api/admin/messages/unread-count", { cache: "no-store" });
        if (!res.ok) return;
        const data: { unread?: unknown } | null = await res.json().catch(() => null);
        if (!cancelled && typeof data?.unread === "number") setUnread(data.unread);
      } catch {
        // il menu funziona anche senza contatore
      }
    }

    loadUnread();
    window.addEventListener(ADMIN_MESSAGES_CHANGED_EVENT, loadUnread);

    return () => {
      cancelled = true;
      window.removeEventListener(ADMIN_MESSAGES_CHANGED_EVENT, loadUnread);
    };
  }, [pathname]);

  return (
    <nav
      aria-label="Menu admin"
      style={{
        display: "flex",
        gap: 8,
        flexWrap: "wrap",
        alignItems: "center",
        padding: "10px 12px",
        border: "1px solid rgba(255,255,255,0.1)",
        borderRadius: 14,
        background: "rgba(255,255,255,0.02)",
      }}
    >
      <strong style={{ marginRight: 8, fontSize: 14, opacity: 0.8 }}>Admin</strong>

      {LINKS.map((link) => {
        const active = isActive(pathname, link);
        const count = link.showUnread && unread ? unread : 0;

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              textDecoration: "none",
              fontSize: 14,
              border: `1px solid ${active ? "#ff0a78" : "transparent"}`,
              background: active ? "rgba(255,10,120,0.12)" : "transparent",
              opacity: active ? 1 : 0.8,
            }}
          >
            {link.label}
            {count > 0 ? (
              <span
                aria-label={`${count} da leggere`}
                style={{
                  marginLeft: 6,
                  padding: "1px 7px",
                  borderRadius: 999,
                  background: "#ffc400",
                  color: "#000",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                {count}
              </span>
            ) : null}
          </Link>
        );
      })}

      <Link
        href="/shop"
        style={{
          marginLeft: "auto",
          padding: "6px 12px",
          borderRadius: 999,
          textDecoration: "none",
          fontSize: 14,
          border: "1px solid rgba(255,255,255,0.15)",
        }}
      >
        Vai allo shop ↗
      </Link>
    </nav>
  );
}