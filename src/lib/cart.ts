import { clearStoreToken, getStoreToken } from "@/lib/storeAuth";

const CART_ORDER_KEY = "store_cart_order_id";

export type CartVariant = {
  id: number;
  name: string;
  price?: number | string | null;
  additional_cost?: number | string | null;
};

export type CartProduct = {
  id: number;
  name: string;
  description?: string | null;
  base_price?: number | string | null;
  price?: number | string | null;
  image_url?: string | null;
  type?: string | null;
};

export type CartItem = {
  id: number;
  quantity: number;
  unit_price?: number | string | null;
  subtotal?: number | string | null;
  product?: CartProduct | null;
  variant?: CartVariant | null;
};

export type CartOrder = {
  id: number;
  status?: string | null;
  total_amount?: number | string | null;
  payment_reference?: string | null;
  /** Codice sconto applicato (es. "TEST10"), null se nessuno */
  coupon_code?: string | null;
  /** Sconto in euro calcolato da Laravel sui soli prodotti scontati */
  discount_amount?: number | string | null;
  items?: CartItem[];
};

type CartApiResponse =
  | CartOrder
  | {
      success?: boolean;
      message?: string;
      data?: CartOrder | null;
      order?: CartOrder | null;
    };

/** Stati in cui l'ordine è ancora "il carrello" del cliente */
const CART_STATUSES = ["pending", "awaiting_payment"];

function getApiBase() {
  return "/api/store";
}

function getAuthHeaders() {
  const token = getStoreToken();

  if (!token) {
    throw new Error("Please log in to use the cart.");
  }

  return {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    ...init,
    headers: {
      ...getAuthHeaders(),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => null);

  // Sessione scaduta: esce dall'account
  if (res.status === 401) {
    clearStoreToken();
    clearStoredCartOrderId();
    throw new Error("Your session has expired. Please log in again.");
  }

  // Ordine non tuo o non più modificabile: si riparte con un carrello nuovo
  if (res.status === 403) {
    clearStoredCartOrderId();
    throw new Error("This cart is no longer available. Please try again.");
  }

  if (!res.ok) {
    const message = data?.message || data?.error || "Cart request failed.";
    throw new Error(message);
  }

  return data as T;
}

export function getStoredCartOrderId(): number | null {
  if (typeof window === "undefined") return null;

  const value = localStorage.getItem(CART_ORDER_KEY);
  if (!value) return null;

  const parsed = Number(value);
  return Number.isNaN(parsed) ? null : parsed;
}

export function setStoredCartOrderId(orderId: number): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_ORDER_KEY, String(orderId));
}

export function clearStoredCartOrderId(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(CART_ORDER_KEY);
}

function isCartOrder(value: unknown): value is CartOrder {
  return (
    typeof value === "object" &&
    value !== null &&
    "id" in value &&
    typeof (value as { id?: unknown }).id === "number"
  );
}

function extractOrder(payload: CartApiResponse | null): CartOrder | null {
  if (!payload) return null;
  if (isCartOrder(payload)) return payload;
  if ("data" in payload && payload.data && isCartOrder(payload.data)) return payload.data;
  if ("order" in payload && payload.order && isCartOrder(payload.order)) return payload.order;
  return null;
}

export function isOrderStillCart(order: CartOrder | null): boolean {
  return !!order && CART_STATUSES.includes(String(order.status ?? "pending"));
}

function toAmount(value: number | string | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const numeric = typeof value === "string" ? Number(value) : value;
  return Number.isNaN(numeric) ? 0 : numeric;
}

export function getCartItemUnitPrice(item: CartItem): number {
  const directUnit = item.unit_price;

  if (directUnit !== null && directUnit !== undefined && directUnit !== "") {
    const numeric = typeof directUnit === "string" ? Number(directUnit) : directUnit;
    if (!Number.isNaN(numeric)) return numeric;
  }

  const variantPrice = item.variant?.price;
  if (variantPrice !== null && variantPrice !== undefined && variantPrice !== "") {
    const numeric = typeof variantPrice === "string" ? Number(variantPrice) : variantPrice;
    if (!Number.isNaN(numeric)) return numeric;
  }

  const basePrice = item.product?.price ?? item.product?.base_price ?? 0;
  const additionalCost = item.variant?.additional_cost ?? 0;

  const base = typeof basePrice === "string" ? Number(basePrice) : Number(basePrice);
  const extra = typeof additionalCost === "string" ? Number(additionalCost) : Number(additionalCost);

  return (Number.isNaN(base) ? 0 : base) + (Number.isNaN(extra) ? 0 : extra);
}

