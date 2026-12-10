import { NextResponse } from "next/server";

export const runtime = "nodejs";

function getApiBase() {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!api) throw new Error("NEXT_PUBLIC_API_URL mancante");
  return api.replace(/\/+$/, "");
}

export async function POST(
  req: Request,
  context: { params: Promise<{ orderId: string }> }
) {
  try {
    const { orderId } = await context.params;
    const auth = req.headers.get("authorization");

    const res = await fetch(`${getApiBase()}/api/stripe/checkout/${orderId}/cancel`, {
      method: "POST",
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
    console.error("STRIPE CANCEL PROXY ERROR", error);

    return NextResponse.json(
      {
        success: false,
        message: "Could not cancel the payment. Please try again.",
        data: null,
        errors: null,
      },
      { status: 500 }
    );
  }
}