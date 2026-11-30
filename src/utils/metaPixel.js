/**
 * Meta Pixel events for subscriptions (the pixel itself is loaded in index.html).
 *
 * Meta must count real paying subscribers, not people who look at plans or subscription
 * details, so:
 * - automatic events are off (index.html), so button clicks are never guessed as "Subscribe";
 * - InitiateCheckout = the user opened the Flutterwave / Paystack checkout;
 * - Purchase + Subscribe = only after the backend confirmed the payment, once per payment.
 *
 * None of these may ever break a payment: every call is wrapped and silent on failure.
 */

const SENT_KEY = "meta_purchase_sent"; // payment ids already reported from this browser

// Same prices as the backend (Naira); used only if the account's amount can't be read
const PLAN_PRICES = {
  monthly: { STARTER: 5000, GROWTH: 10000, PROFESSIONAL: 15000 },
  yearly: { STARTER: 50000, GROWTH: 100000, PROFESSIONAL: 150000 },
};

const track = (event, data, options) => {
  try {
    if (typeof window.fbq !== "function") return;
    if (options) window.fbq("track", event, data, options);
    else window.fbq("track", event, data);
  } catch {
    // tracking must never affect the app
  }
};

const planKey = (plan) => String(plan || "").trim().toUpperCase();
const planLabel = (plan) => {
  const p = planKey(plan);
  return p ? p.charAt(0) + p.slice(1).toLowerCase() : "";
};
const cycleOf = (cycle) => (cycle === "yearly" ? "yearly" : "monthly");

/** The user opened the checkout for a plan. */
export function trackInitiateCheckout({ plan, amount, billingCycle }) {
  track("InitiateCheckout", {
    value: Number(amount) || 0,
    currency: "NGN",
    content_name: `${planLabel(plan)} (${cycleOf(billingCycle)})`,
    content_category: "subscription",
    num_items: 1,
  });
}

const alreadySent = (id) => {
  try {
    return JSON.parse(localStorage.getItem(SENT_KEY) || "[]").includes(id);
  } catch {
    return false;
  }
};
const markSent = (id) => {
  try {
    const list = JSON.parse(localStorage.getItem(SENT_KEY) || "[]");
    localStorage.setItem(SENT_KEY, JSON.stringify([...list.slice(-49), id]));
  } catch {
    // ignore
  }
};

/**
 * A payment was verified by the backend: send Purchase and Subscribe, once per payment.
 * `paymentId` is the Flutterwave transaction id / tx_ref or the Paystack reference; it is
 * also sent to Meta as the event id, so a repeat is ignored on Meta's side too.
 */
export function trackPaidSubscription({ paymentId, plan, amount, billingCycle }) {
  const id = String(paymentId || "").trim();
  if (!id || alreadySent(id)) return false;
  markSent(id);

  const cycle = cycleOf(billingCycle);
  const value = Number(amount) > 0 ? Number(amount) : PLAN_PRICES[cycle][planKey(plan)] || 0;
  const data = {
    value,
    currency: "NGN",
    content_name: `${planLabel(plan)} (${cycle})`,
    content_category: "subscription",
    content_ids: [planKey(plan) || "PLAN"],
    content_type: "product",
    num_items: 1,
  };
  track("Purchase", data, { eventID: `purchase-${id}` });
  track("Subscribe", { ...data, predicted_ltv: value }, { eventID: `subscribe-${id}` });
  return true;
}
