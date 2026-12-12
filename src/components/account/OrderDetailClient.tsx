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
  getSafeTrackingUrl,
  getShippingStatusLabel,
  isStripePayment,
  orderHasShipping,
  toNumber,
} from "@/lib/orders";
import { getCountryName } from "@/lib/countries";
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

  const hasShipping = orderHasShipping(order);
  const shippingAmount = toNumber(order.shipping_amount) ?? 0;
  const hasAddress = !!order.shipping_line1 && !!order.shipping_city;
  const hasDigitalItems = items.some((item) => item.product?.type === "digital");
  const trackingUrl = getSafeTrackingUrl(order);
  const isShipped = order.shipping_status === "shipped" || order.shipping_status === "delivered";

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
            <div className="muted" style={labelStyle}>Total</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 4 }}>
              {formatOrderPrice(order.total_amount)}
            </div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div className="muted" style={labelStyle}>Paid on</div>
            <div style={{ marginTop: 4 }}>{formatOrderDate(getOrderPaidDate(order))}</div>
          </div>

          <div className="card" style={{ padding: 14 }}>
            <div className="muted" style={labelStyle}>Payment</div>
            <div style={{ marginTop: 4, color: realPayment ? "#7dff9b" : "rgba(255,255,255,0.55)" }}>
              {getPaymentLabel(order)}
            </div>
          </div>

          {hasShipping ? (
            <div className="card" style={{ padding: 14 }}>
              <div className="muted" style={labelStyle}>Shipping</div>
              <div style={{ marginTop: 4 }}>{getShippingStatusLabel(order.shipping_status)}</div>
            </div>
          ) : null}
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
                        Option: {variantName}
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
                <span className="muted">
                  Discount{order.coupon_code ? ` (${order.coupon_code})` : ""}
                </span>
                <strong>- {formatOrderPrice(discount)}</strong>
              </div>
            ) : null}

            {hasShipping ? (
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span className="muted">Shipping</span>
                <strong style={{ color: shippingAmount === 0 ? "#7dff9b" : undefined }}>
                  {shippingAmount > 0 ? formatOrderPrice(shippingAmount) : "Free"}
                </strong>
              </div>
            ) : null}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                paddingTop: 12,
                borderTop: "1px solid rgba(255,255,255,0.1)",
              }}
            >
              <span>Total</span>
              <strong>{formatOrderPrice(order.total_amount)}</strong>
            </div>
          </div>
        )}
      </section>

      {hasShipping ? (
        <section className="card" style={{ padding: 24 }}>
          <h3 style={{ marginTop: 0 }}>Shipping</h3>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 20,
            }}
          >
            <div>
              <div className="muted" style={labelStyle}>Status</div>
              <div style={{ marginTop: 4 }}>{getShippingStatusLabel(order.shipping_status)}</div>

              <div className="muted" style={{ ...labelStyle, marginTop: 14 }}>Shipping cost</div>
              <div style={{ marginTop: 4 }}>
                {shippingAmount > 0 ? formatOrderPrice(shippingAmount) : "Free"}
              </div>

              {isShipped ? (
                <>
                  {order.shipped_at ? (
                    <>
                      <div className="muted" style={{ ...labelStyle, marginTop: 14 }}>Shipped on</div>
                      <div style={{ marginTop: 4 }}>{formatOrderDate(order.shipped_at)}</div>
                    </>
                  ) : null}

                  {order.delivered_at ? (
                    <>
                      <div className="muted" style={{ ...labelStyle, marginTop: 14 }}>Delivered on</div>
                      <div style={{ marginTop: 4 }}>{formatOrderDate(order.delivered_at)}</div>
                    </>
                  ) : null}
                </>
              ) : null}
            </div>

            <div>
              <div className="muted" style={labelStyle}>Ship to</div>

              {hasAddress ? (
                <address style={{ fontStyle: "normal", marginTop: 4, lineHeight: 1.6 }}>
                  <strong>{order.shipping_name}</strong>
                  <br />
                  {order.shipping_line1}
                  {order.shipping_line2 ? (
                    <>
                      <br />
                      {order.shipping_line2}
                    </>
                  ) : null}
                  <br />
                  {order.shipping_postal_code} {order.shipping_city}
                  <br />
                  {getCountryName(order.shipping_country)}
                  {order.shipping_phone ? (
                    <>
                      <br />
                      <span className="muted">{order.shipping_phone}</span>
                    </>
                  ) : null}
                </address>
              ) : (
                <p className="muted" style={{ margin: "4px 0 0" }}>
                  No address saved for this order. We&apos;ll contact you by email.
                </p>
              )}
            </div>
          </div>

          {isShipped && (order.shipping_carrier || order.tracking_number) ? (
            <div
              style={{
                marginTop: 20,
                padding: 16,
                borderRadius: 14,
                border: "1px solid rgba(90,176,255,0.35)",
                background: "rgba(90,176,255,0.06)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div style={{ display: "grid", gap: 4 }}>
                {order.shipping_carrier ? (
                  <div>
                    <span className="muted">Carrier: </span>
                    <strong>{order.shipping_carrier}</strong>
                  </div>
                ) : null}
                {order.tracking_number ? (
                  <div>
                    <span className="muted">Tracking number: </span>
                    <code>{order.tracking_number}</code>
                  </div>
                ) : null}
              </div>

              {trackingUrl ? (
                <a href={trackingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                  Track your parcel
                </a>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      {digitalKeys.length > 0 || hasDigitalItems || !hasShipping ? (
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
                  <div className="muted" style={labelStyle}>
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
      ) : null}
    </div>
  );
}

const labelStyle: React.CSSProperties = { fontSize: 12, textTransform: "uppercase" };