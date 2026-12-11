"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  OrderKey,
  UserOrder,
  formatOrderDate,
  formatOrderPrice,
  getOrder,
  getOrderItemName,
  getOrderItemSubtotal,
  getOrderItemUnitPrice,
  getOrderItemVariantName,
  getOrderKeys,
  getOrderPaidDate,
  getOrderStatusLabel,
  getPaymentLabel,
  isStripePayment,
  toNumber,
} from "@/lib/orders";
import { isStoreLoggedIn } from "@/lib/storeAuth";

type OrderDetailClientProps = {
  orderId: number;
};

function CopyKeyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" className="btn" onClick={copy}>
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

export default function OrderDetailClient({ orderId }: OrderDetailClientProps) {
  const [order, setOrder] = useState<UserOrder | null>(null);
  const [digitalKeys, setDigitalKeys] = useState<OrderKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      if (!isStoreLoggedIn()) {
        if (mounted) {
          setLoggedIn(false);
          setLoading(false);
        }
        return;
      }

      try {
        const [orderData, keysData] = await Promise.all([
          getOrder(orderId),
          getOrderKeys(orderId),
        ]);

        if (!mounted) return;

        setLoggedIn(true);
        setOrder(orderData);
        setDigitalKeys(Array.isArray(keysData) ? keysData : []);
      } catch (err) {
        if (!mounted) return;
        setLoggedIn(true);
        setOrder(null);
        setDigitalKeys([]);
        setError(err instanceof Error ? err.message : "Could not load this order.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, [orderId]);

  if (loading) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <p className="muted" style={{ margin: 0 }}>Loading order...</p>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Login required</h2>
        <p className="muted">Log in to the shop to see this order and your digital keys.</p>
        <Link href="/shop" className="btn btn-primary">
          Go to the shop
        </Link>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Order not available</h2>
        <p style={{ color: "#ff6b81" }}>{error ?? "Order not found."}</p>
        <Link href="/account/orders" className="btn">
          Back to my orders
        </Link>
      </div>
    );
  }

  const items = order.items ?? [];
  const discount = toNumber(order.discount_amount) ?? 0;
  const realPayment = isStripePayment(order);

  /** Nome da mostrare sopra una key: quello salvato nell'ordine, se c'è */
  function getKeyProductName(entry: OrderKey): string {
    const item = items.find((i) => i.product_id === entry.product_id);
    if (item) return getOrderItemName(item);
    return entry.product?.name ?? "Digital key";
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      <section className="card" style={{ padding: 24 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            flexWrap: "wrap",
          }}
        >
          <div>
            <h2 style={{ margin: 0, fontSize: 30 }}>Order #{order.id}</h2>
            <p className="muted" style={{ margin: "8px 0 0" }}>
              {getOrderStatusLabel(order.status)}
            </p>
          </div>

          <Link href="/account/orders" className="btn">
            Back to my orders
          </Link>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 12,
            marginTop: 20,
          }}
        >
          <div className="card" style={{ padding: 14 }}>
            <div className="muted" style={{ fontSize: 12, textTransform: "uppercase" }}>Total</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
              {formatOrderPrice(order.total_amount)}
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div className="muted" style={{ fontSize: 12, textTransform: "uppercase" }}>Paid on</div>
            <div style={{ marginTop: 4 }}>{formatOrderDate(getOrderPaidDate(order))}</div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div className="muted" style={{ fontSize: 12, textTransform: "uppercase" }}>Payment</div>
            <div style={{ marginTop: 4, color: realPayment ? "#7dff9b" : "rgba(255,255,255,0.55)" }}>
              {getPaymentLabel(order)}
            </div>
          </div>
        </div>
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Products</h3>

        {items.length === 0 ? (
          <p className="muted">No product details available.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {items.map((item) => {
              const variantName = getOrderItemVariantName(item);

              return (
                <article
                  key={item.id}
                  style={{
                    border: "1px solid rgba(255,255,255,0.08)",
                    borderRadius: 14,
                    padding: 14,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <strong>{getOrderItemName(item)}</strong>
                    {variantName ? (
                      <div className="muted" style={{ marginTop: 4 }}>
                        Variant: {variantName}
                      </div>
                    ) : null}
                    <div className="muted" style={{ marginTop: 4 }}>
                      {item.quantity} × {formatOrderPrice(getOrderItemUnitPrice(item))}
                    </div>
                  </div>

                  <strong>{formatOrderPrice(getOrderItemSubtotal(item))}</strong>
                </article>
              );
            })}

            {discount > 0 ? (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">Discount</span>
                <strong>- {formatOrderPrice(discount)}</strong>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section className="card" style={{ padding: 24 }}>
        <h3 style={{ marginTop: 0 }}>Digital keys</h3>

        {digitalKeys.length === 0 ? (
          <p className="muted">No digital keys for this order.</p>
        ) : (
          <div style={{ display: "grid", gap: 12 }}>
            {digitalKeys.map((entry) => (
              <article
                key={entry.id}
                style={{
                  border: "1px solid rgba(125,255,155,0.25)",
                  background: "rgba(125,255,155,0.05)",
                  borderRadius: 14,
                  padding: 14,
                }}
              >
                <div className="muted" style={{ fontSize: 12, textTransform: "uppercase" }}>
                  {getKeyProductName(entry)}
                </div>

                <div
                  style={{
                    display: "flex",
                    gap: 12,
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    marginTop: 8,
                  }}
                >
                  <code
                    style={{
                      wordBreak: "break-all",
                      fontSize: 15,
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: "rgba(0,0,0,0.3)",
                      border: "1px solid rgba(255,255,255,0.1)",
                      flex: 1,
                    }}
                  >
                    {entry.key_value}
                  </code>

                  <CopyKeyButton value={entry.key_value} />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
