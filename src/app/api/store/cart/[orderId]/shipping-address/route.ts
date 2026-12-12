import { NextResponse } from "next/server";

export const runtime = "nodejs";

const FIELDS = ["name", "line1", "line2", "postal_code", "city", "country", "phone"] as const;

function getApiBase() {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!api) throw new Error("NEXT_PUBLIC_API_URL mancante");
  return api.replace(/\/+$/, "");
}

/** Salva l'indirizzo di spedizione del carrello */
export async function PUT(req: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;

    if (!/^\d+$/.test(orderId)) {
      return NextResponse.json(
        { success: false, message: "Invalid cart.", data: null, errors: null },
        { status: 400 }
      );
    }

    const json = await req.json().catch(() => null);

    // Si inoltrano solo i campi dell'indirizzo, come testo
    const body: Record<string, string | null> = {};

    for (const field of FIELDS) {
      const value = json?.[field];
      body[field] = typeof value === "string" && value.trim() !== "" ? value.trim() : null;
    }

    const auth = req.headers.get("authorization");

    const res = await fetch(`${getApiBase()}/api/cart/${orderId}/shipping-address`, {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(auth ? { Authorization: auth } : {}),
      },
      body: JSON.stringify(body),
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
    console.error("CART SHIPPING ADDRESS PROXY ERROR", error);

    return NextResponse.json(
      { success: false, message: "Could not save the address. Please try again.", data: null, errors: null },
      { status: 500 }
    );
  }
}