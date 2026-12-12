"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type ErrorResponse = {
  error?: string;
  message?: string;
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

/** Nota interna, "Segna come controllato" e "Riapri" */
export function ReviewForm({
  orderId,
  initialNote,
  needsAttention,
}: {
  orderId: number;
  initialNote: string;
  needsAttention: boolean;
}) {
  const router = useRouter();

  const [note, setNote] = useState(initialNote);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(resolved: boolean | null) {
    setBusy(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          admin_note: note.trim() || null,
          ...(resolved === null ? {} : { resolved }),
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setMessage(
        resolved === true
          ? "Ordine segnato come controllato."
          : resolved === false
            ? "Ordine riaperto: torna tra quelli da controllare."
            : "Nota salvata."
      );
      router.refresh();
    } catch {
      setError("Errore di rete");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <textarea
        className="textarea"
        rows={4}
        maxLength={2000}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Es. Scritto al cliente il 12/12, key inviata a mano."
      />

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button type="button" className="btn" onClick={() => send(null)} disabled={busy}>
          Salva nota
        </button>

        {needsAttention ? (
          <button type="button" className="btn btn-primary" onClick={() => send(true)} disabled={busy}>
            Segna come controllato
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => send(false)} disabled={busy}>
            Riapri (da controllare)
          </button>
        )}
      </div>

      {message ? <p style={{ margin: 0, color: "#7dff9b" }}>{message}</p> : null}
      {error ? <p style={{ margin: 0, color: "#ff6b81" }}>{error}</p> : null}
    </div>
  );
}

/** Assegna le key mancanti e manda al cliente l'email "Your keys are ready" */
export function AssignKeysButton({
  orderId,
  canAssign,
  missing,
}: {
  orderId: number;
  canAssign: boolean;
  missing: number;
}) {
  const router = useRouter();

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function assign() {
    if (!window.confirm("Assegnare le key mancanti? Il cliente riceverà un'email con le nuove key.")) return;

    setBusy(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/orders/${orderId}/assign-keys`, { method: "POST" });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setMessage(data?.message ?? "Fatto.");
      router.refresh();
    } catch {
      setError("Errore di rete");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 8 }}>
      <p style={{ margin: 0, color: "#ff6b81", fontSize: 14 }}>
        {missing === 1 ? "Manca 1 key." : `Mancano ${missing} key.`}{" "}
        {canAssign
          ? "Ci sono key libere: puoi assegnarle ora."
          : "Non ci sono key libere: caricane di nuove nella pagina del prodotto (link nella tabella)."}
      </p>

      <div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={assign}
          disabled={busy || !canAssign}
          style={{ opacity: busy || !canAssign ? 0.5 : 1 }}
        >
          {busy ? "Assegnazione..." : "Assegna key mancanti"}
        </button>
      </div>

      {message ? <p style={{ margin: 0, color: "#7dff9b" }}>{message}</p> : null}
      {error ? <p style={{ margin: 0, color: "#ff6b81" }}>{error}</p> : null}
    </div>
  );
}