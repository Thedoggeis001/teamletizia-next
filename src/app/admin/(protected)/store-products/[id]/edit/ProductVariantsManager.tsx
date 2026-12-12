"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type ProductVariant = {
  id: number;
  name: string;
  price?: number | string | null;
  additional_cost?: number | string | null;
  stock_quantity?: number | null;
};

type ErrorResponse = {
  ok?: boolean;
  error?: string;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
    [key: string]: unknown;
  };
};

function formatError(data: ErrorResponse | null): string {
  if (!data) return "Operazione non riuscita";

  if (data.laravelBody?.errors) {
    const lines = Object.values(data.laravelBody.errors).flat().join(" | ");
    if (lines) return lines;
  }

  if (data.laravelBody?.message) return data.laravelBody.message;
  if (data.error) return data.error;

  return "Operazione non riuscita";
}

/** "" = illimitata (null); altrimenti numero intero */
function toStockValue(value: string): number | null {
  return value.trim() === "" ? null : Number(value);
}

function stockLabel(stock: number | null | undefined): string {
  if (stock === null || stock === undefined) return "illimitata";
  if (stock === 0) return "0 (esaurita)";
  return String(stock);
}

export default function ProductVariantsManager({
  productId,
  productType,
  initialVariants,
}: {
  productId: number | string;
  productType: string;
  initialVariants: ProductVariant[];
}) {
  const router = useRouter();
  const isPhysical = productType === "physical";

  const [variants, setVariants] = useState<ProductVariant[]>(initialVariants);

  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [additionalCost, setAdditionalCost] = useState("");
  const [stock, setStock] = useState("");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editAdditionalCost, setEditAdditionalCost] = useState("");
  const [editStock, setEditStock] = useState("");

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}/variants`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          price: price.trim() === "" ? null : price,
          additional_cost: additionalCost.trim() === "" ? null : additionalCost,
          stock_quantity: isPhysical ? toStockValue(stock) : null,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      const created = data?.data;
      if (created) {
        setVariants((prev) => [...prev, created]);
      }

      setName("");
      setPrice("");
      setAdditionalCost("");
      setStock("");
      setMessage("Variante creata con successo");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore creazione variante");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(variant: ProductVariant) {
    setEditingId(variant.id);
    setEditName(variant.name ?? "");
    setEditPrice(variant.price != null ? String(variant.price) : "");
    setEditAdditionalCost(variant.additional_cost != null ? String(variant.additional_cost) : "");
    setEditStock(variant.stock_quantity != null ? String(variant.stock_quantity) : "");
    setMessage(null);
    setError(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditPrice("");
    setEditAdditionalCost("");
    setEditStock("");
  }

  async function handleUpdate(variantId: number) {
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/variants/${variantId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: editName.trim(),
          price: editPrice.trim() === "" ? null : editPrice,
          additional_cost: editAdditionalCost.trim() === "" ? null : editAdditionalCost,
          stock_quantity: isPhysical ? toStockValue(editStock) : null,
        }),
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      const updated = data?.data;
      if (updated) {
        setVariants((prev) => prev.map((variant) => (variant.id === variantId ? updated : variant)));
      }

      cancelEdit();
      setMessage("Variante aggiornata");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore aggiornamento variante");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(variantId: number) {
    const confirmed = window.confirm("Vuoi eliminare questa variante?");
    if (!confirmed) return;

    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/variants/${variantId}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        setError(formatError(data));
        return;
      }

      setVariants((prev) => prev.filter((variant) => variant.id !== variantId));
      setMessage("Variante eliminata");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore eliminazione variante");
    } finally {
      setSaving(false);
    }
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
      <h2 style={{ marginTop: 0 }}>Varianti</h2>

      <p style={{ opacity: 0.75, margin: 0 }}>Totale varianti: {variants.length}</p>

      {isPhysical ? (
        <p style={{ opacity: 0.6, fontSize: 13, margin: "6px 0 0" }}>
          Con le varianti (es. taglie o colori) il cliente deve sceglierne una, e la quantità in magazzino vale per
          ogni variante. Vuota = illimitata, 0 = esaurita.
        </p>
      ) : null}

      <form
        onSubmit={handleCreate}
        style={{
          display: "grid",
          gap: 10,
          border: "1px solid rgba(255,255,255,0.08)",
          borderRadius: 14,
          padding: 16,
          marginTop: 16,
        }}
      >
        <h3 style={{ margin: 0 }}>Nuova variante</h3>

        <input
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome variante"
          required
        />

        <input
          className="input"
          type="number"
          step="0.01"
          min="0"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          placeholder="Prezzo della variante (opzionale, sostituisce il prezzo base)"
        />

        <input
          className="input"
          type="number"
          step="0.01"
          min="0"
          value={additionalCost}
          onChange={(e) => setAdditionalCost(e.target.value)}
          placeholder="Costo aggiuntivo sul prezzo base (opzionale)"
        />

        {isPhysical ? (
          <input
            className="input"
            inputMode="numeric"
            value={stock}
            onChange={(e) => setStock(e.target.value.replace(/[^\d]/g, ""))}
            placeholder="Quantità in magazzino (vuoto = illimitata)"
          />
        ) : null}

        <div>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Salvataggio..." : "Crea variante"}
          </button>
        </div>
      </form>

      {message ? <p style={{ color: "#7dff9b", marginTop: 16 }}>{message}</p> : null}
      {error ? <p style={{ color: "#ff6b81", marginTop: 16 }}>{error}</p> : null}

      <div style={{ display: "grid", gap: 12, marginTop: 20 }}>
        {variants.length === 0 ? (
          <p style={{ opacity: 0.75 }}>Nessuna variante presente.</p>
        ) : (
          variants.map((variant) => {
            const isEditing = editingId === variant.id;

            return (
              <article
                key={variant.id}
                style={{
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 14,
                  padding: 14,
                  display: "grid",
                  gap: 10,
                }}
              >
                {isEditing ? (
                  <>
                    <input
                      className="input"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nome variante"
                    />

                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="Prezzo della variante"
                    />

                    <input
                      className="input"
                      type="number"
                      step="0.01"
                      min="0"
                      value={editAdditionalCost}
                      onChange={(e) => setEditAdditionalCost(e.target.value)}
                      placeholder="Costo aggiuntivo"
                    />

                    {isPhysical ? (
                      <input
                        className="input"
                        inputMode="numeric"
                        value={editStock}
                        onChange={(e) => setEditStock(e.target.value.replace(/[^\d]/g, ""))}
                        placeholder="Quantità in magazzino (vuoto = illimitata)"
                      />
                    ) : null}

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleUpdate(variant.id)}
                        disabled={saving}
                      >
                        Salva
                      </button>

                      <button type="button" className="btn" onClick={cancelEdit} disabled={saving}>
                        Annulla
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div style={{ fontWeight: 600 }}>{variant.name}</div>
                    <div style={{ opacity: 0.75 }}>Prezzo della variante: {variant.price ?? "—"}</div>
                    <div style={{ opacity: 0.75 }}>Costo aggiuntivo: {variant.additional_cost ?? "—"}</div>

                    {isPhysical ? (
                      <div style={{ color: variant.stock_quantity === 0 ? "#ff6b81" : undefined, opacity: variant.stock_quantity === 0 ? 1 : 0.75 }}>
                        Magazzino: {stockLabel(variant.stock_quantity)}
                      </div>
                    ) : null}

                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      <button type="button" className="btn" onClick={() => startEdit(variant)}>
                        Modifica
                      </button>

                      <button
                        type="button"
                        className="btn"
                        onClick={() => handleDelete(variant.id)}
                        disabled={saving}
                      >
                        Elimina
                      </button>
                    </div>
                  </>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}