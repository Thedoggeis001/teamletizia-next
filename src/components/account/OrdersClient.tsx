"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  UserOrder,
  formatOrderDate,
  formatOrderPrice,
  getOrderPaidDate,
  getOrderStatusLabel,
  getOrders,
  getPaymentLabel,
  isStripePayment,
} from "@/lib/orders";
import { isStoreLoggedIn } from "@/lib/storeAuth";

export default function OrdersClient() {
  const [orders, setOrders] = useState<UserOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggedIn, setLoggedIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function load() {
      const isLogged = isStoreLoggedIn();

      if (!isLogged) {
        if (mounted) {
          setLoggedIn(false);
          setOrders([]);
          setLoading(false);
        }
        return;
      }

      try {
        const data = await getOrders();
        if (mounted) {
          setLoggedIn(true);
          setOrders(data);
        }
      } catch (err) {
        if (mounted) {
          setLoggedIn(true);
          setOrders([]);
          setError(err instanceof Error ? err.message : "Could not load your orders.");
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();

    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6">
        <p className="text-white/70">Loading your orders...</p>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="rounded-[28px] border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.03] p-6">
        <h2 className="text-2xl font-bold text-white">Login required</h2>
        <p className="mt-3 max-w-2xl text-white/70">
          Log in to the shop to see your orders, the products you bought and your digital keys.
        </p>

        <Link
          href="/shop"
          className="mt-5 inline-flex rounded-xl border border-pink-500/40 bg-pink-500/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pink-500/20"
        >
          Go to the shop
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-[28px] border border-red-500/20 bg-red-500/5 p-6">
        <h2 className="text-2xl font-bold text-white">Orders not available</h2>
        <p className="mt-3 text-red-300">{error}</p>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-[28px] border border-white/10 bg-gradient-to-b from-white/[0.05] to-white/[0.03] p-6">
        <h2 className="text-3xl font-bold text-white">No orders yet</h2>
        <p className="mt-3 text-white/70">You haven&apos;t completed any purchase yet.</p>

        <Link
          href="/shop"
          className="mt-5 inline-flex rounded-xl border border-pink-500/40 bg-pink-500/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-pink-500/20"
        >
          Go to the shop
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      {orders.map((order) => {
        const paidDate = getOrderPaidDate(order);
        const realPayment = isStripePayment(order);

        return (
          <article
            key={order.id}
            className="group relative overflow-hidden rounded-[28px] border border-pink-500/18 bg-[#0f0f12] p-6"
          >
            <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 className="text-2xl font-bold text-white">Order #{order.id}</h3>

                  <span className="rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.16em]">
                    {getOrderStatusLabel(order.status)}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <div className="rounded-[20px] border border-white/8 bg-black/20 px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-white/38">Total</p>
                    <p className="mt-1 text-lg font-semibold text-pink-200">
                      {formatOrderPrice(order.total_amount)}
                    </p>
                  </div>

                  <div className="rounded-[20px] border border-white/8 bg-black/20 px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-white/38">Paid on</p>
                    <p className="mt-1 text-sm font-medium text-white/72">
                      {formatOrderDate(paidDate)}
                    </p>
                  </div>

                  <div className="rounded-[20px] border border-white/8 bg-black/20 px-4 py-3">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-white/38">Payment</p>
                    <p
                      className="mt-1 text-sm font-medium"
                      style={{ color: realPayment ? "#7dff9b" : "rgba(255,255,255,0.55)" }}
                    >
                      {getPaymentLabel(order)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center">
                <Link
                  href={`/account/orders/${order.id}`}
                  className="inline-flex rounded-2xl border border-pink-500/35 bg-pink-500/10 px-5 py-3 text-sm font-semibold text-white"
                >
                  View details
                </Link>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}