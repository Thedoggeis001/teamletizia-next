"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import ImageUploadClient from "@/components/admin/ImageUploadClient";

type CreateProductError = {
  ok?: boolean;
  error?: string;
  laravelStatus?: number;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
    [key: string]: unknown;
  };
};

function formatKg(grams: number): string {
  return `${(grams / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 })} kg`;
}

/** Restituisce un messaggio di errore, oppure null se il peso va bene */
function weightError(weight: string): string | null {
  if (weight.trim() === "") return "Il peso è obbligatorio per i prodotti fisici.";

  const value = Number(weight);

  if (!Number.isInteger(value)) return "Il peso deve essere un numero intero di grammi.";
  if (value < 1) return "Il peso deve essere almeno 1 grammo.";
  if (value > 100000) return "Il peso non può superare 100000 grammi (100 kg).";

  return null;
}

/** Quantità: vuota = illimitata, altrimenti intero tra 0 e 1000000 */
function stockError(stock: string): string | null {
  if (stock.trim() === "") return null;

  const value = Number(stock);

  if (!Number.isInteger(value) || value < 0) return "La quantità deve essere un numero intero (0 o più).";
  if (value > 1000000) return "La quantità non può superare 1000000.";

  return null;
}

export default function NewStoreProductPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [type, setType] = useState("digital");
  const [imageUrl, setImageUrl] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [weight, setWeight] = useState("");
  const [stock, setStock] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isPhysical = type === "physical";
  const weightProblem = isPhysical ? weightError(weight) : null;
  const stockProblem = isPhysical ? stockError(stock) : null;

  function formatError(data: CreateProductError | null): string {
    if (!data) return "Errore creazione prodotto";

    if (data.laravelBody?.errors) {
      const lines = Object.values(data.laravelBody.errors).flat().join(" | ");
      if (lines) return lines;
    }

    if (data.laravelBody?.message) return data.laravelBody.message;
    if (data.error) return data.error;

    return "Errore creazione prodotto";
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (weightProblem || stockProblem) {
      setError(weightProblem ?? stockProblem);
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/admin/store-products", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          base_price: basePrice,
          type,
          image_url: imageUrl.trim() || null,
          is_active: isActive,
          // Obbligatorio per i fisici; i digitali non hanno peso
          weight_grams: isPhysical ? Number(weight) : null,
          // Vuoto = illimitata; i digitali usano le key
          stock_quantity: isPhysical && stock.trim() !== "" ? Number(stock) : null,
        }),
      });

      const data: CreateProductError | null = await res.json().catch(() => null);

      if (!res.ok) {
        console.error("CREATE PRODUCT ERROR:", data);
        setError(formatError(data));
        return;
      }

      router.push("/admin/store-products");
      router.refresh();
    } catch (err) {
      console.error("NETWORK ERROR:", err);
      setError("Errore di rete");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ maxWidth: 720, margin: "40px auto", padding: "0 16px" }}>
      <h1>Nuovo prodotto store</h1>

      <form onSubmit={onSubmit} style={{ display: "grid", gap: 14, marginTop: 20 }}>
        <div style={fieldStyle}>
          <label htmlFor="name">Nome</label>
          <input
            id="name"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div style={fieldStyle}>
          <label htmlFor="description">Descrizione</label>
          <textarea
            id="description"
            className="textarea"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
          />
        </div>

        <div style={fieldStyle}>
          <label htmlFor="basePrice">Prezzo base (€)</label>
          <input
            id="basePrice"
            className="input"
            type="number"
            step="0.01"
            min="0"
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
            required
          />
        </div>

        <div style={fieldStyle}>
          <label htmlFor="type">Tipo</label>
          <select id="type" className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="digital">digital (key)</option>
            <option value="physical">physical (da spedire)</option>
          </select>
        </div>

        {isPhysical ? (
          <>
            <div style={fieldStyle}>
              <label htmlFor="weight">Peso per la spedizione (grammi) *</label>
              <input
                id="weight"
                className="input"
                inputMode="numeric"
                value={weight}
                onChange={(e) => setWeight(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="Es. 450"
                required
                aria-invalid={weightProblem ? true : undefined}
              />
              <span style={weightProblem ? warningStyle : hintStyle}>
                {weightProblem ?? `= ${formatKg(Number(weight))}, imballaggio compreso.`}
              </span>
            </div>

            <div style={fieldStyle}>
              <label htmlFor="stock">Quantità in magazzino</label>
              <input
                id="stock"
                className="input"
                inputMode="numeric"
                value={stock}
                onChange={(e) => setStock(e.target.value.replace(/[^\d]/g, ""))}
                placeholder="Vuoto = illimitata"
              />
              <span style={stockProblem ? warningStyle : hintStyle}>
                {stockProblem ??
                  "Vuoto = illimitata, 0 = esaurito. Se aggiungerai varianti (es. taglie), la quantità si imposterà su ogni variante."}
              </span>
            </div>
          </>
        ) : null}

        <div style={fieldStyle}>
          <label>Immagine prodotto</label>
          <ImageUploadClient
            value={imageUrl || null}
            onChange={(url) => setImageUrl(url ?? "")}
            target="products"
          />
        </div>

        <div style={fieldStyle}>
          <label htmlFor="imageUrl">Image URL</label>
          <input
            id="imageUrl"
            className="input"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            placeholder="https://..."
          />
        </div>

        <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          Prodotto attivo
        </label>

        <div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !!weightProblem || !!stockProblem}
          >
            {loading ? "Salvataggio..." : "Crea prodotto"}
          </button>
        </div>
      </form>

      {error && <p style={{ color: "#ff6b81", marginTop: 16, whiteSpace: "pre-wrap" }}>{error}</p>}
    </main>
  );
}

const fieldStyle: React.CSSProperties = { display: "grid", gap: 6 };

const hintStyle: React.CSSProperties = { opacity: 0.6, fontSize: 13 };

const warningStyle: React.CSSProperties = { color: "#ff6b81", fontSize: 13 };
