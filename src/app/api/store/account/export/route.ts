import { NextResponse } from "next/server";

export const runtime = "nodejs";

function getApiBase(): string {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!api) throw new Error("NEXT_PUBLIC_API_URL mancante");
  return api.replace(/\/+$/, "");
}

/** Scarica il file JSON con i dati dell'account (GDPR) */
export async function GET(req: Request) {
  const authorization = req.headers.get("authorization");

  if (!authorization) {
    return NextResponse.json({ success: false, message: "Please log in.", errors: null }, { status: 401 });
  }

  try {
    const res = await fetch(`${getApiBase()}/api/account/export`, {
      method: "GET",
      headers: { Accept: "application/json", Authorization: authorization },
      cache: "no-store",
    });

    const text = await res.text();
    const headers: Record<string, string> = {
      "Content-Type": res.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    };

    const disposition = res.headers.get("content-disposition");
    if (disposition) headers["Content-Disposition"] = disposition;

    return new NextResponse(text, { status: res.status, headers });
  } catch {
    console.error("STORE PROXY ERROR", { path: "/account/export" });

    return NextResponse.json(
      { success: false, message: "The store is not reachable right now. Please try again.", errors: null },
      { status: 502 }
    );
  }
}