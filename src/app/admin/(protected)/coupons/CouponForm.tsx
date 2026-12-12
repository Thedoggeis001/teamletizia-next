"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AdminCoupon,
  ApiError,
  CouponFormProduct,
  apiErrorMessage,
  isoToLocalInput,
  localInputToIso,
} from "@/lib/admin-coupons";

type Props = {
  /** Assente = nuovo coupon */
  coupon?: AdminCoupon | null;
  products: CouponFormProduct[];
  /** Prodotto già spuntato (quando si arriva dalla pagina di un prodotto) */
  preselectedProductId?: number;
  /** Dove tornare dopo il salvataggio */
  returnTo: string;
};

function toNumber(value: string): number {
  return Number(value.trim().replace(",", "."));
}

export default function CouponForm({ coupon, products, preselectedProductId, returnTo }: Props) {
  const router = useRouter();
  const isEdit = Boolean(coupon);

  const [code, setCode] = useState(coupon?.code ?? "");
  const [description, setDescription] = useState(coupon?.description ?? "");
  const [discountType, setDiscountType] = useState<"percent" | "fixed">(coupon?.discount_type ?? "percent");
  const [discountValue, setDiscountValue] = useState(coupon ? String(coupon.discount_value) : "");
  const [startsAt, setStartsAt] = useState(isoToLocalInput(coupon?.starts_at ?? null));
  const [endsAt, setEndsAt] = useState(isoToLocalInput(coupon?.ends_at ?? null));
  const [minOrder, setMinOrder] = useState(
    coupon?.min_order_amount !== null && coupon?.min_order_amount !== undefined
      ? String(coupon.min_order_amount)
      : ""
  );
  const [oncePerCustomer, setOncePerCustomer] = useState(coupon?.once_per_customer ?? false);
  const [isActive, setIsActive] = useState(coupon?.is_active ?? true);
  const [productIds, setProductIds] = useState<number[]>(
    coupon?.product_ids ?? (preselectedProductId ? [preselectedProductId] : [])
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const example = useMemo(() => {
    const value = toNumber(discountValue);
    if (!value || value <= 0) return null;

    const price = 20;
    const discount =
      discountType === "percent" ? (price * Math.min(value, 100)) / 100 : Math.min(value, price);

    return `Esempio: su un prodotto da €20,00 lo sconto è di €${discount.toFixed(2).replace(".", ",")}.`;
  }, [discountType, discountValue]);

  function toggleProduct(id: number) {
    setProductIds((current) =>
      current.includes(id) ? current.filter((productId) => productId !== id) : [...current, id]
    );
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const value = toNumber(discountValue);
    const minValue = minOrder.trim() === "" ? null : toNumber(minOrder);

    if (!code.trim()) return setError("Inserisci un codice.");
    if (!value || value <= 0) return setError("Inserisci uno sconto maggiore di zero.");
    if (discountType === "percent" && value > 100) return setError("La percentuale non può superare 100.");
    if (minValue !== null && (Number.isNaN(minValue) || minValue < 0)) {
      return setError("Importo minimo non valido.");
    }
    if (productIds.length === 0) return setError("Scegli almeno un prodotto.");

    const payload = {
      code: code.trim(),
      description: description.trim() || null,
      discount_type: discountType,
      discount_value: value,
      starts_at: localInputToIso(startsAt),
      ends_at: localInputToIso(endsAt),
      min_order_amount: minValue,
      once_per_customer: oncePerCustomer,
      is_active: isActive,
      product_ids: productIds,
    };

    setSaving(true);

    try {
      const res = await fetch(coupon ? `/api/admin/coupons/${coupon.id}` : "/api/admin/coupons", {
        method: coupon ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data: ApiError | null = await res.json().catch(() => null);

      if (!res.ok) {
        setError(apiErrorMessage(data, "Salvataggio non riuscito"));
        return;
      }

      router.push(returnTo);
      router.refresh();
    } catch {
      setError("Errore di rete");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ display: "grid", gap: 20 }}>
      <section style={cardStyle}>
        <h2 style={h2Style}>Codice</h2>

        <label style={labelStyle}>
          Codice che il cliente scrive nel carrello
          <input
            className="input"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, ""))}
            placeholder="ES. WINTER20"
            maxLength={50}
            required
          />
          <span style={hintStyle}>Solo lettere, numeri, - e _. Viene salvato in maiuscolo.</span>
        </label>

        <label style={labelStyle}>
          Nota interna (facoltativa, la vedi solo tu)
          <input
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Es. Promo Natale 2026"
            maxLength={255}
          />
        </label>
      </section>

      <section style={cardStyle}>
        <h2 style={h2Style}>Sconto</h2>

        <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
          <label style={radioStyle}>
            <input
              type="radio"
              name="discount_type"
              checked={discountType === "percent"}
              onChange={() => setDiscountType("percent")}
            />
            Percentuale (%)
          </label>

          <label style={radioStyle}>
            <input
              type="radio"
              name="discount_type"
              checked={discountType === "fixed"}
              onChange={() => setDiscountType("fixed")}
            />
            Importo fisso (€)
          </label>
        </div>

        <label style={labelStyle}>
          {discountType === "percent" ? "Percentuale di sconto" : "Sconto in euro (una volta per ordine)"}
          <input
            className="input"
            inputMode="decimal"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder={discountType === "percent" ? "Es. 20" : "Es. 5"}
            required
          />
          {example ? <span style={hintStyle}>{example}</span> : null}
        </label>

        <label style={labelStyle}>
          Importo minimo del carrello in euro (facoltativo)
          <input
            className="input"
            inputMode="decimal"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            placeholder="Vuoto = nessun minimo"
          />
          <span style={hintStyle}>Si conta tutto il carrello, non solo i prodotti scontati.</span>
        </label>
      </section>

      <section style={cardStyle}>
        <h2 style={h2Style}>Periodo e limiti</h2>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
          <label style={labelStyle}>
            Inizio (facoltativo)
            <input
              className="input"
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
            />
            <span style={hintStyle}>Vuoto = valido da subito</span>
          </label>

          <label style={labelStyle}>
            Fine (facoltativa)
            <input
              className="input"
              type="datetime-local"
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
            />
            <span style={hintStyle}>Vuoto = senza scadenza</span>
          </label>
        </div>

        <label style={checkboxStyle}>
          <input
            type="checkbox"
            checked={oncePerCustomer}
            onChange={(e) => setOncePerCustomer(e.target.checked)}
          />
          Ogni cliente può usarlo una sola volta
        </label>

        <label style={checkboxStyle}>
          <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Coupon attivo
        </label>
      </section>

      <section style={cardStyle}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <h2 style={h2Style}>Prodotti scontati ({productIds.length})</h2>

          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              className="btn"
              onClick={() => setProductIds(products.map((product) => product.id))}
            >
              Tutti
            </button>
            <button type="button" className="btn" onClick={() => setProductIds([])}>
              Nessuno
            </button>
          </div>
        </div>

        {products.length === 0 ? (
          <p style={{ opacity: 0.75 }}>Nessun prodotto: crea prima un prodotto.</p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {products.map((product) => (
              <label key={product.id} style={checkboxStyle}>
                <input
                  type="checkbox"
                  checked={productIds.includes(product.id)}
                  onChange={() => toggleProduct(product.id)}
                />
                <span>
                  {product.name}
                  <span style={{ opacity: 0.6, fontSize: 13 }}>
                    {" "}
                    ({product.type === "digital" ? "digitale" : "fisico"}
                    {product.is_active ? "" : ", non attivo"})
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
      </section>

      {error ? <p style={{ color: "#ff6b81", margin: 0 }}>{error}</p> : null}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Salvataggio..." : isEdit ? "Salva modifiche" : "Crea coupon"}
        </button>

        <Link href={returnTo} className="btn">
          Annulla
        </Link>
      </div>
    </form>
  );
}

const cardStyle: React.CSSProperties = {
  display: "grid",
  gap: 14,
  padding: 20,
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 16,
};

const h2Style: React.CSSProperties = { margin: 0, fontSize: 20 };

const labelStyle: React.CSSProperties = { display: "grid", gap: 6 };

const hintStyle: React.CSSProperties = { opacity: 0.6, fontSize: 13 };

const radioStyle: React.CSSProperties = { display: "flex", gap: 8, alignItems: "center", cursor: "pointer" };

const checkboxStyle: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "center",
  cursor: "pointer",
};