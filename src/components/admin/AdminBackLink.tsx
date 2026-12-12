"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

/** Nomi delle pagine admin principali */
const LABELS: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/coupons": "Coupon",
  "/admin/orders": "Ordini",
  "/admin/shipping": "Spedizioni",
  "/admin/shipments": "Ordini da spedire",
  "/admin/store-products": "Prodotti",
  "/admin/news": "News",
};

function labelFor(target: string): string {
  const path = target.split("?")[0];

  if (LABELS[path]) return LABELS[path];
  if (/^\/admin\/store-products\/\d+\/edit$/.test(path)) return "Prodotto";

  return "Indietro";
}

/** Accetta solo indirizzi interni dell'admin */
function safeAdminPath(value: string | null): string | null {
  if (value && value.startsWith("/admin") && !value.startsWith("//")) return value;
  return null;
}

/**
 * Pagina "sopra" quella attuale:
 * /admin/coupons/5/edit -> /admin/coupons
 * /admin/coupons/new    -> /admin/coupons
 * /admin/orders/12      -> /admin/orders
 * /admin/coupons        -> /admin
 */
function parentOf(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);

  if (segments.length <= 1) return null; // dashboard: niente freccia

  const last = segments[segments.length - 1];
  const beforeLast = segments[segments.length - 2];

  let parent =
    last === "edit" && /^\d+$/.test(beforeLast) ? segments.slice(0, -2) : segments.slice(0, -1);

  // /admin/coupons/5 -> /admin/coupons
  if (parent.length > 2 && /^\d+$/.test(parent[parent.length - 1])) {
    parent = parent.slice(0, -1);
  }

  return "/" + parent.join("/");
}

export default function AdminBackLink() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  if (!pathname) return null;

  // Se la pagina sa da dove arrivo (es. coupon aperto dalla pagina di un prodotto), torno lì
  let target = safeAdminPath(searchParams.get("returnTo"));

  const product = searchParams.get("product");
  if (!target && pathname === "/admin/coupons/new" && product && /^\d+$/.test(product)) {
    target = `/admin/store-products/${product}/edit`;
  }

  target = target ?? parentOf(pathname);

  if (!target) return null;

  return (
    <Link
      href={target}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 14px",
        border: "1px solid rgba(255,255,255,0.18)",
        borderRadius: 999,
        textDecoration: "none",
        fontSize: 14,
        opacity: 0.9,
      }}
    >
      <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1 }}>
        {"\u2190"}
      </span>
      Torna a {labelFor(target)}
    </Link>
  );
}