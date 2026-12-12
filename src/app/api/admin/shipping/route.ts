import { proxyAdminRequest } from "@/lib/laravel-admin-proxy";

export const runtime = "nodejs";

export async function GET() {
  return proxyAdminRequest(null, "GET", "/shipping");
}