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
  const [qty, setQty] = useState(2);
  const [picks, setPicks] = useState<string[]>(() => Array(3).fill(current));
  const [subscribe, setSubscribe] = useState(plans.length > 0);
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
  const perBag = (t: number) => `${fmt(t / (qty * BAGS_PER_CASE))} a bag`;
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

  return (
    <div className="flex flex-col gap-8">
      <fieldset>
        <legend className="type-label mb-3 text-ink">How many cases?</legend>
        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <label
              key={n}
              className={`flex cursor-pointer flex-col border px-3 py-3 transition-colors ${
                qty === n ? "border-ink bg-[#CECAC6]" : "border-ink-10 bg-white hover:border-ink-50"
              }`}
            >
              <input type="radio" name="qty" checked={qty === n} onChange={() => setQty(n)} className="sr-only" />
              <span className="type-body text-ink">
                {n} {n === 1 ? "case" : "cases"}
              </span>
              <span className="type-small text-ink-50">{n * BAGS_PER_CASE} bags</span>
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
          <legend className="type-label mb-3 text-ink">How often?</legend>
          <div className={`border transition-colors ${subscribe ? "border-ink bg-[#CECAC6]" : "border-ink-10 bg-white"}`}>
            <label className="flex cursor-pointer items-start justify-between gap-3 p-4">
              <span className="flex items-start gap-3">
                <input type="radio" name="often" checked={subscribe} onChange={() => setSubscribe(true)} className="sr-only" />
                <Radio checked={subscribe} />
                <span className="flex flex-col">
                  <span className="type-body text-ink">Subscribe and save {plans[0].percentOff ?? SHOP_OFFER.subscribePercentOff}%</span>
                  <span className="type-small text-ink-72">Always free delivery</span>
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="type-price">{fmt(totals.sub)}</span>
                <span className="type-price text-[13px] text-ink-50">{perBag(totals.sub)}</span>
              </span>
            </label>
            {subscribe && plans.length > 1 && (
              <div className="mx-4 flex items-center justify-between gap-3 border-t border-ink-10 py-4">
                <label htmlFor="deliver-every" className="type-body whitespace-nowrap text-ink">
                  Deliver every
                </label>
                <select id="deliver-every" value={planId ?? ""} onChange={(e) => setPlanId(e.target.value)} style={{ backgroundImage: CHEVRON }} className={`${selectClass} shrink-0`}>
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {interval(p)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          <label
            className={`flex cursor-pointer items-start justify-between gap-3 border p-4 transition-colors ${
              !subscribe ? "border-ink bg-[#CECAC6]" : "border-ink-10 bg-white"
            }`}
          >
            <span className="flex items-start gap-3">
              <input type="radio" name="often" checked={!subscribe} onChange={() => setSubscribe(false)} className="sr-only" />
              <Radio checked={!subscribe} />
              <span className="flex flex-col">
                <span className="type-body text-ink">Buy once</span>
                <span className="type-small text-ink-72">{freeOnce ? "Free delivery" : `UK delivery ${fmt(deliveryFee)}`}</span>
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end">
              <span className="type-price">{fmt(totals.once)}</span>
              <span className="type-price text-[13px] text-ink-50">{perBag(totals.once)}</span>
            </span>
          </label>
        </fieldset>
      )}

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={add}
          disabled={busy}
          className="type-mono flex h-[52px] w-full cursor-pointer items-center justify-center rounded-button bg-brown px-6 text-white transition-colors hover:bg-brown-88 disabled:cursor-default disabled:opacity-50"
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
