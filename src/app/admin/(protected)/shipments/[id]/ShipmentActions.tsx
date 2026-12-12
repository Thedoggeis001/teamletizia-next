"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { COMMON_CARRIERS, type ShipmentStatus } from "@/lib/admin-shipments";

type ErrorResponse = {
  error?: string;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
  };
};

function formatError(data: ErrorResponse | null): string {
  if (!data) return "Operazione non riuscita";

  if (data.laravelBody?.errors) {
    const lines = Object.values(data.laravelBody.errors).flat().join(" ");
    if (lines) return lines;
  }

  return data.laravelBody?.message || data.error || "Operazione non riuscita";
}

/** Pulsante che copia un testo (es. l'indirizzo) negli appunti */
export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className="btn" onClick={copy}>
      {copied ? "Copiato!" : label}
    </button>
  );
}

export default function ShipmentActions({
  orderId,
  status,
  carrier: initialCarrier,
  trackingNumber: initialTrackingNumber,
  trackingUrl: initialTrackingUrl,
}: {
  orderId: number;
  status: ShipmentStatus;
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
}) {
  const router = useRouter();

  const [carrier, setCarrier] = useState(initialCarrier);
  const [trackingNumber, setTrackingNumber] = useState(initialTrackingNumber);
  const [trackingUrl, setTrackingUrl] = useState(initialTrackingUrl);
  const [notify, setNotify] = useState(true);

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isToShip = status === "to_ship";
  const isDelivered = status === "delivered";

  async function onShip(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (!carrier.trim()) {
      setError("Indica il corriere.");
      return;
    }

    if (trackingUrl.trim() && !/^https?:\/\//i.test(trackingUrl.trim())) {
      setError("Il link di tracking deve iniziare con http:// o https://.");
      return;
    }

    setBusy(true);

    try {
      const res = await fetch(`/api/admin/shipments/${orderId}/ship`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          carrier: carrier.trim(),
          tracking_number: trackingNumber.trim() || null,
          tracking_url: trackingUrl.trim() || null,
          notify: isToShip ? notify : false,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setMessage(
        isToShip
          ? notify
            ? "Ordine segnato come spedito. Email inviata al cliente."
            : "Ordine segnato come spedito (senza email)."
          : "Tracking aggiornato."
      );
      router.refresh();
    } catch {
      setError("Errore di rete");
    } finally {
      setBusy(false);
    }
  }

  async function onDeliver() {
    if (!window.confirm("Segnare l'ordine come consegnato? Dopo non si potrà più cambiare il tracking.")) return;

    setBusy(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/shipments/${orderId}/deliver`, { method: "POST" });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setMessage("Ordine segnato come consegnato.");
      router.refresh();
    } catch {
      setError("Errore di rete");
    } finally {
      setBusy(false);
    }
  }

  if (isDelivered) {
    return (
      <div style={{ display: "grid", gap: 6, fontSize: 14 }}>
        <div>Corriere: {initialCarrier || "-"}</div>
        <div>Tracking: {initialTrackingNumber || "-"}</div>
        {initialTrackingUrl ? (
          <a href={initialTrackingUrl} target="_blank" rel="noopener noreferrer">
            Apri il tracking
          </a>
        ) : null}
        <p style={{ margin: "6px 0 0", color: "#7dff9b" }}>Ordine consegnato.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onShip} style={{ display: "grid", gap: 12 }}>
      <div style={fieldStyle}>
        <label htmlFor="carrier">Corriere *</label>
        <input
          id="carrier"
          className="input"
          list="carriers"
          value={carrier}
          onChange={(e) => setCarrier(e.target.value)}
          placeholder="Es. Poste Italiane"
          maxLength={100}
          required
        />
        <datalist id="carriers">
          {COMMON_CARRIERS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </div>

      <div style={fieldStyle}>
        <label htmlFor="tracking-number">Numero di tracking</label>
        <input
          id="tracking-number"
          className="input"
          value={trackingNumber}
          onChange={(e) => setTrackingNumber(e.target.value)}
          placeholder="Es. RR123456789IT"
          maxLength={100}
        />
      </div>

      <div style={fieldStyle}>
        <label htmlFor="tracking-url">Link per seguire il pacco</label>
        <input
          id="tracking-url"
          className="input"
          type="url"
          value={trackingUrl}
          onChange={(e) => setTrackingUrl(e.target.value)}
          placeholder="https://..."
          maxLength={500}
        />
        <span style={{ opacity: 0.6, fontSize: 13 }}>
          Facoltativo. Nell&apos;email diventa il pulsante &quot;Track your parcel&quot;.
        </span>
      </div>

      {isToShip ? (
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          Invia al cliente l&apos;email &quot;Your order has shipped&quot;
        </label>
      ) : (
        <p style={{ margin: 0, opacity: 0.6, fontSize: 13 }}>
          Correggere il tracking non manda una nuova email al cliente.
        </p>
      )}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Salvataggio..." : isToShip ? "Segna come spedito" : "Aggiorna tracking"}
        </button>

        {!isToShip ? (
          <button type="button" className="btn" onClick={onDeliver} disabled={busy}>
            Segna come consegnato
          </button>
        ) : null}
      </div>

      {message ? <p style={{ margin: 0, color: "#7dff9b" }}>{message}</p> : null}
      {error ? <p style={{ margin: 0, color: "#ff6b81" }}>{error}</p> : null}
    </form>
  );
}

const fieldStyle: React.CSSProperties = { display: "grid", gap: 6 };