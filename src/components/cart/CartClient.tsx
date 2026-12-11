"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CartItem,
  CartOrder,
  cancelCheckout,
  clearStoredCartOrderId,
  getCart,
  getCartItemSubtotal,
  getCartItemUnitPrice,
  getCartTotals,
  getStoredCartOrderId,
  isOrderStillCart,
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

  async function onRemove(item: CartItem) {
    if (!cart?.id || paymentInProgress) return;

    setBusyItemId(item.id);
    setError(null);
    setNotice(null);

    try {
      const updated = await removeCartItem(cart.id, item.id);
      setCart(updated);

      if (!updated.items || updated.items.length === 0) {
        clearStoredCartOrderId();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove the item.");
    } finally {
      setBusyItemId(null);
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
              <span>Total</span>
              <strong>{formatPrice(totals.total)}</strong>
            </div>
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