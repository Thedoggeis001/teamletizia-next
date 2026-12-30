import { clearStoreToken, getStoreToken } from "@/lib/storeAuth";
import { clearStoredCartOrderId } from "@/lib/cart";

/** Messaggio leggibile: prima gli errori dei campi, poi il messaggio generale */
function getErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const data = payload as { errors?: unknown; message?: unknown };

    if (data.errors && typeof data.errors === "object") {
      const lines = Object.values(data.errors as Record<string, unknown>)
        .flat()
        .filter((line): line is string => typeof line === "string");

      if (lines.length > 0) return lines.join(" ");
    }

    if (typeof data.message === "string" && data.message) return data.message;
  }

  return fallback;
}

function requireToken(): string {
  const token = getStoreToken();
  if (!token) throw new Error("Please log in first.");
  return token;
}

function filenameFrom(disposition: string | null): string {
  const match = disposition?.match(/filename="?([^";]+)"?/i);
  return match?.[1] ?? "team-letizia-my-data.json";
}

/** Scarica il file JSON con tutti i dati dell'account */
export async function downloadMyData(): Promise<void> {
  const res = await fetch("/api/store/account/export", {
    method: "GET",
    headers: { Accept: "application/json", Authorization: `Bearer ${requireToken()}` },
    cache: "no-store",
  });

  if (res.status === 401) {
    clearStoreToken();
    throw new Error("Your session has expired. Please log in again.");
  }

  if (res.status === 429) {
    throw new Error("Too many attempts. Please wait a minute and try again.");
  }

  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new Error(getErrorMessage(payload, "Could not download your data. Please try again."));
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = filenameFrom(res.headers.get("content-disposition"));
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Cancella l'account (serve la password). Dopo, il cliente è disconnesso. */
export async function deleteMyAccount(password: string): Promise<string> {
  const res = await fetch("/api/store/account", {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${requireToken()}`,
    },
    body: JSON.stringify({ password }),
    cache: "no-store",
  });

  const payload = await res.json().catch(() => null);

  if (res.status === 401) {
    clearStoreToken();
    throw new Error("Your session has expired. Please log in again.");
  }

  if (res.status === 429) {
    throw new Error("Too many attempts. Please wait a minute and try again.");
  }

  if (!res.ok) {
    throw new Error(getErrorMessage(payload, "Could not delete your account. Please try again."));
  }

  clearStoreToken();
  clearStoredCartOrderId();

  return getErrorMessage(payload, "Your account has been deleted.");
}