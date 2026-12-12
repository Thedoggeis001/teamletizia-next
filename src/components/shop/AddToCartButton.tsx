"use client";

import Link from "next/link";
import { useState } from "react";
import { addCartItem } from "@/lib/cart";
import { isStoreLoggedIn } from "@/lib/storeAuth";

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

type Variant = {
  id: number;
  name: string;
  price?: number | string | null;
  additional_cost?: number | string | null;
  stock_status?: StockStatus | null;
  stock_left?: number | null;
};

type Props = {
  productId: number;
  disabled?: boolean;
  variants?: Variant[];
  /** Prodotto fisico con varianti: bisogna sceglierne una */
  requireVariant?: boolean;
};

function variantLabel(variant: Variant): string {
  if (variant.stock_status === "out_of_stock") return `${variant.name} — Out of stock`;
  if (variant.stock_status === "low_stock" && variant.stock_left) {
    return `${variant.name} — Only ${variant.stock_left} left`;
  }
  return variant.name;
}

export default function AddToCartButton({
  productId,
  disabled = false,
  variants = [],
  requireVariant = false,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string>("");

  const hasVariants = variants.length > 0;
  const selected = variants.find((variant) => String(variant.id) === variantId) ?? null;
  const selectedOut = selected?.stock_status === "out_of_stock";
  const needsChoice = requireVariant && !selected;
  const buttonDisabled = disabled || loading || needsChoice || selectedOut;

  async function onAdd() {
    setMessage(null);
    setError(null);

    if (!isStoreLoggedIn()) {
      setError("Please log in to the shop before adding products to your cart.");
      return;
    }

    if (needsChoice) {
      setError("Please choose an option first.");
      return;
    }

    setLoading(true);

    try {
      await addCartItem({
        productId,
        quantity: 1,
        variantId: selected ? selected.id : null,
      });

      setMessage(selected ? `Added to your cart: ${selected.name}.` : "Added to your cart.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add the product to your cart.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: "grid", gap: 12 }}>
      {hasVariants ? (
        <div style={{ display: "grid", gap: 6 }}>
          <label htmlFor="variant">{requireVariant ? "Choose an option" : "Option"}</label>
          <select
            id="variant"
            className="input"
            value={variantId}
            onChange={(e) => {
              setVariantId(e.target.value);
              setMessage(null);
              setError(null);
            }}
          >
            <option value="">{requireVariant ? "Select…" : "No option"}</option>
            {variants.map((variant) => (
              <option
                key={variant.id}
                value={variant.id}
                disabled={variant.stock_status === "out_of_stock"}
              >
                {variantLabel(variant)}
              </option>
            ))}
          </select>

          {selected?.stock_status === "low_stock" && selected.stock_left ? (
            <span style={{ fontSize: 14, color: "#ffc400" }}>Hurry: only {selected.stock_left} left.</span>
          ) : null}
        </div>
      ) : null}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button
          className="btn btn-primary"
          type="button"
          onClick={onAdd}
          disabled={buttonDisabled}
          style={{ opacity: buttonDisabled ? 0.5 : 1, cursor: buttonDisabled ? "not-allowed" : "pointer" }}
        >
          {loading ? "Adding..." : "Add to cart"}
        </button>

        <Link href="/cart" className="btn">
          Go to cart
        </Link>
      </div>

      {message ? <p style={{ margin: 0, color: "#7dff9b" }}>{message}</p> : null}
      {error ? <p style={{ margin: 0, color: "#ff6b81" }}>{error}</p> : null}
    </div>
  );
}