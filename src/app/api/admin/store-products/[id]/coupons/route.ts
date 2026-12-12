import { NextRequest } from "next/server";
import { invalidIdResponse, isNumericId, proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

/** Tutti i coupon, con "applies" per questo prodotto */
export async function GET(_req: NextRequest, context: Context) {
  const { id } = await context.params;
  if (!isNumericId(id)) return invalidIdResponse();

  return proxyAdminRequest(null, "GET", `/products/${id}/coupons`);
}