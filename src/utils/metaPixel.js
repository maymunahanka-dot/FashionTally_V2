/**
 * Meta Pixel events for subscriptions (the pixel itself is loaded in index.html).
 *
 * Meta must count real paying subscribers, not people who look at plans or subscription
 * details, so:
 * - automatic events are off (index.html), so button clicks are never guessed as "Subscribe";
 * - InitiateCheckout = the user opened the Flutterwave / Paystack checkout;
 * - Subscribe = only after the backend confirmed the payment, once per payment (no Purchase).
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
 * A payment was verified by the backend → Subscribe (FashionTally's paid-conversion event;
 * no Purchase is sent), once per payment. The event id is the gateway reference (Flutterwave
 * tx_ref / Paystack reference) — the backend sends the same event with the same id through
 * the Conversions API, so Meta counts it once.
 */
export function trackPaidSubscription({ paymentId, plan, amount, billingCycle }) {
  const id = String(paymentId || "").trim();
  if (!id || alreadySent(id)) return false;
  markSent(id);

  const cycle = cycleOf(billingCycle);
  const value = Number(amount) > 0 ? Number(amount) : PLAN_PRICES[cycle][planKey(plan)] || 0;
  track(
    "Subscribe",
    {
      value,
      currency: "NGN",
      predicted_ltv: value,
      content_name: `${planLabel(plan)} (${cycle})`,
      content_category: "subscription",
      content_ids: [planKey(plan) || "PLAN"],
      content_type: "product",
    },
    { eventID: `subscribe-${id}` }
  );
  return true;
}

/** Plans / pricing page opened */
export function trackViewContent() {
  track("ViewContent", { content_name: "Subscription plans", content_category: "subscription" });
}

const readCookie = (name) => {
  try {
    const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
    // Keep the value exactly as Meta saved it (no decoding): Meta flags changed click ids
    return m ? m[1] : "";
  } catch {
    return "";
  }
};

// Same id as index.html's fbq('init', …)
const PIXEL_ID = "28665520126460459";

// Same country codes and phone format as the backend (services/metaCapi.js), so both match
const COUNTRY_CODES = { nigeria: "ng", ghana: "gh", kenya: "ke", "south africa": "za", "united kingdom": "gb", "united states": "us", cameroon: "cm", "côte d'ivoire": "ci", "cote d'ivoire": "ci", senegal: "sn", benin: "bj", togo: "tg", rwanda: "rw", uganda: "ug", tanzania: "tz" };
const clean = (v) => String(v ?? "").trim().toLowerCase();
const normPhone = (phone, country) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  const nigeria = !country || /nigeria/i.test(country);
  if (nigeria && d.startsWith("0") && d.length === 11) d = `234${d.slice(1)}`;
  return d;
};

let matchedKey = "";
/**
 * Manual advanced matching: tell the Pixel who the logged-in user is, so Meta can match
 * website events to the person who saw the ad. The Pixel hashes these itself before sending.
 * Called whenever the logged-in user changes.
 */
export function setMetaUser(user) {
  try {
    if (typeof window.fbq !== "function" || !user) return;
    const data = {};
    const em = clean(user.email);
    if (em) data.em = em;
    const ph = normPhone(user.phone || user.phoneNumber, user.country);
    if (ph) data.ph = ph;
    const [fn, ...rest] = clean(user.name).split(/\s+/).filter(Boolean);
    if (fn) data.fn = fn;
    if (rest.length) data.ln = rest[rest.length - 1];
    const st = clean(user.state).replace(/[^a-z]/g, "");
    if (st) data.st = st;
    const country = COUNTRY_CODES[clean(user.country)];
    if (country) data.country = country;
    const id = String(user._id || user.uid || user.id || "");
    if (id) data.external_id = id;
    if (!Object.keys(data).length) return;
    const key = JSON.stringify(data);
    if (key === matchedKey) return; // already told the Pixel
    matchedKey = key;
    window.fbq("init", PIXEL_ID, data);
  } catch {
    // tracking must never affect the app
  }
}

/** Meta's click ids (from the ad click) to send with sign-up, so server events can be matched */
export function metaClickIds() {
  let fbc = readCookie("_fbc");
  if (!/^fb\.\d\.\d+\.\S+$/.test(fbc)) fbc = ""; // ignore a broken cookie, fall back to the link
  if (!fbc) {
    try {
      const fbclid = new URLSearchParams(window.location.search).get("fbclid") || sessionStorage.getItem("ft_fbclid");
      if (fbclid) fbc = `fb.1.${Date.now()}.${fbclid}`;
    } catch {
      /* ignore */
    }
  }
  return { fbp: readCookie("_fbp"), fbc };
}

/** Remember an ad click id (?fbclid=) for this visit, so sign-up on another page still has it */
export function rememberFbclid() {
  try {
    const fbclid = new URLSearchParams(window.location.search).get("fbclid");
    if (fbclid) sessionStorage.setItem("ft_fbclid", fbclid);
  } catch {
    /* ignore */
  }
}

/** New account → CompleteRegistration + StartTrial, with the backend's event ids (counted once) */
export function trackSignup(meta) {
  if (!meta) return;
  if (meta.registrationEventId) track("CompleteRegistration", { content_name: "FashionTally account", status: "registered" }, { eventID: meta.registrationEventId });
  if (meta.trialEventId) track("StartTrial", { currency: "NGN", value: 500, predicted_ltv: 500 }, { eventID: meta.trialEventId });
}
