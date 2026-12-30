import { forwardJsonToLaravel } from "@/lib/store-proxy";

export const runtime = "nodejs";

export async function POST(req: Request) {
  return forwardJsonToLaravel(req, "/email/verification-notification", { auth: true });
}