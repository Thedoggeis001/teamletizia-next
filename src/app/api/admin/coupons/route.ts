import { NextRequest } from "next/server";
import { proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

export async function GET() {
  return proxyAdminRequest(null, "GET", "/coupons");
}

export async function POST(req: NextRequest) {
  return proxyAdminRequest(req, "POST", "/coupons");
}