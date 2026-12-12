"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CartItem,
  CartOrder,
  CartShipping,
  ShippingAddress,
  applyCartCoupon,
  cancelCheckout,
  cartHasPhysicalItems,
  clearStoredCartOrderId,
  getCart,
  getCartItemSubtotal,
  getCartItemUnitPrice,
  getCartShipping,
  getCartTotals,
  getShippingZoneLabel,
  getStoredCartOrderId,
  isOrderStillCart,
  removeCartCoupon,
  removeCartItem,
  saveCartShippingAddress,
  toCartAmount,
} from "@/lib/cart";
import { getCountryName, getShippingCountries } from "@/lib/countries";
import { isStoreLoggedIn } from "@/lib/storeAuth";

const EMPTY_ADDRESS: ShippingAddress = {
  name: "",
  line1: "",
  line2: "",
  postal_code: "",
  city: "",
  country: "IT",
  phone: "",
};

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function formatWeight(grams: number | null | undefined) {
  if (!grams) return null;
  if (grams < 1000) return `${grams} g`;
  return `${(grams / 1000).toLocaleString("en-IE", { maximumFractionDigits: 2 })} kg`;
}

/** Indirizzo pronto per il modulo (campi vuoti al posto di null) */
function toForm(address?: ShippingAddress | null): ShippingAddress {
  if (!address) return { ...EMPTY_ADDRESS };

  return {
    name: address.name ?? "",
    line1: address.line1 ?? "",
    line2: address.line2 ?? "",
    postal_code: address.postal_code ?? "",
    city: address.city ?? "",
    country: address.country || "IT",
    phone: address.phone ?? "",
  };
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

  const [shipping, setShipping] = useState<CartShipping | null>(null);
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [editingAddress, setEditingAddress] = useState(false);
  const [addressForm, setAddressForm] = useState<ShippingAddress>({ ...EMPTY_ADDRESS });
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  const countries = useMemo(() => getShippingCountries(), []);

  /**
   * Ricarica indirizzo e costo di spedizione.
   * setupForm = true: prepara anche il modulo (indirizzo salvato o suggerito).
   */
  const refreshShipping = useCallback(async (orderId: number, setupForm: boolean) => {
    setShippingLoading(true);
    setShippingError(null);

    try {
      const data = await getCartShipping(orderId);
      setShipping(data);

      if (setupForm) {
        if (data.address) {
          setAddressForm(toForm(data.address));
          setEditingAddress(false);
        } else {
          setAddressForm(toForm(data.suggested_address));
          setEditingAddress(true);
        }
      }
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : "Could not load the shipping details.");
    } finally {
      setShippingLoading(false);
    }
  }, []);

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

        if (cartHasPhysicalItems(order.items)) {
          void refreshShipping(order.id, true);
        }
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
  }, [refreshShipping]);

  const items = cart?.items ?? [];
  const paymentInProgress = cart?.status === "awaiting_payment";
  const couponCode = cart?.coupon_code ?? null;

  const quote = shipping?.quote ?? null;
  const savedAddress = shipping?.address ?? null;
  const needsShipping = quote ? quote.requires_shipping : cartHasPhysicalItems(items);

  // 0 = niente spedizione o gratis; null = non ancora calcolabile
  const shippingAmount: number | null = !needsShipping
    ? 0
    : savedAddress && quote && quote.amount !== null && quote.amount !== undefined
      ? toCartAmount(quote.amount)
      : null;

  const totals = useMemo(() => getCartTotals(cart, shippingAmount), [cart, shippingAmount]);

  const shippingUnavailable =
    needsShipping && !!savedAddress && !!quote && !shippingLoading && (quote.amount === null || quote.amount === undefined);

  const amountToFree = toCartAmount(quote?.amount_to_free_shipping);
  const showFreeShippingHint =
    needsShipping &&
    !!savedAddress &&
    !!quote &&
    !quote.is_free &&
    quote.free_shipping_threshold !== null &&
    quote.free_shipping_threshold !== undefined &&
    amountToFree > 0;

  const zoneLabel = getShippingZoneLabel(quote?.zone);

  // Motivo per cui non si può ancora pagare (null = si può)
  let checkoutBlockedReason: string | null = null;

  if (needsShipping && !paymentInProgress) {
    if (shippingLoading) checkoutBlockedReason = "Calculating shipping...";
    else if (shippingError) checkoutBlockedReason = shippingError;
    else if (!savedAddress || editingAddress) checkoutBlockedReason = "Add your shipping address to continue.";
    else if (shippingAmount === null) checkoutBlockedReason = "Shipping is not available for this order.";
  }

  /** Dopo una modifica al carrello: ricalcola la spedizione se serve */
  function afterCartChange(updated: CartOrder) {
    if (cartHasPhysicalItems(updated.items)) {
      void refreshShipping(updated.id, shipping === null);
    } else {
      setShipping(null);
      setEditingAddress(false);
    }
  }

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
      } else {
        afterCartChange(updated);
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
      // Lo sconto può cambiare la spedizione gratuita
      afterCartChange(updated);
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
      afterCartChange(updated);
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
      afterCartChange(updated);
      setNotice("Payment cancelled. You can now change your cart.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel the payment.");
    } finally {
      setCancelling(false);
    }
  }

  function updateAddressField(field: keyof ShippingAddress, value: string) {
    setAddressForm((previous) => ({ ...previous, [field]: value }));
  }

  function onEditAddress() {
    if (paymentInProgress) return;
    setAddressForm(toForm(savedAddress));
    setAddressError(null);
    setEditingAddress(true);
  }

  function onCancelEditAddress() {
    setAddressForm(toForm(savedAddress));
    setAddressError(null);
    setEditingAddress(false);
  }

  async function onSaveAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!cart?.id || paymentInProgress) return;

    const clean: ShippingAddress = {
      name: addressForm.name.trim(),
      line1: addressForm.line1.trim(),
      line2: (addressForm.line2 ?? "").trim(),
      postal_code: addressForm.postal_code.trim(),
      city: addressForm.city.trim(),
      country: addressForm.country,
      phone: (addressForm.phone ?? "").trim(),
    };

    if (!clean.name || !clean.line1 || !clean.postal_code || !clean.city || !clean.country) {
      setAddressError("Please fill in name, address, postal code, city and country.");
      return;
    }

    setSavingAddress(true);
    setAddressError(null);

    try {
      const result = await saveCartShippingAddress(cart.id, clean);

      setShipping((previous) => ({
        address: result.address,
        quote: result.quote,
        suggested_address: previous?.suggested_address ?? null,
      }));
      setAddressForm(toForm(result.address));
      setEditingAddress(false);
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : "Could not save the address.");
    } finally {
      setSavingAddress(false);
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

  /** Testo della riga "Shipping" nel riepilogo */
  function shippingSummaryValue(): string {
    if (shippingLoading && !quote) return "Calculating...";
    if (!savedAddress) return "Add address";
    if (shippingAmount === null) return "Not available";
    if (quote?.is_free || shippingAmount === 0) return "Free";
    return formatPrice(shippingAmount);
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
        <div style={{ display: "grid", gap: 24 }}>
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

          {needsShipping ? (
            <section className="card" style={{ padding: 20 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 14,
                  flexWrap: "wrap",
                }}
              >
                <h2 style={{ margin: 0 }}>Shipping address</h2>

                {savedAddress && !editingAddress ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={onEditAddress}
                    disabled={paymentInProgress}
                    title={paymentInProgress ? "Cancel the payment to change your address" : undefined}
                    style={{ opacity: paymentInProgress ? 0.45 : 1 }}
                  >
                    Change
                  </button>
                ) : null}
              </div>

              {shippingLoading && !shipping ? (
                <p style={{ margin: 0, opacity: 0.75 }}>Loading shipping details...</p>
              ) : editingAddress ? (
                <form onSubmit={onSaveAddress} style={{ display: "grid", gap: 12 }}>
                  {!savedAddress && shipping?.suggested_address ? (
                    <p style={{ margin: 0, fontSize: 14, opacity: 0.75 }}>
                      We filled in the address of your last order. Check it before saving.
                    </p>
                  ) : null}

                  <div style={fieldStyle}>
                    <label htmlFor="ship-name">Full name *</label>
                    <input
                      id="ship-name"
                      className="input"
                      value={addressForm.name}
                      onChange={(e) => updateAddressField("name", e.target.value)}
                      autoComplete="name"
                      maxLength={120}
                      required
                    />
                  </div>

                  <div style={fieldStyle}>
                    <label htmlFor="ship-line1">Address *</label>
                    <input
                      id="ship-line1"
                      className="input"
                      value={addressForm.line1}
                      onChange={(e) => updateAddressField("line1", e.target.value)}
                      autoComplete="address-line1"
                      placeholder="Street and number"
                      maxLength={200}
                      required
                    />
                  </div>

                  <div style={fieldStyle}>
                    <label htmlFor="ship-line2">Apartment, floor, etc. (optional)</label>
                    <input
                      id="ship-line2"
                      className="input"
                      value={addressForm.line2 ?? ""}
                      onChange={(e) => updateAddressField("line2", e.target.value)}
                      autoComplete="address-line2"
                      maxLength={200}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 12 }}>
                    <div style={fieldStyle}>
                      <label htmlFor="ship-postal">Postal code *</label>
                      <input
                        id="ship-postal"
                        className="input"
                        value={addressForm.postal_code}
                        onChange={(e) => updateAddressField("postal_code", e.target.value)}
                        autoComplete="postal-code"
                        maxLength={20}
                        required
                      />
                    </div>

                    <div style={fieldStyle}>
                      <label htmlFor="ship-city">City *</label>
                      <input
                        id="ship-city"
                        className="input"
                        value={addressForm.city}
                        onChange={(e) => updateAddressField("city", e.target.value)}
                        autoComplete="address-level2"
                        maxLength={120}
                        required
                      />
                    </div>
                  </div>

                  <div style={fieldStyle}>
                    <label htmlFor="ship-country">Country *</label>
                    <select
                      id="ship-country"
                      className="input"
                      value={addressForm.country}
                      onChange={(e) => updateAddressField("country", e.target.value)}
                      autoComplete="country"
                      required
                    >
                      {countries.map((country) => (
                        <option key={country.code} value={country.code}>
                          {country.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div style={fieldStyle}>
                    <label htmlFor="ship-phone">Phone (optional, for the courier)</label>
                    <input
                      id="ship-phone"
                      className="input"
                      type="tel"
                      value={addressForm.phone ?? ""}
                      onChange={(e) => updateAddressField("phone", e.target.value)}
                      autoComplete="tel"
                      maxLength={30}
                    />
                  </div>

                  {addressError ? (
                    <p style={{ margin: 0, color: "#ff6b81", fontSize: 14 }}>{addressError}</p>
                  ) : null}

                  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                    <button
                      type="submit"
                      className="btn btn-primary"
                      disabled={savingAddress || paymentInProgress}
                      style={{ opacity: savingAddress || paymentInProgress ? 0.5 : 1 }}
                    >
                      {savingAddress ? "Saving..." : "Save address"}
                    </button>

                    {savedAddress ? (
                      <button type="button" className="btn" onClick={onCancelEditAddress} disabled={savingAddress}>
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </form>
              ) : savedAddress ? (
                <div style={{ display: "grid", gap: 10 }}>
                  <address style={{ fontStyle: "normal", lineHeight: 1.6 }}>
                    <strong>{savedAddress.name}</strong>
                    <br />
                    {savedAddress.line1}
                    {savedAddress.line2 ? (
                      <>
                        <br />
                        {savedAddress.line2}
                      </>
                    ) : null}
                    <br />
                    {savedAddress.postal_code} {savedAddress.city}
                    <br />
                    {getCountryName(savedAddress.country)}
                    {savedAddress.phone ? (
                      <>
                        <br />
                        <span style={{ opacity: 0.75 }}>{savedAddress.phone}</span>
                      </>
                    ) : null}
                  </address>

                  {quote?.weight_grams ? (
                    <p style={{ margin: 0, fontSize: 14, opacity: 0.7 }}>
                      Parcel weight: {formatWeight(quote.weight_grams)}
                      {zoneLabel ? ` · Shipping zone: ${zoneLabel}` : ""}
                    </p>
                  ) : null}

                  {shippingUnavailable ? (
                    <p style={{ margin: 0, color: "#ff6b81", fontSize: 14 }}>
                      We can&apos;t ship this order to {getCountryName(savedAddress.country)} (the parcel may be too
                      heavy). Please remove some items or contact us.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {shippingError ? (
                <p style={{ margin: "12px 0 0", color: "#ff6b81", fontSize: 14 }}>{shippingError}</p>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside className="card" style={{ padding: 20 }}>
          <h2 style={{ marginTop: 0, marginBottom: 18 }}>Summary</h2>

          <div style={{ display: "grid", gap: 12 }}>
            <div style={rowStyle}>
              <span>Items</span>
              <strong>{totals.quantity}</strong>
            </div>

            <div style={rowStyle}>
              <span>Subtotal</span>
              <span>{formatPrice(totals.subtotal)}</span>
            </div>

            {couponCode ? (
              <div style={{ ...rowStyle, alignItems: "center", color: "#7dff9b" }}>
                <span>
                  Discount <strong>({couponCode})</strong>
                </span>
                <span>-{formatPrice(totals.discount)}</span>
              </div>
            ) : null}

            {needsShipping ? (
              <div style={rowStyle}>
                <span>Shipping{zoneLabel && savedAddress ? ` (${zoneLabel})` : ""}</span>
                <span style={{ color: shippingAmount === 0 && savedAddress ? "#7dff9b" : undefined }}>
                  {shippingSummaryValue()}
                </span>
              </div>
            ) : null}

            {showFreeShippingHint ? (
              <p style={{ margin: 0, fontSize: 14, color: "#7dff9b" }}>
                Add {formatPrice(amountToFree)} more for free shipping.
              </p>
            ) : null}

            <div
              style={{
                ...rowStyle,
                paddingTop: 12,
                borderTop: "1px solid rgba(255,255,255,0.1)",
                fontSize: 18,
              }}
            >
              <span>Total</span>
              <strong>
                {formatPrice(totals.total)}
                {needsShipping && !totals.shippingKnown ? (
                  <span style={{ fontSize: 13, fontWeight: 400, opacity: 0.7 }}> + shipping</span>
                ) : null}
              </strong>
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
            {checkoutBlockedReason ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled
                style={{ opacity: 0.45, cursor: "not-allowed" }}
              >
                Checkout
              </button>
            ) : (
              <Link href="/checkout" className="btn btn-primary">
                {paymentInProgress ? "Continue payment" : "Checkout"}
              </Link>
            )}

            <Link href="/shop" className="btn">
              Continue shopping
            </Link>
          </div>

          {checkoutBlockedReason ? (
            <p style={{ margin: "10px 0 0", fontSize: 14, opacity: 0.75 }}>{checkoutBlockedReason}</p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

const fieldStyle: React.CSSProperties = { display: "grid", gap: 6 };

const rowStyle: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12 };