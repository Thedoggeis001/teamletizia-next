import { NextRequest, NextResponse } from "next/server";
import { requireAdminForApi } from "@/lib/admin-auth";

type Method = "GET" | "POST" | "PUT" | "DELETE";

async function parseLaravelResponse(res: Response) {
  const text = await res.text();

  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return { raw: text };
  }
}

/** Gli ID nelle URL devono essere solo numeri */
export function isNumericId(value: string): boolean {
  return /^\d+$/.test(value);
}

export function invalidIdResponse() {
  return NextResponse.json({ ok: false, error: "ID non valido" }, { status: 400 });
}

/**
 * Inoltra una richiesta dell'admin a Laravel (/api/admin/...) con il token admin lato server.
 * Gli errori hanno lo stesso formato dei proxy dei prodotti:
 * { ok: false, error, laravelStatus, laravelBody }.
 */
export async function proxyAdminRequest(
  req: NextRequest | null,
  method: Method,
  laravelPath: string
): Promise<NextResponse> {
  const { res } = await requireAdminForApi();
  if (res) return res;

  const apiBase = process.env.NEXT_PUBLIC_API_URL?.trim();
  const adminToken = process.env.LARAVEL_ADMIN_TOKEN?.trim();

  if (!apiBase) {
    return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_API_URL mancante" }, { status: 500 });
  }

  if (!adminToken) {
    return NextResponse.json({ ok: false, error: "LARAVEL_ADMIN_TOKEN mancante" }, { status: 500 });
  }

  let body: string | undefined;

  if (req && (method === "POST" || method === "PUT")) {
    const json = await req.json().catch(() => null);

    if (json === null || typeof json !== "object") {
      return NextResponse.json({ ok: false, error: "Dati non validi" }, { status: 400 });
    }

    body = JSON.stringify(json);
  }

  try {
    const laravelRes = await fetch(`${apiBase}/api/admin${laravelPath}`, {
      method,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${adminToken}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body,
      cache: "no-store",
    });

    const data = await parseLaravelResponse(laravelRes);

    if (!laravelRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: "Laravel request failed",
          laravelStatus: laravelRes.status,
          laravelBody: data,
        },
        { status: laravelRes.status }
      );
    }

    return NextResponse.json(data, { status: laravelRes.status });
  } catch (error) {
    console.error(`ADMIN PROXY ERROR ${method} ${laravelPath}:`, error);

    return NextResponse.json({ ok: false, error: "Errore interno route proxy" }, { status: 500 });
  }
}