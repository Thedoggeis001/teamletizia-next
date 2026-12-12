"use client";

import { useState } from "react";
import { ApiError, apiErrorMessage } from "@/lib/admin-coupons";
import { ShippingSettingsData, ShippingZoneData, ShippingZoneKey } from "@/lib/admin-shipping";

type EditableRow = {
  key: number;
  weight: string;
  price: string;
};

type ZoneState = {
  rows: EditableRow[];
  threshold: string;
  saving: boolean;
  message: string | null;
  error: string | null;
};

let rowCounter = 0;
function nextKey() {
  rowCounter += 1;
  return rowCounter;
}

function toRows(zone: ShippingZoneData): EditableRow[] {
  return zone.rates.map((rate) => ({
    key: nextKey(),
    weight: String(rate.max_weight_grams),
    price: String(rate.price),
  }));
}

function toZoneState(zone: ShippingZoneData): ZoneState {
  return {
    rows: toRows(zone),
    threshold: zone.free_shipping_threshold !== null ? String(zone.free_shipping_threshold) : "",
    saving: false,
    message: null,
    error: null,
  };
}

function toNumber(value: string): number {
  return Number(value.trim().replace(",", "."));
}

function formatKg(grams: number): string {
  return `${(grams / 1000).toLocaleString("it-IT", { maximumFractionDigits: 2 })} kg`;
}

const ZONE_DESCRIPTIONS: Record<ShippingZoneKey, string> = {
  italy: "Solo Italia.",
  europe: "Gli altri paesi dell'Unione Europea.",
  world: "Tutti gli altri paesi (anche Regno Unito, Svizzera, Norvegia). Fuori UE ci sono dogana e possibili dazi per il cliente.",
};

