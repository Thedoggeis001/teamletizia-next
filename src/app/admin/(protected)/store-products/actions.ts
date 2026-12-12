"use server";

import { revalidatePath } from "next/cache";
import { requireAdminForPage } from "@/lib/admin-auth";

export type LowStockState = {
  ok: boolean;
  message: string | null;
  threshold: number | null;
};

type LaravelSettingsResponse = {
  success?: boolean;
  message?: string;
  errors?: Record<string, string[]> | null;
  data?: { low_stock_threshold?: number | null } | null;
};

/** Salva la soglia "Only X left" (vuoto o 0 = non mostrarlo mai) */
export async function saveLowStockThreshold(
  _previous: LowStockState,
  formData: FormData
): Promise<LowStockState> {
  await requireAdminForPage();

  const raw = String(formData.get("low_stock_threshold") ?? "").trim();
  let threshold: number | null = null;

  if (raw !== "") {
    const value = Number(raw);

    if (!Number.isInteger(value) || value < 0 || value > 1000) {
      return { ok: false, message: "La soglia deve essere un numero intero tra 0 e 1000.", threshold: null };
    }

    threshold = value === 0 ? null : value;
  }

  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "");
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase || !adminToken) {
    return { ok: false, message: "Configurazione mancante (API o token admin).", threshold: null };
  }

  try {
    const res = await fetch(`${apiBase}/api/admin/settings`, {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ low_stock_threshold: threshold }),
      cache: "no-store",
    });

    const data: LaravelSettingsResponse | null = await res.json().catch(() => null);

    if (!res.ok) {
      const lines = data?.errors ? Object.values(data.errors).flat().join(" ") : "";
      return { ok: false, message: lines || data?.message || "Salvataggio non riuscito.", threshold: null };
    }

    revalidatePath("/admin/store-products");

    const saved = data?.data?.low_stock_threshold ?? null;

    return {
      ok: true,
      message: saved ? `Salvato: "Only X left" da ${saved} pezzi in giù.` : 'Salvato: "Only X left" disattivato.',
      threshold: saved,
    };
  } catch (error) {
    console.error("LOW STOCK SETTINGS ERROR", error);
    return { ok: false, message: "Errore di rete.", threshold: null };
  }
}