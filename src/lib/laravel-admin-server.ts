import "server-only";
import type { CouponFormProduct } from "@/lib/admin-coupons";

/**
 * GET verso Laravel (/api/admin/...) dalle pagine admin lato server.
 * Restituisce il campo "data" della risposta, null se 404.
 */
export async function laravelAdminGet<T>(path: string): Promise<T | null> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase) throw new Error("NEXT_PUBLIC_API_URL mancante");
  if (!adminToken) throw new Error("LARAVEL_ADMIN_TOKEN mancante");

  const res = await fetch(`${apiBase}/api/admin${path}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${adminToken}`,
    },
    cache: "no-store",
  });

  const body = (await res.json().catch(() => null)) as { data?: T; message?: string } | null;

  if (res.status === 404) return null;

  if (!res.ok) {
    console.error(`ADMIN GET ERROR ${path}:`, body);
    throw new Error(body?.message || `Errore caricamento (${res.status})`);
  }

  return (body?.data ?? null) as T | null;
}

type ProductRow = {
  id: number | string;
  name: string;
  type: string;
  is_active: boolean;
};

/** Tutti i prodotti (max 100) per le caselle del modulo coupon */
export async function getProductsForCoupons(): Promise<CouponFormProduct[]> {
  const data = await laravelAdminGet<{ data?: ProductRow[] } | ProductRow[]>("/products?per_page=100");
  const list = Array.isArray(data) ? data : data?.data ?? [];

  return list.map((product) => ({
    id: Number(product.id),
    name: product.name,
    type: product.type,
    is_active: Boolean(product.is_active),
  }));
}