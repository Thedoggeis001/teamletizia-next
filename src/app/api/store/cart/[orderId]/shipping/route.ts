import { NextResponse } from "next/server";

export const runtime = "nodejs";

function getApiBase() {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!api) throw new Error("NEXT_PUBLIC_API_URL mancante");
  return api.replace(/\/+$/, "");
}

/** Indirizzo salvato, indirizzo suggerito e preventivo di spedizione del carrello */
export async function GET(req: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;

    if (!/^\d+$/.test(orderId)) {
      return NextResponse.json(
        { success: false, message: "Invalid cart.", data: null, errors: null },
        { status: 400 }
      );
    }

    const auth = req.headers.get("authorization");

    const res = await fetch(`${getApiBase()}/api/cart/${orderId}/shipping`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        ...(auth ? { Authorization: auth } : {}),
      },
      cache: "no-store",
    });

    const text = await res.text();

    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
      },
    });
  } catch (error) {
    console.error("CART SHIPPING PROXY ERROR", error);

    return NextResponse.json(
      { success: false, message: "Could not load the shipping details. Please try again.", data: null, errors: null },
      { status: 500 }
    );
  }
}