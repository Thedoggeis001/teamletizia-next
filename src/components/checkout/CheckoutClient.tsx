"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CartOrder,
  EMAIL_NOT_VERIFIED_CODE,
  cartHasPhysicalItems,
  clearStoredCartOrderId,
  getCart,
  getCartItemSubtotal,
  getCartItemUnitPrice,
  getCartShipping,
  getCartTotals,
  getShippingZoneLabel,
  getStoredCartOrderId,
  toCartAmount,
} from "@/lib/cart";
import {
  getStoreMe,
  getStoreToken,
  isEmailVerified,
  isStoreLoggedIn,
  resendVerificationEmail,
} from "@/lib/storeAuth";

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

export default function CheckoutClient() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [cart, setCart] = useState<CartOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Spedizione: null = da calcolare (manca l'indirizzo o non si può spedire)
  const [shippingAmount, setShippingAmount] = useState<number | null>(0);
  const [shippingZone, setShippingZone] = useState<string | null>(null);

  // Email non confermata
  const [needsVerification, setNeedsVerification] = useState(false);
  const [customerEmail, setCustomerEmail] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);

      const isLogged = isStoreLoggedIn();
      setLoggedIn(isLogged);

      if (!isLogged) {
        setLoading(false);
        return;
      }

      // Account: serve sapere se l'email è confermata
      try {
        const me = await getStoreMe();
        setCustomerEmail(me.email);
        setNeedsVerification(!isEmailVerified(me));
      } catch {
        // se non riusciamo a leggere l'account, ci pensa Laravel al momento del pagamento
      }

      const orderId = getStoredCartOrderId();

      if (!orderId) {
        setCart(null);
        setLoading(false);
        return;
      }

      try {
        const order = await getCart(orderId);
        setCart(order);

        if (cartHasPhysicalItems(order.items)) {
          try {
            const shipping = await getCartShipping(order.id);
            const amount = shipping.quote?.amount;

            setShippingAmount(amount === null || amount === undefined ? null : toCartAmount(amount));
            setShippingZone(shipping.quote?.zone ?? null);
          } catch {
            setShippingAmount(null);
          }
        } else {
          setShippingAmount(0);
        }
      } catch (err) {
        clearStoredCartOrderId();
        setCart(null);
        setError(err instanceof Error ? err.message : "Could not load your order.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const hasPhysical = cartHasPhysicalItems(cart?.items);
  const totals = useMemo(
    () => getCartTotals(cart, hasPhysical ? shippingAmount : 0),
    [cart, hasPhysical, shippingAmount]
  );

  const shippingMissing = hasPhysical && shippingAmount === null;
  const canPay = !processing && !needsVerification && !shippingMissing;

  async function onResend() {
    setResending(true);
    setResendMessage(null);

    try {
      const result = await resendVerificationEmail();

      if (result.alreadyVerified) {
        setNeedsVerification(false);
        setError(null);
      }

      setResendMessage(result.message);
    } catch (err) {
      setResendMessage(err instanceof Error ? err.message : "Could not send the email.");
    } finally {
      setResending(false);
    }
  }

  async function onCheckout() {
    if (!cart?.id || !canPay) return;

    setProcessing(true);
    setError(null);

    try {
      const token = getStoreToken();

      if (!token) {
        throw new Error("Please log in to complete your order.");
      }

      const res = await fetch(`/api/store/stripe/checkout/${cart.id}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      const data = await res.json().catch(() => null);

      // Email non confermata: mostriamo l'avviso, il carrello resta com'è
      if (res.status === 403 && data?.code === EMAIL_NOT_VERIFIED_CODE) {
        setNeedsVerification(true);
        setProcessing(false);
        return;
      }

      if (res.status === 429) {
        throw new Error("Too many attempts. Please wait a minute and try again.");
      }

      if (!res.ok) {
        throw new Error(data?.message || data?.error || "Could not start the payment. Please try again.");
      }

      const url = data?.url ?? data?.data?.url;

      if (!url) {
        throw new Error("Could not start the payment. Please try again.");
      }

      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start the payment.");
      setProcessing(false);
    }
  }

  if (loading || loggedIn === null) {
    return <p>Loading your order...</p>;
  }

  if (!loggedIn) {
    return (
      <section className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Please log in</h2>
        <p>Log in to the shop before completing your order.</p>
        <Link href="/shop" className="btn btn-primary">
          Go to the shop
        </Link>
      </section>
    );
  }

  if (!cart || !cart.items || cart.items.length === 0) {
    return (
      <section className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Nothing to check out</h2>
        <p>Your cart is empty.</p>
        {error ? <p style={{ color: "#ff6b81" }}>{error}</p> : null}
        <Link href="/shop" className="btn btn-primary">
          Go to the shop
        </Link>
      </section>
    );
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
        gap: 24,
        alignItems: "start",
      }}
    >
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0, marginBottom: 18 }}>Order summary</h2>

        <div style={{ display: "grid", gap: 16 }}>
          {cart.items.map((item) => {
            const product = item.product;
            const variant = item.variant;
            const unitPrice = getCartItemUnitPrice(item);
            const subtotal = getCartItemSubtotal(item);

            return (
              <article
                key={item.id}
                style={{
                  border: "1px solid rgba(255,255,255,0.08)",
                  borderRadius: 14,
                  padding: 16,
                  display: "grid",
                  gap: 10,
                }}
              >
                <div>
                  <h3 style={{ margin: "0 0 6px" }}>{product?.name ?? "Product"}</h3>
                  {variant ? (
                    <p style={{ margin: "0 0 6px", opacity: 0.75 }}>Variant: {variant.name}</p>
                  ) : null}
                  <p style={{ margin: 0, opacity: 0.75 }}>Quantity: {item.quantity}</p>
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    flexWrap: "wrap",
                    opacity: 0.9,
                  }}
                >
                  <span>Unit price: {formatPrice(unitPrice)}</span>
                  <strong>Subtotal: {formatPrice(subtotal)}</strong>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <aside className="card" style={{ padding: 20 }}>
        <h2 style={{ marginTop: 0, marginBottom: 18 }}>Payment</h2>

        <div style={{ display: "grid", gap: 10 }}>
          <Row label={`Products (${totals.quantity})`} value={formatPrice(totals.subtotal)} />

          {totals.discount > 0 ? (
            <Row
              label={`Discount${cart.coupon_code ? ` (${cart.coupon_code})` : ""}`}
              value={`−${formatPrice(totals.discount)}`}
            />
          ) : null}

          {hasPhysical ? (
            <Row
              label={`Shipping${shippingZone ? ` (${getShippingZoneLabel(shippingZone)})` : ""}`}
              value={
                shippingAmount === null ? "—" : shippingAmount === 0 ? "Free" : formatPrice(shippingAmount)
              }
            />
          ) : null}

          <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: 10 }}>
            <Row label="Total" value={formatPrice(totals.total)} strong />
          </div>
        </div>

        {needsVerification ? (
          <div
            role="status"
            style={{
              marginTop: 16,
              padding: "12px 14px",
              borderRadius: 14,
              border: "1px solid rgba(255,196,0,0.45)",
              color: "#ffd966",
              lineHeight: 1.5,
              fontSize: 14,
            }}
          >
            <strong>Please confirm your email address before paying.</strong>
            <div style={{ marginTop: 4, opacity: 0.85 }}>
              We sent a confirmation link{customerEmail ? ` to ${customerEmail}` : ""}. Your cart is saved.
            </div>
            <button
              type="button"
              className="btn"
              onClick={onResend}
              disabled={resending}
              style={{ marginTop: 10 }}
            >
              {resending ? "Sending..." : "Send the link again"}
            </button>
            {resendMessage ? <div style={{ marginTop: 8 }}>{resendMessage}</div> : null}
          </div>
        ) : null}

        {shippingMissing ? (
          <p style={{ marginTop: 16, color: "#ffd966", lineHeight: 1.6 }}>
            Add your shipping address in the cart before paying.{" "}
            <Link href="/cart">Go to the cart</Link>
          </p>
        ) : (
          <p style={{ marginTop: 16, color: "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>
            You will be redirected to Stripe to pay securely.
          </p>
        )}

        {error ? <p style={{ marginTop: 14, color: "#ff6b81" }}>{error}</p> : null}

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
          <button type="button" className="btn btn-primary" onClick={onCheckout} disabled={!canPay}>
            {processing ? "Redirecting..." : "Pay with Stripe"}
          </button>

          <Link href="/cart" className="btn">
            Back to cart
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
      <span>{label}</span>
      {strong ? <strong>{value}</strong> : <span>{value}</span>}
    </div>
  );
}