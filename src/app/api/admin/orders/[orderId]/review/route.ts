import { NextRequest } from "next/server";
import { invalidIdResponse, isNumericId, proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

/** Nota interna e "segna come controllato": { admin_note, resolved } */
export async function POST(req: NextRequest, context: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await context.params;

  if (!isNumericId(orderId)) return invalidIdResponse();

  return proxyAdminRequest(req, "POST", `/orders/${orderId}/review`);
}