export function getCartItemSubtotal(item: CartItem): number {
  if (item.subtotal !== undefined && item.subtotal !== null && item.subtotal !== "") {
    const numeric = Number(item.subtotal);
    if (!Number.isNaN(numeric)) return numeric;
  }

  return getCartItemUnitPrice(item) * Number(item.quantity || 0);
}

/** Quantità, totale prodotti, sconto del coupon e totale da pagare */
export function getCartTotals(order: CartOrder | null) {
  const items = order?.items ?? [];
  const quantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const subtotal = items.reduce((sum, item) => sum + getCartItemSubtotal(item), 0);
  const discount = order?.coupon_code ? Math.min(toAmount(order.discount_amount), subtotal) : 0;
  const total = Math.max(Math.round((subtotal - discount) * 100) / 100, 0);

  return { quantity, subtotal, discount, total };
}

export async function createCart(): Promise<CartOrder> {
  const result = await apiFetch<CartApiResponse>("/cart", { method: "POST" });
  const order = extractOrder(result);

  if (!order?.id) {
    throw new Error("Could not create the cart.");
  }

  setStoredCartOrderId(order.id);
  return order;
}

export async function getCart(orderId: number): Promise<CartOrder> {
  const result = await apiFetch<CartApiResponse>(`/cart/${orderId}`, { method: "GET" });
  const order = extractOrder(result);

  if (!order?.id) {
    throw new Error("Cart not found.");
  }

  return order;
}

export async function ensureCart(): Promise<CartOrder> {
  const storedId = getStoredCartOrderId();

  if (storedId) {
    try {
      const existing = await getCart(storedId);

      // Se l'ordine salvato è già stato pagato (o annullato), non è più un carrello
      if (isOrderStillCart(existing)) {
        return existing;
      }

      clearStoredCartOrderId();
    } catch {
      clearStoredCartOrderId();
    }
  }

  return createCart();
}

export async function addCartItem(params: {
  productId: number;
  quantity?: number;
  variantId?: number | null;
}): Promise<CartOrder> {
  const cart = await ensureCart();

  const result = await apiFetch<CartApiResponse>(`/cart/${cart.id}/items`, {
    method: "POST",
    body: JSON.stringify({
      product_id: params.productId,
      quantity: params.quantity ?? 1,
      variant_id: params.variantId ?? null,
    }),
  });

  const order = extractOrder(result);

  if (!order?.id) {
    throw new Error("Could not add the product.");
  }

  setStoredCartOrderId(order.id);
  return order;
}

export async function removeCartItem(orderId: number, itemId: number): Promise<CartOrder> {
  const result = await apiFetch<CartApiResponse>(`/cart/${orderId}/items/${itemId}`, {
    method: "DELETE",
  });

  const order = extractOrder(result);

  if (!order?.id) {
    throw new Error("Could not remove the product.");
  }

  setStoredCartOrderId(order.id);
  return order;
}

/** Applica un codice sconto al carrello. Se non è valido, l'errore contiene il motivo. */
export async function applyCartCoupon(orderId: number, code: string): Promise<CartOrder> {
  const result = await apiFetch<CartApiResponse>(`/cart/${orderId}/coupon`, {
    method: "POST",
    body: JSON.stringify({ code }),
  });

  const order = extractOrder(result);

  if (!order?.id) {
    throw new Error("Could not apply the discount code.");
  }

  return order;
}

/** Toglie il codice sconto dal carrello */
export async function removeCartCoupon(orderId: number): Promise<CartOrder> {
  const result = await apiFetch<CartApiResponse>(`/cart/${orderId}/coupon`, {
    method: "DELETE",
  });

  const order = extractOrder(result);

  if (!order?.id) {
    throw new Error("Could not remove the discount code.");
  }

  return order;
}

/** Annulla il pagamento in corso: il carrello torna modificabile */
export async function cancelCheckout(orderId: number): Promise<void> {
  await apiFetch(`/stripe/checkout/${orderId}/cancel`, { method: "POST" });
}