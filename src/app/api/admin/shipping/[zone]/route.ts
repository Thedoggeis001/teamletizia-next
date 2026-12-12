import { NextRequest, NextResponse } from "next/server";
import { proxyAdminRequest } from "@/lib/laravel-admin-proxy";
import { SHIPPING_ZONES, ShippingZoneKey } from "@/lib/admin-shipping";

export const runtime = "nodejs";

type Context = { params: Promise<{ zone: string }> };

/** Salva le fasce e la soglia di una zona */
export async function PUT(req: NextRequest, context: Context) {
  const { zone } = await context.params;

  if (!SHIPPING_ZONES.includes(zone as ShippingZoneKey)) {
    return NextResponse.json({ ok: false, error: "Zona non valida" }, { status: 400 });
  }

  return proxyAdminRequest(req, "PUT", `/shipping/${zone}`);
}