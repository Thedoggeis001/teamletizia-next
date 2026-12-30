import "server-only";
import { NextResponse } from "next/server";

function getApiBase(): string {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!api) throw new Error("NEXT_PUBLIC_API_URL mancante");
  return api.replace(/\/+$/, "");
}

/**
 * Inoltra una richiesta JSON a Laravel (/api + path) e restituisce la sua risposta così com'è.
 * auth: true = inoltra il token del cliente (header Authorization).
 * Nei log non finisce mai il contenuto della richiesta (password, token...).
 */
export async function forwardJsonToLaravel(
  req: Request,
  path: string,
  options: { auth?: boolean; method?: "POST" | "DELETE" } = {}
): Promise<NextResponse> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  if (options.auth) {
    const authorization = req.headers.get("authorization");

    if (!authorization) {
      return NextResponse.json(
        { success: false, message: "Please log in.", errors: null },
        { status: 401 }
      );
    }

    headers.Authorization = authorization;
  }

  const payload = await req.json().catch(() => ({}));

  try {
    const res = await fetch(`${getApiBase()}/api${path}`, {
      method: options.method ?? "POST",
      headers,
      body: JSON.stringify(payload ?? {}),
      cache: "no-store",
    });

    const text = await res.text();

    return new NextResponse(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    console.error("STORE PROXY ERROR", { path });

    return NextResponse.json(
      { success: false, message: "The store is not reachable right now. Please try again.", errors: null },
      { status: 502 }
    );
  }
}