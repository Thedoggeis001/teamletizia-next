"use client";

import { useCallback, useEffect, useState } from "react";

type ProductKey = {
  id: number;
  key_value: string;
  is_used: boolean;
  used_at?: string | null;
  order_id?: number | null;
};

type KeysStats = {
  total: number;
  available: number;
  used: number;
};

type KeysResponse = {
  success?: boolean;
  message?: string;
  data?: {
    current_page?: number;
    data?: ProductKey[];
    total?: number;
  } | null;
  stats?: KeysStats;
  errors?: Record<string, string[]> | null;
};

type ImportResult = {
  requested?: number;
  inserted?: number;
  skipped_existing?: number;
  skipped_duplicates_in_list?: number;
};

type ErrorResponse = {
  ok?: boolean;
  error?: string;
  data?: ImportResult | null;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
    [key: string]: unknown;
  };
};

function formatError(data: ErrorResponse | null): string {
  if (!data) return "Operazione non riuscita";

  if (data.laravelBody?.errors) {
    const lines = Object.values(data.laravelBody.errors).flat();
    // Mostra al massimo 3 messaggi, per non riempire lo schermo con 5000 errori
    const unique = Array.from(new Set(lines)).slice(0, 3);
    if (unique.length) return unique.join(" | ");
  }

  if (data.laravelBody?.message) return data.laravelBody.message;
  if (data.error) return data.error;

  return "Operazione non riuscita";
}

function formatImportResult(result: ImportResult | null | undefined): string {
  if (!result) return "Keys importate.";

  const inserted = result.inserted ?? 0;
  const existing = result.skipped_existing ?? 0;
  const duplicates = result.skipped_duplicates_in_list ?? 0;

  const parts = [`Importate ${inserted} key.`];
  const skipped: string[] = [];

  if (existing > 0) skipped.push(`${existing} già presenti`);
  if (duplicates > 0) skipped.push(`${duplicates} doppioni nella lista`);

  if (skipped.length) parts.push(`Saltate: ${skipped.join(", ")}.`);

  return parts.join(" ");
}

