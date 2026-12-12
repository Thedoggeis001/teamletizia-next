"use client";

import { useActionState } from "react";
import { saveLowStockThreshold, type LowStockState } from "./actions";

export default function LowStockSettings({ initialThreshold }: { initialThreshold: number | null }) {
  const initialState: LowStockState = { ok: true, message: null, threshold: initialThreshold };
  const [state, formAction, pending] = useActionState(saveLowStockThreshold, initialState);

  return (
    <section
      style={{
        border: "1px solid rgba(255,255,255,0.12)",
        borderRadius: 14,
        padding: 16,
        marginBottom: 24,
      }}
    >
      <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Avviso &quot;Only X left&quot;</h2>
      <p style={{ margin: "0 0 12px", opacity: 0.7, fontSize: 14 }}>
        Nel negozio compare &quot;Only X left&quot; quando un prodotto o una variante ha questa quantità o meno.
        Vuoto o 0 = non mostrarlo mai.
      </p>

      <form action={formAction} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input
          name="low_stock_threshold"
          className="input"
          inputMode="numeric"
          defaultValue={initialThreshold ?? ""}
          placeholder="Es. 5"
          style={{ width: 120 }}
        />
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Salvataggio..." : "Salva soglia"}
        </button>

        {state.message ? (
          <span style={{ fontSize: 14, color: state.ok ? "#7dff9b" : "#ff6b81" }}>{state.message}</span>
        ) : null}
      </form>
    </section>
  );
}