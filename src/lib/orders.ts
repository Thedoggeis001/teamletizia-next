import { clearStoreToken, getStoreToken } from "@/lib/storeAuth";

export type OrderProduct = {
  id: number;
  name: string;
  description?: string | null;
  image_url?: string | null;
  type?: string | null;
};

export type OrderVariant = {
  id: number;
  name: string;
  price?: number | string | null;
  additional_cost?: number | string | null;
};

export type OrderItem = {
  id: number;
  product_id?: number | null;
  product_variant_id?: number | null;
  quantity: number;
  unit_price?: number | string | null;
  subtotal?: number | string | null;
  /** Nome del prodotto salvato al momento del pagamento */
  product_name?: string | null;
  /** Nome della variante salvato al momento del pagamento */
  variant_name?: string | null;
  product?: OrderProduct | null;
  variant?: OrderVariant | null;
};

export type UserOrder = {
  id: number;
  status?: string | null;
  total_amount?: number | string | null;
  discount_amount?: number | string | null;
  coupon_code?: string | null;
  payment_reference?: string | null;
  paid_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  /** Spedizione (solo ordini con prodotti fisici) */
  shipping_amount?: number | string | null;
  shipping_zone?: string | null;
  shipping_status?: string | null;
  shipping_name?: string | null;
  shipping_line1?: string | null;
  shipping_line2?: string | null;
  shipping_postal_code?: string | null;
  shipping_city?: string | null;
  shipping_country?: string | null;
  shipping_phone?: string | null;
  /** Tracking (inserito dall'admin quando spedisce) */
  shipping_carrier?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  items?: OrderItem[];
};

export type OrderKey = {
  id: number;
  product_id: number;
  order_id: number;
  key_value: string;
  is_used?: boolean;
  used_at?: string | null;
  created_at?: string | null;
  product?: {
    id: number;
    name: string;
  } | null;
};

type OrdersApiEnvelope<T> =
  | T
  | {
      success?: boolean;
      message?: string;
      data?: T | null;
      order?: T | null;
    };

function getApiBase() {
  return "/api/store";
}

function getAuthHeaders() {
  const token = getStoreToken();

  if (!token) {
    throw new Error("Please log in to see your orders.");
  }

  return {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
}

function extractPayload<T>(payload: OrdersApiEnvelope<T> | null): T | null {
  if (!payload) return null;

  if (Array.isArray(payload)) return payload as T;
  if (typeof payload !== "object") return payload as T;

  if ("data" in payload && payload.data !== undefined && payload.data !== null) {
    return payload.data as T;
  }

  if ("order" in payload && payload.order !== undefined && payload.order !== null) {
    return payload.order as T;
  }

  return payload as T;
}

async function ordersFetch<T>(path: string): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    method: "GET",
    headers: getAuthHeaders(),
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);

  if (res.status === 401) {
    clearStoreToken();
    throw new Error("Your session has expired. Please log in again.");
  }

  if (res.status === 403) {
    throw new Error("You don't have access to this order.");
  }

  if (res.status === 404) {
    throw new Error("Order not found.");
  }

  if (!res.ok) {
    throw new Error(data?.message || data?.error || "Could not load your orders.");
  }

  const extracted = extractPayload<T>(data);

  if (extracted === null || extracted === undefined) {
    throw new Error("Invalid response.");
  }

  return extracted;
}

export async function getOrders(): Promise<UserOrder[]> {
  return ordersFetch<UserOrder[]>("/orders");
}

export async function getOrder(orderId: number): Promise<UserOrder> {
  return ordersFetch<UserOrder>(`/orders/${orderId}`);
}

export async function getOrderKeys(orderId: number): Promise<OrderKey[]> {
  return ordersFetch<OrderKey[]>(`/orders/${orderId}/keys`);
}

/* =======================
 * HELPERS
 * ======================= */

export function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === "") return null;
  const numeric = typeof value === "string" ? Number(value) : value;
  return Number.isNaN(numeric) ? null : numeric;
}

export function formatOrderPrice(value: number | string | null | undefined) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(toNumber(value) ?? 0);
}

/**
 * Legge le date di Laravel: sia ISO ("2026-12-12T17:15:00.000000Z")
 * sia "2026-12-12 17:15:00" (salvate in UTC).
 */
export function parseOrderDate(value: string | null | undefined): Date | null {
  if (!value) return null;

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? `${value.replace(" ", "T")}Z`
    : value;

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatOrderDate(value: string | null | undefined) {
  if (!value) return "-";

  const date = parseOrderDate(value);

  if (!date) return value;

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** Data in cui l'ordine è stato pagato (per gli ordini vecchi, l'ultimo aggiornamento) */
export function getOrderPaidDate(order: UserOrder): string | null {
  if (order.paid_at) return order.paid_at;
  if (order.status === "paid") return order.updated_at ?? order.created_at ?? null;
  return null;
}

/** Pagamento vero tramite Stripe (i riferimenti Stripe iniziano con pi_ o cs_) */
export function isStripePayment(order: UserOrder): boolean {
  const ref = order.payment_reference ?? "";
  return ref.startsWith("pi_") || ref.startsWith("cs_");
}

export function getPaymentLabel(order: UserOrder): string {
  if (order.status !== "paid") return "-";
  return isStripePayment(order) ? "Card (Stripe)" : "Test payment (not charged)";
}

export function getOrderStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "paid":
      return "Paid";
    case "pending":
      return "In cart";
    case "awaiting_payment":
      return "Awaiting payment";
    case "failed":
      return "Payment failed";
    case "cancelled":
      return "Cancelled";
    default:
      return status ?? "-";
  }
}

/** L'ordine contiene prodotti da spedire? */
export function orderHasShipping(order: UserOrder): boolean {
  return (
    !!order.shipping_status ||
    !!order.shipping_country ||
    (order.items ?? []).some((item) => item.product?.type === "physical")
  );
}

/** Stato della spedizione per il cliente */
export function getShippingStatusLabel(status: string | null | undefined): string {
  switch (status) {
    case "to_ship":
      return "Preparing for shipment";
    case "shipped":
      return "Shipped";
    case "delivered":
      return "Delivered";
    default:
      return "-";
  }
}

/** Link di tracking sicuro (solo http/https), altrimenti null */
export function getSafeTrackingUrl(order: UserOrder): string | null {
  const url = order.tracking_url?.trim();
  return url && /^https?:\/\//i.test(url) ? url : null;
}

/** Nome del prodotto come era al momento dell'acquisto (se manca, quello attuale) */
export function getOrderItemName(item: OrderItem): string {
  return item.product_name || item.product?.name || "Product";
}

/** Nome della variante come era al momento dell'acquisto (se manca, quello attuale) */
export function getOrderItemVariantName(item: OrderItem): string | null {
  return item.variant_name || item.variant?.name || null;
}

export function getOrderItemUnitPrice(item: OrderItem): number {
  return toNumber(item.unit_price) ?? 0;
}

export function getOrderItemSubtotal(item: OrderItem): number {
  return toNumber(item.subtotal) ?? getOrderItemUnitPrice(item) * Number(item.quantity || 0);
}