export default function ProductKeysManager({
  productId,
  productType,
}: {
  productId: number | string;
  productType: string;
}) {
  const [keys, setKeys] = useState<ProductKey[]>([]);
  const [stats, setStats] = useState<KeysStats>({ total: 0, available: 0, used: 0 });
  const [loading, setLoading] = useState(true);
  const [savingSingle, setSavingSingle] = useState(false);
  const [importing, setImporting] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const [singleKey, setSingleKey] = useState("");
  const [bulkKeys, setBulkKeys] = useState("");

  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isDigital = productType === "digital";

  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}/keys`, {
        method: "GET",
        cache: "no-store",
      });

      const data: KeysResponse | null = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(data?.message || "Errore caricamento keys");
      }

      const list = data?.data?.data ?? [];
      setKeys(list);

      if (data?.stats) {
        setStats(data.stats);
      } else {
        const used = list.filter((key) => key.is_used || key.order_id != null).length;
        setStats({ total: list.length, available: list.length - used, used });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore caricamento keys");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    if (!isDigital) {
      setLoading(false);
      return;
    }

    loadKeys();
  }, [isDigital, loadKeys]);

  async function handleAddSingle(e: React.FormEvent) {
    e.preventDefault();
    setSavingSingle(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}/keys`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key_value: singleKey.trim() }),
      });

      const data: ErrorResponse | null = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setSingleKey("");
      setMessage("Key aggiunta con successo.");
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore aggiunta key");
    } finally {
      setSavingSingle(false);
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    setMessage(null);
    setError(null);

    try {
      const keysToImport = bulkKeys
        .split(/\r?\n/)
        .map((k) => k.trim())
        .filter(Boolean);

      if (keysToImport.length === 0) {
        setError("Inserisci almeno una key (una per riga).");
        return;
      }

      const res = await fetch(`/api/admin/store-products/${productId}/keys/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keys: keysToImport }),
      });

      const data: ErrorResponse | null = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setBulkKeys("");
      setMessage(formatImportResult(data?.data));
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore import keys");
    } finally {
      setImporting(false);
    }
  }

  async function handleDelete(keyId: number) {
    const confirmed = window.confirm("Vuoi eliminare questa key?");
    if (!confirmed) return;

    setDeletingId(keyId);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}/keys/${keyId}`, {
        method: "DELETE",
      });

      const data: ErrorResponse | null = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setMessage("Key eliminata.");
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore eliminazione key");
    } finally {
      setDeletingId(null);
    }
  }

  if (!isDigital) {
    return (
      <section
        style={{
          marginTop: 28,
          padding: 20,
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: 16,
        }}
      >
        <h2 style={{ marginTop: 0 }}>Product keys</h2>
        <p style={{ marginBottom: 0, opacity: 0.75 }}>
          Le keys sono disponibili solo per prodotti digitali.
        </p>
      </section>
    );
  }

  return (
    <section
      style={{
        marginTop: 28,
        padding: 20,
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 16,
      }}
    >
      <h2 style={{ marginTop: 0 }}>Product keys</h2>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <Badge label={`Totali: ${stats.total}`} />
        <Badge label={`Disponibili: ${stats.available}`} highlight={stats.available === 0} />
        <Badge label={`Usate/assegnate: ${stats.used}`} />
      </div>

      {stats.available === 0 ? (
        <p style={{ color: "#ff6b81", marginTop: 0 }}>
          Nessuna key disponibile: sul sito il prodotto risulta &quot;Sold out&quot;.
        </p>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 18,
          alignItems: "start",
        }}
      >
        <form
          onSubmit={handleAddSingle}
          style={{
            display: "grid",
            gap: 10,
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 14,
            padding: 16,
          }}
        >
          <h3 style={{ margin: 0 }}>Aggiungi key singola</h3>

          <input
            className="input"
            value={singleKey}
            onChange={(e) => setSingleKey(e.target.value)}
            placeholder="XXXXX-XXXXX-XXXXX"
            maxLength={255}
            required
          />

          <button type="submit" className="btn btn-primary" disabled={savingSingle}>
            {savingSingle ? "Salvataggio..." : "Aggiungi key"}
          </button>
        </form>

        <form
          onSubmit={handleImport}
          style={{
            display: "grid",
            gap: 10,
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 14,
            padding: 16,
          }}
        >
          <h3 style={{ margin: 0 }}>Import massivo</h3>

          <textarea
            className="textarea"
            rows={8}
            value={bulkKeys}
            onChange={(e) => setBulkKeys(e.target.value)}
            placeholder={"Una key per riga\nAAAA-BBBB-CCCC\nDDDD-EEEE-FFFF"}
            required
          />

          <p style={{ margin: 0, opacity: 0.6, fontSize: 13 }}>
            Le key già presenti vengono saltate automaticamente. Massimo 5000 per volta.
          </p>

          <button type="submit" className="btn btn-primary" disabled={importing}>
            {importing ? "Importazione..." : "Importa keys"}
          </button>
        </form>
      </div>

      {message ? <p style={{ color: "#7dff9b", marginTop: 16 }}>{message}</p> : null}
      {error ? <p style={{ color: "#ff6b81", marginTop: 16 }}>{error}</p> : null}

      <div style={{ marginTop: 20 }}>
        <h3>Lista keys {stats.total > keys.length ? `(ultime ${keys.length} di ${stats.total})` : ""}</h3>

        {loading ? (
          <p>Caricamento keys...</p>
        ) : keys.length === 0 ? (
          <p style={{ opacity: 0.75 }}>Nessuna key presente per questo prodotto.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {keys.map((key) => {
              const isLocked = key.is_used || key.order_id != null;

              return (
                <article
                  key={key.id}
                  style={{
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 14,
                    padding: 14,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 16,
                    alignItems: "start",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, wordBreak: "break-all" }}>{key.key_value}</div>
                    <div style={{ marginTop: 6, opacity: 0.75, fontSize: 14 }}>
                      Stato:{" "}
                      {isLocked
                        ? `Usata${key.order_id ? ` (ordine #${key.order_id})` : ""}`
                        : "Disponibile"}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => handleDelete(key.id)}
                    disabled={Boolean(isLocked) || deletingId === key.id}
                  >
                    {deletingId === key.id ? "Eliminazione..." : "Elimina"}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function Badge({ label, highlight = false }: { label: string; highlight?: boolean }) {
  return (
    <span
      style={{
        display: "inline-block",
        padding: "6px 10px",
        borderRadius: 999,
        border: highlight
          ? "1px solid rgba(255,107,129,0.6)"
          : "1px solid rgba(255,255,255,0.15)",
        color: highlight ? "#ff6b81" : undefined,
      }}
    >
      {label}
    </span>
  );
}