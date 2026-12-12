import { NextRequest } from "next/server";
import { invalidIdResponse, isNumericId, proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

/** Segna come spedito / aggiorna il tracking: { carrier, tracking_number, tracking_url, notify } */
export async function POST(req: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await context.params;

  if (!isNumericId(orderId)) return invalidIdResponse();

  return proxyAdminRequest(req, "POST", `/shipments/${orderId}/ship`);
}