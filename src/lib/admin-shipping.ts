/* Tipi delle impostazioni di spedizione nell'admin. */

export type ShippingZoneKey = "italy" | "europe" | "world";

export type ShippingRateRow = {
  max_weight_grams: number;
  price: number;
};

export type ShippingZoneData = {
  zone: ShippingZoneKey;
  label: string;
  rates: ShippingRateRow[];
  free_shipping_threshold: number | null;
};

export type ShippingSettingsData = {
  zones: ShippingZoneData[];
  default_product_weight_grams: number;
  europe_countries: string[];
  blocked_countries: string[];
};

export const SHIPPING_ZONES: ShippingZoneKey[] = ["italy", "europe", "world"];