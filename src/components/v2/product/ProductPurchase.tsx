"use client";

import { useId, useState } from "react";
import { useSubscribe } from "@/hooks/useSubscribe";
import { useCart } from "../cart/CartProvider";
import type { SellingPlan } from "@/lib/shopify";
import { SHOP_OFFER } from "@/lib/v2-content";

// Joins the Klaviyo "Website Newsletter" list, same as the footer sign-up.
function Waitlist() {
  const id = useId();
  const [email, setEmail] = useState("");
  const { subscribe, isLoading, isSuccess, error } = useSubscribe();

  if (isSuccess) {
    return (
      <p role="status" className="type-body border border-ink-10 bg-paper p-5 text-ink">
        You’re on the list. We’ll let you know the moment Crosps launches.
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (email) void subscribe(email);
      }}
      className="flex flex-col gap-3"
    >
      <label htmlFor={id} className="type-body text-ink">
        Coming soon. Be the first to know when we launch.
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          id={id}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Your email"
          aria-invalid={!!error || undefined}
          className="type-body h-[52px] w-full min-w-0 border sm:flex-1 border-ink-10 bg-white px-4 text-ink outline-none placeholder:text-ink-50 focus:border-ink"
        />
        <button
          type="submit"
          disabled={isLoading}
          className="type-mono flex h-[52px] shrink-0 cursor-pointer items-center justify-center rounded-button bg-brown px-6 text-white transition-colors hover:bg-brown-88 disabled:cursor-default disabled:opacity-50"
        >
          {isLoading ? "Joining…" : "Join the waitlist"}
        </button>
      </div>
      {error && (
        <p role="alert" className="type-small text-tomato">
          {error}
        </p>
      )}
    </form>
  );
}
const { deliveryFee, freeDeliveryFromCases } = SHOP_OFFER;

// Quantity cards + offer + Add to cart (moremud.co layout). Subscribing is the first,
// pre-selected offer whenever Shopify returns selling plans for the product; without them
// only the one-off purchase shows.
export function ProductPurchase({
  variantId,
  price,
  available,
  sellingPlans,
}: {
  variantId: string | null;
  price: { amount: number; currencyCode: string };
  available: boolean;
  sellingPlans: SellingPlan[];
}) {
  const cart = useCart();
  const [qty, setQty] = useState(1);
  const [planId, setPlanId] = useState<string | null>(sellingPlans[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const fmt = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: price.currencyCode }).format(n);
  const priceFor = (p?: { percentOff: number | null }) => (p?.percentOff ? price.amount * (1 - p.percentOff / 100) : price.amount);
  const plan = sellingPlans.find((p) => p.id === planId);
  const unit = priceFor(plan);

  async function add() {
    if (!variantId || !cart) {
      setMessage("Checkout isn’t connected yet. It will be once the Shopify store is linked.");
      return;
    }
    setBusy(true);
    setMessage(null);
    setMessage(await cart.add(variantId, qty, planId ?? undefined));
    setBusy(false);
  }

  // Shop closed: no quantities or prices, a waitlist sign-up instead.
  if (!available) return <Waitlist />;

  const offers = [...sellingPlans, { id: null, name: "One-time purchase", percentOff: null } as const];

  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="type-label mb-3 text-ink">Select quantity</legend>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => {
            const freeDelivery = !!plan || n >= freeDeliveryFromCases;
            return (
              <label
                key={n}
                className={`relative flex cursor-pointer flex-col items-center gap-1 border bg-white px-2 pb-3 pt-5 text-center transition-colors ${
                  qty === n ? "border-ink" : "border-ink-10 hover:border-ink-50"
                }`}
              >
                <input type="radio" name="qty" checked={qty === n} onChange={() => setQty(n)} className="sr-only" />
                {freeDelivery && (
                  <span className="type-label absolute -top-2.5 bg-brown px-2 py-0.5 text-[10px] text-white">Free delivery</span>
                )}
                <span className="type-body text-ink">
                  {n} {n === 1 ? "case" : "cases"}
                </span>
                <span className="type-small text-ink-50">{n * 8} bags</span>
                <span className="type-price text-[14px]">{fmt(unit * n)}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {sellingPlans.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="type-label mb-3 text-ink">Select offer</legend>
          {offers.map((p) => (
            <label
              key={p.id ?? "once"}
              className={`flex cursor-pointer items-center justify-between gap-3 border bg-white px-4 py-4 ${planId === p.id ? "border-ink" : "border-ink-10"}`}
            >
              <span className="flex items-center gap-2">
                <input type="radio" name="plan" checked={planId === p.id} onChange={() => setPlanId(p.id)} className="sr-only" />
                <span aria-hidden className={`size-2 shrink-0 rounded-full border border-ink ${planId === p.id ? "bg-ink" : ""}`} />
                <span className="type-body">{p.name}</span>
                {p.percentOff ? <span className="type-label shrink-0 bg-onion/40 px-1.5 py-0.5">{p.percentOff}% off</span> : null}
              </span>
              <span className="flex shrink-0 items-baseline gap-2">
                {p.percentOff ? <span className="type-small text-ink-50 line-through">{fmt(price.amount)}</span> : null}
                <span className="type-price">{fmt(priceFor(p))}</span>
              </span>
            </label>
          ))}
          {plan && (
            // What a subscriber signs up to, shown before they add it to the cart.
            <p className="type-small text-ink-72">
              {plan.name}. {plan.percentOff ? `${plan.percentOff}% off and free UK delivery` : "Free UK delivery"} on every box,
              charged when each box is sent. Cancel any time from your account.
            </p>
          )}
        </fieldset>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={add}
          disabled={busy}
          className="type-mono flex h-[52px] w-full cursor-pointer items-center justify-center rounded-button bg-brown px-6 text-white transition-colors hover:bg-brown-88 disabled:cursor-default disabled:opacity-50"
        >
          {busy ? "Adding…" : `${plan ? "Subscribe" : "Add to cart"} · ${fmt(unit * qty)}`}
        </button>
        <p className="type-small text-center text-ink-72">
          {plan
            ? "Free UK delivery on every box"
            : `UK delivery ${fmt(deliveryFee)} · Free on ${freeDeliveryFromCases} or more cases`}
        </p>
        {message && (
          <p role="status" className="type-small text-center text-ink-72">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
