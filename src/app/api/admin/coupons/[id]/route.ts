import { NextRequest } from "next/server";
import { invalidIdResponse, isNumericId, proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: Context) {
  const { id } = await context.params;
  if (!isNumericId(id)) return invalidIdResponse();

  return proxyAdminRequest(null, "GET", `/coupons/${id}`);
}

export async function PUT(req: NextRequest, context: Context) {
  const { id } = await context.params;
  if (!isNumericId(id)) return invalidIdResponse();

  return proxyAdminRequest(req, "PUT", `/coupons/${id}`);
}

export async function DELETE(_req: NextRequest, context: Context) {
  const { id } = await context.params;
  if (!isNumericId(id)) return invalidIdResponse();

  return proxyAdminRequest(null, "DELETE", `/coupons/${id}`);
}