/** Tipi comuni per le pagine admin "Ordini" */

import type { ShipmentItem, ShipmentStatus } from "@/lib/admin-shipments";

export type AdminOrderItem = ShipmentItem & {
  product_id?: number | null;
  unit_price?: number | string | null;
};

export type AdminOrderKey = {
  id: number;
  product_id: number;
  key_value: string;
  used_at?: string | null;
};

export type AdminOrder = {
  id: number;
  status: string;
  total_amount?: number | string | null;
  discount_amount?: number | string | null;
  coupon_code?: string | null;
  shipping_amount?: number | string | null;
  payment_reference?: string | null;
  stripe_session_id?: string | null;
  paid_at?: string | null;
  needs_attention?: boolean;
  attention_note?: string | null;
  admin_note?: string | null;
  attention_resolved_at?: string | null;
  shipping_status?: ShipmentStatus | null;
  shipping_name?: string | null;
  shipping_city?: string | null;
  shipping_country?: string | null;
  tracking_number?: string | null;
  user?: { id: number; name?: string | null; email?: string | null } | null;
  items?: AdminOrderItem[];
  product_keys?: AdminOrderKey[];
};

export type KeySummaryRow = {
  product_id: number;
  product_name: string;
  needed: number;
  assigned: number;
  missing: number;
  available: number;
};

export type AdminOrderDetailResponse = {
  message?: string;
  data?: AdminOrder | null;
  keys?: KeySummaryRow[];
  result?: { assigned: number; still_missing: number } | null;
};

export type OrderFilter = "all" | "attention" | "shipping" | "digital";

export const ORDER_FILTERS: { value: OrderFilter; label: string }[] = [
  { value: "all", label: "Tutti" },
  { value: "attention", label: "Da controllare" },
  { value: "shipping", label: "Con spedizione" },
  { value: "digital", label: "Solo digitali" },
];

export function isOrderFilter(value: string | undefined): value is OrderFilter {
  return value === "all" || value === "attention" || value === "shipping" || value === "digital";
}