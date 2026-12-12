"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavLink = {
  href: string;
  label: string;
  /** true = evidenziato solo sulla pagina esatta (la dashboard) */
  exact?: boolean;
};

const LINKS: NavLink[] = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/orders", label: "Ordini" },
  { href: "/admin/shipments", label: "Da spedire" },
  { href: "/admin/store-products", label: "Prodotti" },
  { href: "/admin/coupons", label: "Coupon" },
  { href: "/admin/shipping", label: "Spedizioni" },
  { href: "/admin/news", label: "News" },
];

function isActive(pathname: string, link: NavLink): boolean {
  if (link.exact) return pathname === link.href;
  return pathname === link.href || pathname.startsWith(`${link.href}/`);
}

/** Menu fisso in cima a tutte le pagine admin */
export default function AdminNav() {
  const pathname = usePathname() ?? "";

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