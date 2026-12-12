/* Tipi e funzioni di formato per i coupon nell'admin (usabili lato server e lato browser). */

export type CouponProduct = { id: number; name: string };

export type CouponStatus = "active" | "inactive" | "scheduled" | "expired";

export type AdminCoupon = {
  id: number;
  code: string;
  description: string | null;
  discount_type: "percent" | "fixed";
  discount_value: number;
  starts_at: string | null;
  ends_at: string | null;
  min_order_amount: number | null;
  once_per_customer: boolean;
  is_active: boolean;
  status: CouponStatus;
  paid_uses: number;
  products: CouponProduct[];
  product_ids: number[];
  /** Solo nella sezione Coupon della pagina prodotto */
  applies?: boolean;
};

/** Prodotto mostrato tra le caselle del modulo coupon */
export type CouponFormProduct = {
  id: number;
  name: string;
  type: string;
  is_active: boolean;
};

export type ApiError = {
  ok?: boolean;
  error?: string;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
    [key: string]: unknown;
  };
};

export function apiErrorMessage(data: ApiError | null, fallback: string): string {
  const errors = data?.laravelBody?.errors;

  if (errors) {
    const list = Array.from(new Set(Object.values(errors).flat())).slice(0, 4);
    if (list.length) return list.join(" | ");
  }

  return data?.laravelBody?.message || data?.error || fallback;
}

export const COUPON_STATUS_LABELS: Record<CouponStatus, string> = {
  active: "Attivo",
  inactive: "Disattivato",
  scheduled: "Programmato",
  expired: "Scaduto",
};

export const COUPON_STATUS_COLORS: Record<CouponStatus, string> = {
  active: "#7dff9b",
  inactive: "rgba(255,255,255,0.55)",
  scheduled: "#ffc400",
  expired: "#ff6b81",
};

function formatNumber(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

/** "-20%" oppure "-€5.00" */
export function formatCouponValue(coupon: Pick<AdminCoupon, "discount_type" | "discount_value">): string {
  return coupon.discount_type === "percent"
    ? `-${formatNumber(coupon.discount_value)}%`
    : `-€${coupon.discount_value.toFixed(2)}`;
}

export function formatCouponDate(iso: string | null): string {
  if (!iso) return "-";

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  }).format(date);
}

export function formatCouponPeriod(coupon: Pick<AdminCoupon, "starts_at" | "ends_at">): string {
  if (!coupon.starts_at && !coupon.ends_at) return "Sempre valido";
  if (coupon.starts_at && coupon.ends_at) {
    return `${formatCouponDate(coupon.starts_at)} - ${formatCouponDate(coupon.ends_at)}`;
  }
  if (coupon.starts_at) return `Dal ${formatCouponDate(coupon.starts_at)}`;
  return `Fino al ${formatCouponDate(coupon.ends_at)}`;
}

/** Data ISO -> valore per <input type="datetime-local"> (ora del browser) */
export function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (n: number) => String(n).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Valore di <input type="datetime-local"> -> data ISO (o null se vuoto) */
export function localInputToIso(value: string): string | null {
  if (!value) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}