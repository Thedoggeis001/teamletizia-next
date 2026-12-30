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

/** Indirizzo di spedizione (paese = codice ISO a 2 lettere, es. "IT") */
export type ShippingAddress = {
  name: string;
  line1: string;
  line2?: string | null;
  postal_code: string;
  city: string;
  country: string;
  phone?: string | null;
};

/** Preventivo di spedizione calcolato da Laravel */
export type ShippingQuote = {
  requires_shipping: boolean;
  country?: string | null;
  zone?: string | null;
  weight_grams?: number | null;
  cost?: number | string | null;
  /** Costo da pagare: null se la spedizione non è disponibile */
  amount?: number | string | null;
  is_free?: boolean;
  free_shipping_threshold?: number | string | null;
  amount_to_free_shipping?: number | string | null;
};

export type CartShipping = {
  address: ShippingAddress | null;
  suggested_address?: ShippingAddress | null;
  quote: ShippingQuote | null;
};

type CartApiResponse =
  | CartOrder
  | {
      success?: boolean;
      message?: string;
      data?: CartOrder | null;
      order?: CartOrder | null;
    };

type ShippingApiResponse = {
  success?: boolean;
  message?: string;
  data?: Partial<CartShipping> | null;
};

/** Stati in cui l'ordine è ancora "il carrello" del cliente */
const CART_STATUSES = ["pending", "awaiting_payment"];

/** Codice che Laravel manda quando l'email del cliente non è ancora confermata */
export const EMAIL_NOT_VERIFIED_CODE = "email_not_verified";

/** Errore "email non confermata": il carrello resta com'è */
export class EmailNotVerifiedError extends Error {
  readonly code = EMAIL_NOT_VERIFIED_CODE;
}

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

/** Messaggio di errore leggibile: prima gli errori dei campi, poi il messaggio generale */
function getErrorMessage(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const payload = data as { errors?: unknown; message?: unknown; error?: unknown };

    if (payload.errors && typeof payload.errors === "object") {
      const lines = Object.values(payload.errors as Record<string, unknown>)
        .flat()
        .filter((line): line is string => typeof line === "string");

      if (lines.length > 0) return lines.join(" ");
    }

    if (typeof payload.message === "string" && payload.message) return payload.message;
    if (typeof payload.error === "string" && payload.error) return payload.error;
  }

  return fallback;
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

  if (res.status === 403) {
    // Email non confermata: il carrello NON va perso
    if ((data as { code?: unknown } | null)?.code === EMAIL_NOT_VERIFIED_CODE) {
      throw new EmailNotVerifiedError(
        getErrorMessage(data, "Please confirm your email address before paying.")
      );
    }

    // Ordine non tuo o non più modificabile: si riparte con un carrello nuovo
    clearStoredCartOrderId();
    throw new Error("This cart is no longer available. Please try again.");
  }

  if (res.status === 429) {
    throw new Error("Too many attempts. Please wait a minute and try again.");
  }

  if (!res.ok) {
    throw new Error(getErrorMessage(data, "Cart request failed."));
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

/** Converte un importo (numero o testo) in numero; vuoto = 0 */
export function toCartAmount(value: number | string | null | undefined): number {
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

/** Il carrello contiene prodotti da spedire? */
export function cartHasPhysicalItems(items: CartItem[] | null | undefined): boolean {
  return (items ?? []).some((item) => item.product?.type === "physical");
}

/**
 * Quantità, totale prodotti, sconto, spedizione e totale da pagare.
 * shippingAmount: 0 = niente spedizione o gratis; null = non ancora calcolata.
 */
export function getCartTotals(order: CartOrder | null, shippingAmount: number | null = 0) {
  const items = order?.items ?? [];
  const quantity = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
  const subtotal = items.reduce((sum, item) => sum + getCartItemSubtotal(item), 0);
  const discount = order?.coupon_code ? Math.min(toCartAmount(order.discount_amount), subtotal) : 0;
  const productsTotal = Math.max(Math.round((subtotal - discount) * 100) / 100, 0);
  const shipping = shippingAmount ?? 0;
  const total = Math.round((productsTotal + shipping) * 100) / 100;

  return {
    quantity,
    subtotal,
    discount,
    productsTotal,
    shipping,
    shippingKnown: shippingAmount !== null,
    total,
  };
}

/** Nome della zona di spedizione per il cliente */
export function getShippingZoneLabel(zone: string | null | undefined): string {
  switch (zone) {
    case "italy":
      return "Italy";
    case "europe":
      return "Europe";
    case "world":
      return "Worldwide";
    default:
      return "";
  }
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

/** Indirizzo salvato, indirizzo suggerito (ultimo ordine) e preventivo di spedizione */
export async function getCartShipping(orderId: number): Promise<CartShipping> {
  const result = await apiFetch<ShippingApiResponse>(`/cart/${orderId}/shipping`, { method: "GET" });

  if (!result?.data) {
    throw new Error("Could not load the shipping details.");
  }

  return {
    address: result.data.address ?? null,
    suggested_address: result.data.suggested_address ?? null,
    quote: result.data.quote ?? null,
  };
}

/** Salva l'indirizzo di spedizione e restituisce il nuovo preventivo */
export async function saveCartShippingAddress(
  orderId: number,
  address: ShippingAddress
): Promise<{ address: ShippingAddress | null; quote: ShippingQuote | null }> {
  const result = await apiFetch<ShippingApiResponse>(`/cart/${orderId}/shipping-address`, {
    method: "PUT",
    body: JSON.stringify({
      name: address.name,
      line1: address.line1,
      line2: address.line2 || null,
      postal_code: address.postal_code,
      city: address.city,
      country: address.country,
      phone: address.phone || null,
    }),
  });

  if (!result?.data) {
    throw new Error("Could not save the address.");
  }

  return {
    address: result.data.address ?? null,
    quote: result.data.quote ?? null,
  };
}

/** Annulla il pagamento in corso: il carrello torna modificabile */
export async function cancelCheckout(orderId: number): Promise<void> {
  await apiFetch(`/stripe/checkout/${orderId}/cancel`, { method: "POST" });
}