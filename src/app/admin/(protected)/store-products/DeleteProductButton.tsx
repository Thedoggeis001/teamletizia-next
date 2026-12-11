"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type DeleteProductButtonProps = {
  productId: number | string;
  productName: string;
};

type ApiError = {
  ok?: boolean;
  error?: string;
  laravelStatus?: number;
  laravelBody?: {
    message?: string;
    errors?: Record<string, string[]>;
    [key: string]: unknown;
  };
};

function errorMessage(data: ApiError | null, fallback: string): string {
  return data?.laravelBody?.message || data?.error || fallback;
}

export default function DeleteProductButton({
  productId,
  productName,
}: DeleteProductButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function deactivate(): Promise<void> {
    const res = await fetch(`/api/admin/store-products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: false }),
    });

    const data: ApiError | null = await res.json().catch(() => null);

    if (!res.ok) {
      alert(errorMessage(data, "Errore disattivazione prodotto"));
      return;
    }

    alert(`"${productName}" disattivato: non è più visibile nello shop.`);
    router.refresh();
  }

  async function onDelete() {
    const confirmed = window.confirm(
      `Vuoi davvero eliminare il prodotto "${productName}"?`
    );

    if (!confirmed) return;

    setLoading(true);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}`, {
        method: "DELETE",
      });

      const data: ApiError | null = await res.json().catch(() => null);

      // 409 = prodotto venduto o presente in un carrello: proponi di disattivarlo
      if (res.status === 409) {
        const wantsDeactivate = window.confirm(
          `${errorMessage(data, "Il prodotto non si può eliminare.")}\n\nVuoi disattivarlo adesso?`
        );

        if (wantsDeactivate) {
          await deactivate();
        }

        return;
      }

      if (!res.ok) {
        alert(errorMessage(data, "Errore eliminazione prodotto"));
        return;
      }

      router.refresh();
    } catch (error) {
      console.error("DELETE PRODUCT ERROR:", error);
      alert("Errore di rete");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={onDelete}
      disabled={loading}
      style={{
        border: "1px solid rgba(255,107,129,0.35)",
        borderRadius: 8,
        padding: "6px 10px",
        background: "transparent",
        color: "#ff8a9e",
        cursor: loading ? "not-allowed" : "pointer",
        opacity: loading ? 0.5 : 1,
      }}
    >
      {loading ? "Attendere..." : "Elimina"}
    </button>
  );
}