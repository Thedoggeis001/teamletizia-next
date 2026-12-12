"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CartItem,
  CartOrder,
  applyCartCoupon,
  cancelCheckout,
  clearStoredCartOrderId,
  getCart,
  getCartItemSubtotal,
  getCartItemUnitPrice,
  getCartTotals,
  getStoredCartOrderId,
  isOrderStillCart,
  removeCartCoupon,
  removeCartItem,
} from "@/lib/cart";
import { isStoreLoggedIn } from "@/lib/storeAuth";

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

export default function CartClient() {
  const [cart, setCart] = useState<CartOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [busyItemId, setBusyItemId] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [couponInput, setCouponInput] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const isLogged = isStoreLoggedIn();

      if (!mounted) return;
      setLoggedIn(isLogged);

      if (!isLogged) {
        setCart(null);
        setLoading(false);
        return;
      }

      const orderId = getStoredCartOrderId();

      if (!orderId) {
        setCart(null);
        setLoading(false);
        return;
      }

      try {
        const order = await getCart(orderId);
        if (!mounted) return;

        // Ordine già pagato o annullato: non è più il carrello
        if (!isOrderStillCart(order)) {
          clearStoredCartOrderId();
          setCart(null);
          return;
        }

        setCart(order);
      } catch (err) {
        if (!mounted) return;
        clearStoredCartOrderId();
        setCart(null);
        setError(err instanceof Error ? err.message : "Could not load your cart.");
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, []);

  const items = cart?.items ?? [];
  const totals = useMemo(() => getCartTotals(cart), [cart]);
  const paymentInProgress = cart?.status === "awaiting_payment";
  const couponCode = cart?.coupon_code ?? null;

  async function onRemove(item: CartItem) {
    if (!cart?.id || paymentInProgress) return;

    const previousCoupon = cart.coupon_code ?? null;

    setBusyItemId(item.id);
    setError(null);
    setNotice(null);
    setCouponError(null);

    try {
      const updated = await removeCartItem(cart.id, item.id);
      setCart(updated);

      if (!updated.items || updated.items.length === 0) {
        clearStoredCartOrderId();
      }

      // Il coupon è stato tolto perché non vale più per il carrello
      if (previousCoupon && !updated.coupon_code && updated.items && updated.items.length > 0) {
        setNotice(`The discount code ${previousCoupon} was removed because it no longer applies to your cart.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the item.");
    } finally {
      setBusyItemId(null);
    }
  }

  async function onApplyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!cart?.id || paymentInProgress) return;

    const code = couponInput.trim();

    if (!code) {
      setCouponError("Enter a discount code.");
      return;
    }

    setCouponBusy(true);
    setCouponError(null);
    setNotice(null);

    try {
      const updated = await applyCartCoupon(cart.id, code);
      setCart(updated);
      setCouponInput("");
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : "Could not apply the discount code.");
    } finally {
      setCouponBusy(false);
    }
  }

  async function onRemoveCoupon() {
    if (!cart?.id || paymentInProgress) return;

    setCouponBusy(true);
    setCouponError(null);
    setNotice(null);

    try {
      const updated = await removeCartCoupon(cart.id);
      setCart(updated);
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : "Could not remove the discount code.");
    } finally {
      setCouponBusy(false);
    }
  }

  async function onCancelPayment() {
    if (!cart?.id) return;

    setCancelling(true);
    setError(null);
    setNotice(null);

    try {
      await cancelCheckout(cart.id);
      const updated = await getCart(cart.id);

      if (!isOrderStillCart(updated)) {
        // Nel frattempo il pagamento è stato completato
        clearStoredCartOrderId();
        setCart(null);
        setNotice("This payment was already completed. Check your orders.");
        return;
      }

      setCart(updated);
      setNotice("Payment cancelled. You can now change your cart.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the payment.");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return <p>Loading your cart...</p>;
  }

  if (!loggedIn) {
    return (
      <section className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Login required</h2>
        <p>Log in to the shop to use your cart.</p>
        <Link href="/shop" className="btn btn-primary">
          Go to the shop
        </Link>
      </section>
    );
  }

  if (!cart || items.length === 0) {
    return (
      <section className="card" style={{ padding: 24 }}>
        <h2 style={{ marginTop: 0 }}>Your cart is empty</h2>
        <p>You haven&apos;t added any products yet.</p>
        {notice ? <p style={{ color: "#7dff9b" }}>{notice}</p> : null}
        {error ? <p style={{ color: "#ff6b81" }}>{error}</p> : null}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <Link href="/shop" className="btn btn-primary">
            Go to the shop
          </Link>
          <Link href="/account/orders" className="btn">
            My orders
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {paymentInProgress ? (
        <section
          className="card"
          style={{
            padding: 20,
            border: "1px solid rgba(255,196,0,0.45)",
            background: "rgba(255,196,0,0.06)",
          }}
        >
          <h2 style={{ marginTop: 0, marginBottom: 8 }}>Payment in progress</h2>
          <p style={{ margin: "0 0 16px", opacity: 0.85 }}>
            You started a payment for this cart. Continue it, or cancel it to change your cart.
          </p>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <Link href="/checkout" className="btn btn-primary">
              Continue payment
            </Link>

            <button
              type="button"
              className="btn"
              onClick={onCancelPayment}
              disabled={cancelling}
              style={{ opacity: cancelling ? 0.5 : 1 }}
            >
              {cancelling ? "Cancelling..." : "Cancel payment"}
            </button>
          </div>
        </section>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 24,
          alignItems: "start",
        }}
      >
        <section className="card" style={{ padding: 20 }}>
          <h2 style={{ marginTop: 0, marginBottom: 18 }}>Items</h2>

          <div style={{ display: "grid", gap: 16 }}>
            {items.map((item) => {
              const product = item.product;
              const variant = item.variant;
              const unitPrice = getCartItemUnitPrice(item);
              const subtotal = getCartItemSubtotal(item);
              const removeDisabled = paymentInProgress || busyItemId === item.id;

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
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 16,
                      alignItems: "start",
                      flexWrap: "wrap",
                    }}
                  >
                    <div>
                      <h3 style={{ margin: "0 0 6px" }}>{product?.name ?? "Product"}</h3>

                      {variant ? (
                        <p style={{ margin: "0 0 6px", opacity: 0.75 }}>
                          Variant: {variant.name}
                        </p>
                      ) : null}

                      <p style={{ margin: 0, opacity: 0.75 }}>Quantity: {item.quantity}</p>
                    </div>

                    <button
                      type="button"
                      className="btn"
                      onClick={() => onRemove(item)}
                      disabled={removeDisabled}
                      title={paymentInProgress ? "Cancel the payment to change your cart" : undefined}
                      style={{
                        opacity: removeDisabled ? 0.45 : 1,
                        cursor: removeDisabled ? "not-allowed" : "pointer",
                      }}
                    >
                      {busyItemId === item.id ? "Removing..." : "Remove"}
                    </button>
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
          <h2 style={{ marginTop: 0, marginBottom: 18 }}>Summary</h2>

          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span>Items</span>
              <strong>{totals.quantity}</strong>
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
              <span>Subtotal</span>
              <span>{formatPrice(totals.subtotal)}</span>
            </div>

            {couponCode ? (
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  color: "#7dff9b",
                }}
              >
                <span>
                  Discount <strong>({couponCode})</strong>
                </span>
                <span>-{formatPrice(totals.discount)}</span>
              </div>
            ) : null}

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: 12,
                paddingTop: 12,
                borderTop: "1px solid rgba(255,255,255,0.1)",
                fontSize: 18,
              }}
            >
              <span>Total</span>
              <strong>{formatPrice(totals.total)}</strong>
            </div>
          </div>

          <div style={{ marginTop: 18 }}>
            {couponCode ? (
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span style={{ opacity: 0.8, fontSize: 14 }}>Discount code applied.</span>
                <button
                  type="button"
                  className="btn"
                  onClick={onRemoveCoupon}
                  disabled={couponBusy || paymentInProgress}
                  style={{ opacity: couponBusy || paymentInProgress ? 0.45 : 1 }}
                >
                  {couponBusy ? "Removing..." : "Remove code"}
                </button>
              </div>
            ) : (
              <form onSubmit={onApplyCoupon} style={{ display: "grid", gap: 8 }}>
                <label htmlFor="discount-code" style={{ fontSize: 14, opacity: 0.85 }}>
                  Discount code
                </label>

                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    id="discount-code"
                    className="input"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter your code"
                    maxLength={50}
                    autoComplete="off"
                    disabled={couponBusy || paymentInProgress}
                    style={{ flex: 1, minWidth: 0, textTransform: "uppercase" }}
                  />
                  <button
                    type="submit"
                    className="btn"
                    disabled={couponBusy || paymentInProgress}
                    style={{ opacity: couponBusy || paymentInProgress ? 0.45 : 1 }}
                  >
                    {couponBusy ? "Applying..." : "Apply"}
                  </button>
                </div>
              </form>
            )}

            {couponError ? <p style={{ margin: "8px 0 0", color: "#ff6b81", fontSize: 14 }}>{couponError}</p> : null}
          </div>

          {notice ? <p style={{ marginTop: 14, color: "#7dff9b" }}>{notice}</p> : null}
          {error ? <p style={{ marginTop: 14, color: "#ff6b81" }}>{error}</p> : null}

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 18 }}>
            <Link href="/checkout" className="btn btn-primary">
              {paymentInProgress ? "Continue payment" : "Checkout"}
            </Link>

            <Link href="/shop" className="btn">
              Continue shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}