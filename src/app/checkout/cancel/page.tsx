"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cancelCheckout, getStoredCartOrderId } from "@/lib/cart";

type State = "working" | "done" | "error";

export default function CheckoutCancelPage() {
  const [state, setState] = useState<State>("working");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function run() {
      const orderId = getStoredCartOrderId();

      if (!orderId) {
        if (active) setState("done");
        return;
      }

      try {
        await cancelCheckout(orderId);
        if (active) setState("done");
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not cancel the payment.");
        setState("error");
      }
    }

    run();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="container" style={{ paddingTop: 40, paddingBottom: 70 }}>
      <section className="card" style={{ padding: 24, maxWidth: 760, margin: "0 auto" }}>
        <h1 style={{ marginTop: 0 }}>Payment cancelled</h1>

        {state === "working" ? (
          <p>Restoring your cart...</p>
        ) : state === "error" ? (
          <p style={{ color: "#ff6b81" }}>{error}</p>
        ) : (
          <p>No payment was taken. Your cart is still available and you can change it or try again.</p>
        )}

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
          <Link href="/cart" className="btn btn-primary">
            Back to cart
          </Link>

          <Link href="/checkout" className="btn">
            Try again
          </Link>
        </div>
      </section>
    </div>
  );
}