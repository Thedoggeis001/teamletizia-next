import { NextRequest } from "next/server";
import { invalidIdResponse, isNumericId, proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string; couponId: string }> };

/** Attiva o disattiva un coupon per questo prodotto: { "applies": true|false } */
export async function PUT(req: NextRequest, context: Context) {
  const { id, couponId } = await context.params;
  if (!isNumericId(id) || !isNumericId(couponId)) return invalidIdResponse();

  return proxyAdminRequest(req, "PUT", `/products/${id}/coupons/${couponId}`);
}
