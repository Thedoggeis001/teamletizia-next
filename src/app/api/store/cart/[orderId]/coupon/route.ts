import { NextResponse } from "next/server";

export const runtime = "nodejs";

function getApiBase() {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!api) throw new Error("NEXT_PUBLIC_API_URL mancante");
  return api.replace(/\/+$/, "");
}

function invalidOrder() {
  return NextResponse.json(
    { success: false, message: "Invalid cart.", data: null, errors: null },
    { status: 400 }
  );
}

async function forward(req: Request, orderId: string, method: "POST" | "DELETE") {
  const auth = req.headers.get("authorization");

  let body: string | undefined;

  if (method === "POST") {
    const json = await req.json().catch(() => null);
    const code = typeof json?.code === "string" ? json.code : "";
    body = JSON.stringify({ code });
  }

  const res = await fetch(`${getApiBase()}/api/cart/${orderId}/coupon`, {
    method,
    headers: {
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(auth ? { Authorization: auth } : {}),
    },
    body,
    cache: "no-store",
  });

  const text = await res.text();

  return new NextResponse(text, {
    status: res.status,
    headers: {
      "Content-Type": res.headers.get("content-type") ?? "application/json",
    },
  });
}

/** Applica un codice sconto: { "code": "TEST10" } */
export async function POST(req: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!/^\d+$/.test(orderId)) return invalidOrder();

    return await forward(req, orderId, "POST");
  } catch (error) {
    console.error("CART COUPON PROXY ERROR", error);

    return NextResponse.json(
      { success: false, message: "Could not apply the discount code. Please try again.", data: null, errors: null },
      { status: 500 }
    );
  }
}

/** Toglie il codice sconto */
export async function DELETE(req: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    if (!/^\d+$/.test(orderId)) return invalidOrder();

    return await forward(req, orderId, "DELETE");
  } catch (error) {
    console.error("CART COUPON PROXY ERROR", error);

    return NextResponse.json(
      { success: false, message: "Could not remove the discount code. Please try again.", data: null, errors: null },
      { status: 500 }
    );
  }
}