"use client";

import { useId, useState } from "react";
import Image from "next/image";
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
const BAGS_PER_CASE = 8;

export type Flavour = { slug: string; name: string; variantId: string | null; sellingPlans: SellingPlan[] };

// "Deliver every 4 weeks, 15% off" → "4 weeks", for the "Deliver every" menu and the terms line.
function interval(plan: SellingPlan) {
  return plan.name.match(/every\s+([^,]+)/i)?.[1].trim() ?? plan.name;
}

function Radio({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-ink bg-white">
      {checked && <span className="size-2.5 rounded-full bg-ink" />}
    </span>
  );
}

// Own chevron, set 16px in from the right edge (the browser's sits tight against it).
const CHEVRON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8' fill='none'%3E%3Cpath d='M1 1.5l5 5 5-5' stroke='%23020202' stroke-width='1.4'/%3E%3C/svg%3E")`;
const selectClass =
  "type-body h-[48px] min-w-0 cursor-pointer appearance-none border border-ink-10 bg-white bg-[length:12px_8px] bg-[position:right_16px_center] bg-no-repeat pl-4 pr-11 text-ink outline-none focus:border-ink";

// How many cases → a flavour for each case → subscribe (with an interval) or buy once.
// Subscribing shows first and is pre-selected whenever Shopify returns selling plans;
// without them only the one-off purchase is offered and "How often?" is hidden.
export function ProductPurchase({
  current,
  flavours,
  price,
  available,
}: {
  current: string;
  flavours: Flavour[];
  price: { amount: number; currencyCode: string };
  available: boolean;
}) {
  const cart = useCart();
  const plans = flavours.find((f) => f.slug === current)?.sellingPlans ?? [];
  const [qty, setQty] = useState(1);
  const [picks, setPicks] = useState<string[]>(() => Array(3).fill(current));
  const [subscribe, setSubscribe] = useState(false);
  const [planId, setPlanId] = useState<string | null>(plans.find((p) => /\b4 weeks?\b/i.test(p.name))?.id ?? plans[0]?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const fmt = (n: number) => new Intl.NumberFormat("en-GB", { style: "currency", currency: price.currencyCode }).format(n);
  const plan = subscribe ? plans.find((p) => p.id === planId) : undefined;
  const subPrice = (p?: SellingPlan) => (p?.percentOff ? price.amount * (1 - p.percentOff / 100) : price.amount);
  const totals = {
    sub: subPrice(plans.find((p) => p.id === planId)) * qty,
    once: price.amount * qty,
  };
  const total = plan ? totals.sub : totals.once;
  const freeOnce = qty >= freeDeliveryFromCases;
  const chosen = picks.slice(0, qty);

  async function add() {
    if (!cart) return setMessage("Checkout isn’t connected yet. It will be once the Shopify store is linked.");
    // One cart line per flavour, with its case count.
    const counts = new Map<string, number>();
    chosen.forEach((slug) => counts.set(slug, (counts.get(slug) ?? 0) + 1));
    const lines = [];
    for (const [slug, quantity] of counts) {
      const f = flavours.find((x) => x.slug === slug);
      if (!f?.variantId) return setMessage("Checkout isn’t connected yet. It will be once the Shopify store is linked.");
      // Same plan by name on each flavour (they share one selling plan group in Shopify).
      const sellingPlanId = plan ? (f.sellingPlans.find((p) => p.name === plan.name) ?? plan).id : undefined;
      lines.push({ variantId: f.variantId, quantity, sellingPlanId });
    }
    setBusy(true);
    setMessage(null);
    setMessage(await cart.add(lines));
    setBusy(false);
  }

  // Shop closed: no quantities or prices, a waitlist sign-up instead.
  if (!available) return <Waitlist />;

  const percent = plans[0]?.percentOff ?? SHOP_OFFER.subscribePercentOff;

  return (
    <div className="flex flex-col gap-8">
      <fieldset>
        <legend className="type-label mb-3 text-ink">Select quantity</legend>
        <div className="grid grid-cols-3 gap-2 pt-3">
          {[1, 2, 3].map((n) => (
            <label
              key={n}
              className={`relative flex cursor-pointer flex-col border transition-colors ${
                qty === n ? "border-ink" : "border-ink-10 hover:border-ink-50"
              }`}
            >
              <input type="radio" name="qty" checked={qty === n} onChange={() => setQty(n)} className="sr-only" />
              {n >= freeDeliveryFromCases && (
                <span className="type-label absolute -top-3 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-3 py-1 text-[10px] text-white">
                  Free delivery
                </span>
              )}
              {/* The packs in the box: the flavours picked for the first n cases. */}
              <span className="relative flex aspect-square items-center justify-center overflow-hidden bg-paper">
                {picks.slice(0, n).map((slug, i) => (
                  <span
                    key={i}
                    className="relative -mx-[16%] aspect-square shrink-0"
                    style={{ width: n === 1 ? "120%" : n === 2 ? "82%" : "64%", zIndex: i }}
                  >
                    <Image src={`/v2/pack-${slug}.png`} alt="" fill sizes="200px" className="object-contain" />
                  </span>
                ))}
              </span>
              <span className={`type-body px-2 py-2.5 text-center text-ink ${qty === n ? "bg-paper" : "bg-white"}`}>
                {n} {n === 1 ? "case" : "cases"}
                <span className="type-small block text-ink-50">{n * BAGS_PER_CASE} bags</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="type-label mb-3 text-ink">{qty === 1 ? "Pick your flavour" : "Pick your flavours"}</legend>
        <div className={`grid gap-2 ${qty === 1 ? "grid-cols-1" : qty === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
          {chosen.map((slug, i) => (
            <select
              key={i}
              aria-label={`Case ${i + 1} flavour`}
              value={slug}
              onChange={(e) => setPicks((p) => p.map((v, j) => (j === i ? e.target.value : v)))}
              style={{ backgroundImage: CHEVRON }}
              className={`${selectClass} w-full`}
            >
              {flavours.map((f) => (
                <option key={f.slug} value={f.slug}>
                  {f.name.replace(/ Chips$/, "")}
                </option>
              ))}
            </select>
          ))}
        </div>
      </fieldset>

      {plans.length > 0 && (
        <fieldset className="flex flex-col gap-2">
          <legend className="type-label mb-3 text-ink">Select offer</legend>
          <label
            className={`flex cursor-pointer items-center justify-between gap-3 border px-4 py-5 transition-colors ${
              !subscribe ? "border-ink bg-paper" : "border-ink-10 bg-white hover:border-ink-50"
            }`}
          >
            <span className="flex items-center gap-3">
              <input type="radio" name="often" checked={!subscribe} onChange={() => setSubscribe(false)} className="sr-only" />
              <Radio checked={!subscribe} />
              <span className="type-body text-ink">One-time purchase</span>
            </span>
            <span className="type-price shrink-0">{fmt(totals.once)}</span>
          </label>

          <div className={`border px-4 transition-colors ${subscribe ? "border-ink bg-paper" : "border-ink-10 bg-white hover:border-ink-50"}`}>
            <label className="flex cursor-pointer items-center justify-between gap-3 py-5">
              <span className="flex items-center gap-3">
                <input type="radio" name="often" checked={subscribe} onChange={() => setSubscribe(true)} className="sr-only" />
                <Radio checked={subscribe} />
                <span className="type-body text-ink">{percent}% off with subscription</span>
              </span>
              <span className="flex shrink-0 items-baseline gap-2">
                <span className="type-price text-ink-50 line-through">{fmt(totals.once)}</span>
                <span className="type-price">{fmt(totals.sub)}</span>
              </span>
            </label>
            <ul className="flex flex-col gap-2 border-t border-ink-10 py-4">
              {[`${percent}% off every case`, "Free UK delivery, always", "Skip or cancel any time"].map((t) => (
                <li key={t} className="type-body flex items-center gap-3 text-ink">
                  <span aria-hidden className="text-[14px]">✓</span>
                  {t}
                </li>
              ))}
            </ul>
            {plans.length > 1 && (
              <div className="pb-4">
                <select
                  aria-label="Delivery frequency"
                  value={planId ?? ""}
                  onChange={(e) => {
                    setPlanId(e.target.value);
                    setSubscribe(true);
                  }}
                  style={{ backgroundImage: CHEVRON }}
                  className={`${selectClass} w-full`}
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      Delivery every {interval(p)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </fieldset>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={add}
          disabled={busy}
          className="type-mono flex h-[52px] w-full cursor-pointer items-center justify-center rounded-button bg-ink px-6 text-white transition-colors hover:bg-ink-88 disabled:cursor-default disabled:opacity-50"
        >
          {busy ? "Adding…" : `${plan ? "Subscribe" : "Add to cart"} · ${fmt(total)}`}
        </button>
        {/* What they're signing up to, shown before it goes in the cart. */}
        <p className="type-small text-ink-72">
          {plan
            ? `${fmt(total)} every ${interval(plan)}. Free delivery. Skip or cancel any time.`
            : freeOnce
              ? `${fmt(total)}. Free UK delivery.`
              : `${fmt(total)} plus ${fmt(deliveryFee)} UK delivery. Free delivery on ${freeDeliveryFromCases} or more cases.`}
        </p>
        {message && (
          <p role="status" className="type-small text-ink-72">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
