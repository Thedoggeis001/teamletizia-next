/** Tipi e funzioni comuni per le pagine admin "Ordini da spedire" */

export type ShipmentStatus = "to_ship" | "shipped" | "delivered";

export type ShipmentItem = {
  id: number;
  quantity: number;
  product_name?: string | null;
  variant_name?: string | null;
  product?: { id: number; name: string; type?: string | null } | null;
  variant?: { id: number; name: string } | null;
};

export type ShipmentOrder = {
  id: number;
  status: string;
  total_amount?: number | string | null;
  shipping_amount?: number | string | null;
  paid_at?: string | null;
  needs_attention?: boolean;
  attention_note?: string | null;
  shipping_status: ShipmentStatus;
  shipping_zone?: string | null;
  shipping_weight_grams?: number | null;
  shipping_name?: string | null;
  shipping_line1?: string | null;
  shipping_line2?: string | null;
  shipping_postal_code?: string | null;
  shipping_city?: string | null;
  shipping_country?: string | null;
  shipping_phone?: string | null;
  shipping_carrier?: string | null;
  tracking_number?: string | null;
  tracking_url?: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  shipped_email_sent_at?: string | null;
  user?: { id: number; name?: string | null; email?: string | null } | null;
  items?: ShipmentItem[];
};

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  to_ship: "Da spedire",
  shipped: "Spedito",
  delivered: "Consegnato",
};

export const SHIPMENT_STATUS_COLORS: Record<ShipmentStatus, string> = {
  to_ship: "#ffc400",
  shipped: "#5ab0ff",
  delivered: "#7dff9b",
};

/** Corrieri suggeriti nel modulo (si può scrivere anche un altro nome) */
export const COMMON_CARRIERS = ["Poste Italiane", "BRT", "GLS", "SDA", "DHL", "UPS", "FedEx", "InPost", "TNT"];

export const SHIPPING_ZONE_LABELS: Record<string, string> = {
  italy: "Italia",
  europe: "Europa (UE)",
  world: "Resto del mondo",
};

/**
 * Legge le date di Laravel: sia ISO ("2026-12-12T17:15:00.000000Z")
 * sia "2026-12-12 17:15:00" (salvate in UTC).
 */
export function parseLaravelDate(value: string | null | undefined): Date | null {
  if (!value) return null;

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? `${value.replace(" ", "T")}Z`
    : value;

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatAdminDate(value: string | null | undefined): string {
  const date = parseLaravelDate(value);
  if (!date) return "-";

  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Rome",
  }).format(date);
}

export function formatEuro(value: number | string | null | undefined): string {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(
    Number.isNaN(amount) ? 0 : amount
  );
}

export function formatWeight(grams: number | null | undefined): string {
  if (!grams) return "-";
  if (grams < 1000) return `${grams} g`;
  return `${(grams / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 })} kg`;
}

/** "Prodotto (Variante)" come salvato al momento del pagamento */
export function shipmentItemLabel(item: ShipmentItem): string {
  const name = item.product_name || item.product?.name || "Prodotto";
  const variant = item.variant_name || item.variant?.name;
  return variant ? `${name} (${variant})` : name;
}

/** Solo gli articoli fisici: sono quelli da mettere nel pacco */
export function physicalItems(order: ShipmentOrder): ShipmentItem[] {
  return (order.items ?? []).filter((item) => item.product?.type !== "digital");
}