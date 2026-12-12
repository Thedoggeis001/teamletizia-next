"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AdminCoupon,
  ApiError,
  COUPON_STATUS_COLORS,
  COUPON_STATUS_LABELS,
  apiErrorMessage,
  formatCouponPeriod,
  formatCouponValue,
} from "@/lib/admin-coupons";

type CouponsResponse = {
  data?: AdminCoupon[] | null;
};

export default function ProductCouponsManager({ productId }: { productId: number | string }) {
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const productEditUrl = `/admin/store-products/${productId}/edit`;

  const loadCoupons = useCallback(async () => {
    setLoading(true);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}/coupons`, { cache: "no-store" });
      const data: (CouponsResponse & ApiError) | null = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(apiErrorMessage(data, "Errore caricamento coupon"));
      }

      setCoupons(Array.isArray(data?.data) ? data.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore caricamento coupon");
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  // Prima i coupon che valgono per questo prodotto
  const sorted = useMemo(
    () => [...coupons].sort((a, b) => Number(Boolean(b.applies)) - Number(Boolean(a.applies)) || b.id - a.id),
    [coupons]
  );

  const appliedCount = coupons.filter((coupon) => coupon.applies).length;

  async function toggle(coupon: AdminCoupon) {
    const next = !coupon.applies;

    setBusyId(coupon.id);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch(`/api/admin/store-products/${productId}/coupons/${coupon.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applies: next }),
      });

      const data: ApiError | null = await res.json().catch(() => null);

      if (!res.ok) {
        setError(apiErrorMessage(data, "Aggiornamento non riuscito"));
        return;
      }

      setMessage(
        next
          ? `Il coupon ${coupon.code} ora vale per questo prodotto.`
          : `Il coupon ${coupon.code} non vale più per questo prodotto.`
      );
      await loadCoupons();
    } catch {
      setError("Errore di rete");
    } finally {
      setBusyId(null);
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
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2 style={{ margin: 0 }}>Coupon</h2>
          <p style={{ margin: "6px 0 0", opacity: 0.75 }}>
            {appliedCount === 0
              ? "Nessun coupon vale per questo prodotto."
              : `${appliedCount} coupon valgono per questo prodotto.`}
          </p>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href={`/admin/coupons/new?product=${productId}`} className="btn btn-primary">
            + Nuovo coupon per questo prodotto
          </Link>
          <Link href="/admin/coupons" className="btn">
            Tutti i coupon
          </Link>
        </div>
      </div>

      {message ? <p style={{ color: "#7dff9b", marginBottom: 0 }}>{message}</p> : null}
      {error ? <p style={{ color: "#ff6b81", marginBottom: 0 }}>{error}</p> : null}

      <div style={{ marginTop: 18 }}>
        {loading && coupons.length === 0 ? (
          <p>Caricamento coupon...</p>
        ) : coupons.length === 0 ? (
          <p style={{ opacity: 0.75 }}>Non hai ancora creato nessun coupon.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {sorted.map((coupon) => (
              <article
                key={coupon.id}
                style={{
                  border: coupon.applies
                    ? "1px solid rgba(125,255,155,0.35)"
                    : "1px solid rgba(255,255,255,0.08)",
                  background: coupon.applies ? "rgba(125,255,155,0.04)" : "transparent",
                  borderRadius: 14,
                  padding: 14,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 16,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                    <strong style={{ letterSpacing: 0.5 }}>{coupon.code}</strong>
                    <span>{formatCouponValue(coupon)}</span>
                    <span
                      style={{
                        padding: "2px 8px",
                        borderRadius: 999,
                        fontSize: 12,
                        border: `1px solid ${COUPON_STATUS_COLORS[coupon.status]}`,
                        color: COUPON_STATUS_COLORS[coupon.status],
                      }}
                    >
                      {COUPON_STATUS_LABELS[coupon.status]}
                    </span>
                  </div>

                  <div style={{ marginTop: 6, opacity: 0.7, fontSize: 14 }}>
                    {formatCouponPeriod(coupon)}
                    {" · "}
                    vale per {coupon.products.length} {coupon.products.length === 1 ? "prodotto" : "prodotti"}
                    {" · "}
                    usato {coupon.paid_uses} {coupon.paid_uses === 1 ? "volta" : "volte"}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(coupon.applies)}
                      disabled={busyId === coupon.id}
                      onChange={() => toggle(coupon)}
                    />
                    Vale per questo prodotto
                  </label>

                  <Link
                    href={`/admin/coupons/${coupon.id}/edit?returnTo=${encodeURIComponent(productEditUrl)}`}
                    className="btn"
                  >
                    Modifica
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}