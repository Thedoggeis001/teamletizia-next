import { forwardJsonToLaravel } from "@/lib/store-proxy";

export const runtime = "nodejs";

/** Cancellazione dell'account: { "password": "..." } */
export async function DELETE(req: Request) {
  return forwardJsonToLaravel(req, "/account", { auth: true, method: "DELETE" });
}