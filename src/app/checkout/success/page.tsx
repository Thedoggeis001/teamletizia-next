"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { clearStoredCartOrderId, getStoredCartOrderId } from "@/lib/cart";
import { UserOrder, formatOrderPrice, getOrder } from "@/lib/orders";

/** Ogni quanto controllare l'ordine (ms) e per quante volte al massimo (~30 secondi) */
const POLL_INTERVAL_MS = 2000;
const MAX_ATTEMPTS = 15;

type Phase =
  | "checking"      // in attesa della conferma dal webhook
  | "confirmed"     // pagato
  | "not_completed" // pagamento annullato o scaduto
  | "slow"          // nessuna conferma dopo ~30 secondi
  | "unknown";      // nessun ordine da controllare (altro dispositivo, non loggato…)

type OrderWithAttention = UserOrder & { needs_attention?: boolean | null };

export default function CheckoutSuccessPage() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [order, setOrder] = useState<OrderWithAttention | null>(null);

  useEffect(() => {
    const orderId = getStoredCartOrderId();

    if (!orderId) {
      setPhase("unknown");
      return;
    }

    let cancelled = false;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function check() {
      if (cancelled || orderId === null) return;
      attempts += 1;

      try {
        const current = (await getOrder(orderId)) as OrderWithAttention;
        if (cancelled) return;

        if (current.status === "paid") {
          // Pagamento confermato: il prossimo acquisto userà un carrello nuovo
          clearStoredCartOrderId();
          setOrder(current);
          setPhase("confirmed");
          return;
        }

        if (current.status === "pending" || current.status === "cancelled" || current.status === "failed") {
          setOrder(current);
          setPhase("not_completed");
          return;
        }
        // "awaiting_payment": il webhook non è ancora arrivato, si riprova
      } catch {
        // Errore temporaneo di rete: si riprova
      }

      if (attempts >= MAX_ATTEMPTS) {
        setPhase("slow");
        return;
      }

      timer = setTimeout(check, POLL_INTERVAL_MS);
    }

    check();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  return (
    <div className="container" style={{ paddingTop: 40, paddingBottom: 70 }}>
      <section className="card" style={{ padding: 24, maxWidth: 760, margin: "0 auto" }}>
        {phase === "checking" ? (
          <>
            <h1 style={{ marginTop: 0 }}>Confirming your payment…</h1>
            <p style={{ opacity: 0.8 }}>
              This usually takes a few seconds. Please don&apos;t close this page.
            </p>
          </>
        ) : null}

        {phase === "confirmed" && order ? (
          <>
            <h1 style={{ marginTop: 0 }}>Order confirmed!</h1>
            <p>
              Thank you for your purchase. Your order <strong>#{order.id}</strong> of{" "}
              <strong>{formatOrderPrice(order.total_amount)}</strong> has been paid.
            </p>

            {order.needs_attention ? (
              <p style={{ color: "#ffc400" }}>
                Part of your order needs a quick check by our team. Any missing digital key will
                be delivered shortly and you will find it in your order page.
              </p>
            ) : (
              <p style={{ opacity: 0.8 }}>
                Your digital keys are ready on your order page.
              </p>
            )}

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
              <Link href={`/account/orders/${order.id}`} className="btn btn-primary">
                View your order and keys
              </Link>
              <Link href="/shop" className="btn">
                Back to shop
              </Link>
            </div>
          </>
        ) : null}

        {phase === "not_completed" ? (
          <>
            <h1 style={{ marginTop: 0 }}>Payment not completed</h1>
            <p>
              We didn&apos;t receive this payment and nothing was charged. Your cart is still
              available.
            </p>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
              <Link href="/cart" className="btn btn-primary">
                Back to cart
              </Link>
              <Link href="/shop" className="btn">
                Back to shop
              </Link>
            </div>
          </>
        ) : null}

        {phase === "slow" || phase === "unknown" ? (
          <>
            <h1 style={{ marginTop: 0 }}>Thank you for your purchase!</h1>
            <p>
              Your payment is being processed. Your order will appear in{" "}
              <strong>My orders</strong> in a few minutes, together with your digital keys.
            </p>

            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
              <Link href="/account/orders" className="btn btn-primary">
                Go to my orders
              </Link>
              <Link href="/shop" className="btn">
                Back to shop
              </Link>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}