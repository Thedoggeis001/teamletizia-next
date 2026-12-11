"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = {
  productId: number | string;
  productName: string;
  isActive: boolean;
  // Non più usati: restano solo per compatibilità con page.tsx
  currentDescription?: string | null;
  currentPrice?: string | number;
  currentType?: string;
  currentImageUrl?: string | null;
};

type ToggleError = {
  ok?: boolean;
  error?: string;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
    [key: string]: unknown;
  };
};

export default function ToggleProductActiveButton({
  productId,
  productName,
  isActive,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function onToggle() {
    if (isActive) {
      const confirmed = window.confirm(
        `Disattivare "${productName}"?\n\nSparirà dallo shop e nessuno potrà comprarlo, nemmeno chi lo ha già nel carrello. Gli ordini già pagati restano intatti.`
      );

      if (!confirmed) return;
    }

    setLoading(true);

    try {
      // Manda SOLO lo stato: gli altri campi del prodotto non vengono toccati
      const res = await fetch(`/api/admin/store-products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !isActive }),
      });

      const data: ToggleError | null = await res.json().catch(() => null);

      if (!res.ok) {
        alert(
          data?.laravelBody?.message ||
            data?.error ||
            "Errore aggiornamento stato prodotto"
        );
        return;
      }

      router.refresh();
    } catch (error) {
      console.error("TOGGLE PRODUCT ACTIVE ERROR:", error);
      alert("Errore di rete");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={loading}
      style={{
        border: isActive
          ? "1px solid rgba(255,255,255,0.18)"
          : "1px solid rgba(125,255,155,0.45)",
        borderRadius: 8,
        padding: "6px 10px",
        background: "transparent",
        color: isActive ? "inherit" : "#7dff9b",
        cursor: loading ? "not-allowed" : "pointer",
        opacity: loading ? 0.5 : 1,
      }}
    >
      {loading ? "Aggiornamento..." : isActive ? "Disattiva" : "Riattiva"}
    </button>
  );
}