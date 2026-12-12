"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ApiError, apiErrorMessage } from "@/lib/admin-coupons";

type Props = {
  couponId: number;
  code: string;
  isActive: boolean;
  paidUses: number;
};

export default function CouponRowActions({ couponId, code, isActive, paidUses }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function setActive(next: boolean): Promise<boolean> {
    const res = await fetch(`/api/admin/coupons/${couponId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: next }),
    });

    const data: ApiError | null = await res.json().catch(() => null);

    if (!res.ok) {
      alert(apiErrorMessage(data, "Aggiornamento non riuscito"));
      return false;
    }

    return true;
  }

  async function onToggle() {
    if (isActive && !window.confirm(`Disattivare il coupon ${code}? I clienti non potranno più usarlo.`)) {
      return;
    }

    setBusy(true);

    try {
      if (await setActive(!isActive)) router.refresh();
    } catch {
      alert("Errore di rete");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!window.confirm(`Eliminare il coupon ${code}?`)) return;

    setBusy(true);

    try {
      const res = await fetch(`/api/admin/coupons/${couponId}`, { method: "DELETE" });
      const data: ApiError | null = await res.json().catch(() => null);

      if (res.status === 409) {
        const deactivate = window.confirm(
          `${apiErrorMessage(data, "Il coupon non si può eliminare.")}\n\nVuoi disattivarlo adesso?`
        );

        if (deactivate && (await setActive(false))) router.refresh();
        return;
      }

      if (!res.ok) {
        alert(apiErrorMessage(data, "Eliminazione non riuscita"));
        return;
      }

      router.refresh();
    } catch {
      alert("Errore di rete");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        disabled={busy}
        style={{
          ...buttonStyle,
          borderColor: isActive ? "rgba(255,255,255,0.18)" : "rgba(125,255,155,0.45)",
          color: isActive ? "inherit" : "#7dff9b",
          opacity: busy ? 0.5 : 1,
        }}
      >
        {isActive ? "Disattiva" : "Riattiva"}
      </button>

      {paidUses === 0 ? (
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          style={{
            ...buttonStyle,
            borderColor: "rgba(255,107,129,0.35)",
            color: "#ff8a9e",
            opacity: busy ? 0.5 : 1,
          }}
        >
          Elimina
        </button>
      ) : null}
    </>
  );
}

const buttonStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.18)",
  borderRadius: 8,
  padding: "6px 10px",
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
};