export default function ShippingSettingsClient({ initial }: { initial: ShippingSettingsData }) {
  const [zones, setZones] = useState<ShippingZoneData[]>(initial.zones);
  const [states, setStates] = useState<Record<string, ZoneState>>(() =>
    Object.fromEntries(initial.zones.map((zone) => [zone.zone, toZoneState(zone)]))
  );

  function updateState(zone: ShippingZoneKey, patch: Partial<ZoneState>) {
    setStates((current) => ({ ...current, [zone]: { ...current[zone], ...patch } }));
  }

  function updateRow(zone: ShippingZoneKey, key: number, patch: Partial<EditableRow>) {
    setStates((current) => ({
      ...current,
      [zone]: {
        ...current[zone],
        rows: current[zone].rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
        message: null,
      },
    }));
  }

  function addRow(zone: ShippingZoneKey) {
    setStates((current) => {
      const rows = current[zone].rows;
      const lastWeight = rows.length ? toNumber(rows[rows.length - 1].weight) : 0;
      const suggested = lastWeight > 0 ? lastWeight + 1000 : 1000;

      return {
        ...current,
        [zone]: {
          ...current[zone],
          rows: [...rows, { key: nextKey(), weight: String(suggested), price: "" }],
          message: null,
        },
      };
    });
  }

  function removeRow(zone: ShippingZoneKey, key: number) {
    setStates((current) => ({
      ...current,
      [zone]: {
        ...current[zone],
        rows: current[zone].rows.filter((row) => row.key !== key),
        message: null,
      },
    }));
  }

  function copyFrom(target: ShippingZoneKey, source: ShippingZoneKey) {
    if (!source || source === target) return;

    setStates((current) => ({
      ...current,
      [target]: {
        ...current[target],
        rows: current[source].rows.map((row) => ({ ...row, key: nextKey() })),
        message: "Fasce copiate: controlla i prezzi e premi Salva.",
        error: null,
      },
    }));
  }

  async function save(zone: ShippingZoneKey) {
    const state = states[zone];

    // Controlli prima di inviare
    const rates = state.rows.map((row) => ({
      max_weight_grams: toNumber(row.weight),
      price: toNumber(row.price),
    }));

    for (const rate of rates) {
      if (!Number.isInteger(rate.max_weight_grams) || rate.max_weight_grams < 1 || rate.max_weight_grams > 100000) {
        updateState(zone, { error: "Ogni fascia deve avere un peso in grammi tra 1 e 100000.", message: null });
        return;
      }

      if (Number.isNaN(rate.price) || rate.price < 0) {
        updateState(zone, { error: "Ogni fascia deve avere un prezzo (0 o più).", message: null });
        return;
      }
    }

    const weights = rates.map((rate) => rate.max_weight_grams);
    if (new Set(weights).size !== weights.length) {
      updateState(zone, { error: "Ci sono due fasce con lo stesso peso massimo.", message: null });
      return;
    }

    const threshold = state.threshold.trim() === "" ? null : toNumber(state.threshold);
    if (threshold !== null && (Number.isNaN(threshold) || threshold < 0)) {
      updateState(zone, { error: "Soglia di spedizione gratuita non valida.", message: null });
      return;
    }

    updateState(zone, { saving: true, error: null, message: null });

    try {
      const res = await fetch(`/api/admin/shipping/${zone}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rates: [...rates].sort((a, b) => a.max_weight_grams - b.max_weight_grams),
          free_shipping_threshold: threshold,
        }),
      });

      const data: (ApiError & { message?: string; data?: ShippingSettingsData }) | null = await res
        .json()
        .catch(() => null);

      if (!res.ok || !data?.data) {
        updateState(zone, { saving: false, error: apiErrorMessage(data, "Salvataggio non riuscito") });
        return;
      }

      const saved = data.data.zones.find((item) => item.zone === zone);

      setZones(data.data.zones);

      if (saved) {
        setStates((current) => ({
          ...current,
          [zone]: { ...toZoneState(saved), message: data.message || "Salvato." },
        }));
      } else {
        updateState(zone, { saving: false, message: "Salvato." });
      }
    } catch {
      updateState(zone, { saving: false, error: "Errore di rete" });
    }
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <section style={infoStyle}>
        <p style={{ margin: 0 }}>
          Il costo di un pacco è il prezzo della <strong>fascia più piccola</strong> che contiene il suo peso.
          Se un pacco pesa più della fascia più alta, o la zona non ha fasce, in quella zona non si può spedire.
        </p>
        <p style={{ margin: "8px 0 0", opacity: 0.75 }}>
          Peso provvisorio dei prodotti senza peso: {initial.default_product_weight_grams} g. Paesi esclusi:{" "}
          {initial.blocked_countries.join(", ")}.
        </p>
      </section>

      {zones.map((zone) => {
        const state = states[zone.zone];
        const otherZones = zones.filter((item) => item.zone !== zone.zone);

        return (
          <section key={zone.zone} style={cardStyle}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div>
                <h2 style={{ margin: 0 }}>{zone.label}</h2>
                <p style={{ margin: "6px 0 0", opacity: 0.7, fontSize: 14, maxWidth: 640 }}>
                  {ZONE_DESCRIPTIONS[zone.zone]}
                </p>
                {zone.zone === "europe" ? (
                  <p style={{ margin: "6px 0 0", opacity: 0.55, fontSize: 13, maxWidth: 640 }}>
                    {initial.europe_countries.join(", ")}
                  </p>
                ) : null}
              </div>

              <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
                Copia fasce da
                <select
                  className="input"
                  value=""
                  onChange={(e) => copyFrom(zone.zone, e.target.value as ShippingZoneKey)}
                  style={{ width: "auto" }}
                >
                  <option value="">-</option>
                  {otherZones.map((other) => (
                    <option key={other.zone} value={other.zone}>
                      {other.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {state.rows.length === 0 ? (
              <p style={{ color: "#ffc400", margin: 0 }}>
                Nessuna fascia: in questa zona per ora non si spedisce.
              </p>
            ) : (
              <div style={{ display: "grid", gap: 8 }}>
                <div style={{ ...rowStyle, opacity: 0.6, fontSize: 13 }}>
                  <span>Fino a (grammi)</span>
                  <span>Prezzo (€)</span>
                  <span />
                </div>

                {state.rows.map((row) => {
                  const grams = toNumber(row.weight);

                  return (
                    <div key={row.key} style={rowStyle}>
                      <div>
                        <input
                          className="input"
                          inputMode="numeric"
                          value={row.weight}
                          onChange={(e) =>
                            updateRow(zone.zone, row.key, { weight: e.target.value.replace(/[^\d]/g, "") })
                          }
                          placeholder="Es. 1000"
                        />
                        {grams > 0 ? <span style={hintStyle}>= {formatKg(grams)}</span> : null}
                      </div>

                      <input
                        className="input"
                        inputMode="decimal"
                        value={row.price}
                        onChange={(e) => updateRow(zone.zone, row.key, { price: e.target.value })}
                        placeholder="Es. 6,50"
                      />

                      <button type="button" className="btn" onClick={() => removeRow(zone.zone, row.key)}>
                        Rimuovi
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <button type="button" className="btn" onClick={() => addRow(zone.zone)}>
                + Aggiungi fascia
              </button>
            </div>

            <label style={{ display: "grid", gap: 6, maxWidth: 320 }}>
              Spedizione gratuita sopra (€)
              <input
                className="input"
                inputMode="decimal"
                value={state.threshold}
                onChange={(e) => updateState(zone.zone, { threshold: e.target.value, message: null })}
                placeholder="Vuoto = mai gratuita"
              />
              <span style={hintStyle}>Si conta il totale dei prodotti dopo lo sconto del coupon.</span>
            </label>

            {state.message ? <p style={{ color: "#7dff9b", margin: 0 }}>{state.message}</p> : null}
            {state.error ? <p style={{ color: "#ff6b81", margin: 0 }}>{state.error}</p> : null}

            <div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => save(zone.zone)}
                disabled={state.saving}
              >
                {state.saving ? "Salvataggio..." : `Salva ${zone.label}`}
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  display: "grid",
  gap: 16,
  padding: 20,
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: 16,
};

const infoStyle: React.CSSProperties = {
  padding: 16,
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 14,
  background: "rgba(255,255,255,0.02)",
};

const rowStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(140px, 1fr) minmax(120px, 1fr) auto",
  gap: 10,
  alignItems: "start",
};

const hintStyle: React.CSSProperties = { display: "block", opacity: 0.55, fontSize: 12, marginTop: 4 };