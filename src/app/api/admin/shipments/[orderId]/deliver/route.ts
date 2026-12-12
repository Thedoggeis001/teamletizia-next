import { NextRequest } from "next/server";
import { invalidIdResponse, isNumericId, proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

/** Segna come consegnato (nessun dato da inviare) */
export async function POST(_req: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await context.params;

  if (!isNumericId(orderId)) return invalidIdResponse();

  return proxyAdminRequest(null, "POST", `/shipments/${orderId}/deliver`);
}