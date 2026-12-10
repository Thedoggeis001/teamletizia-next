"use client";

import Link from "next/link";
import { useEffect } from "react";
import { clearStoredCartOrderId } from "@/lib/cart";

export default function CheckoutSuccessPage() {
  useEffect(() => {
    // Il carrello è stato pagato: il prossimo acquisto userà un carrello nuovo
    clearStoredCartOrderId();
  }, []);

  return (
    <div className="container" style={{ paddingTop: 40, paddingBottom: 70 }}>
      <section className="card" style={{ padding: 24, maxWidth: 760, margin: "0 auto" }}>
        <h1 style={{ marginTop: 0 }}>Thank you for your purchase!</h1>
        <p>
          Your payment was received. We are confirming your order: within a few seconds
          you will find it in <strong>My orders</strong>, together with your digital keys.
        </p>

        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 20 }}>
          <Link href="/account/orders" className="btn btn-primary">
            Go to my orders
          </Link>

          <Link href="/shop" className="btn">
            Back to shop
          </Link>
        </div>
      </section>
    </div>
  );
}