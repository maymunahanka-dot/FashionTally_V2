import { trackInitiateCheckout } from "../utils/metaPixel";

import { t as tx } from "../i18n";
/**
 * flutterwave.js
 *
 * Flutterwave payment integration using their inline JS SDK.
 * The public key is safe to use in the browser.
 * Redirects to the callback page on success.
 */

/**
 * Load the Flutterwave inline script dynamically (once)
 */
function loadFlutterwaveScript() {
  return new Promise((resolve, reject) => {
    if (window.FlutterwaveCheckout) { resolve(); return; }
    const script = document.createElement("script");
    script.src = "https://checkout.flutterwave.com/v3.js";
    script.onload  = resolve;
    script.onerror = () => reject(new Error("Failed to load Flutterwave SDK"));
    document.head.appendChild(script);
  });
}

/**
 * Initiate a Flutterwave payment popup.
 *
 * @param {Object} paymentData
 * @param {string} paymentData.email
 * @param {string} paymentData.name
 * @param {string} paymentData.phone
 * @param {string} paymentData.plantype
 * @param {number} paymentData.planPrice
 * @param {"monthly"|"yearly"} [paymentData.billingCycle="monthly"]
 * @param {string} paymentData.userId
 * @param {string} [paymentData.callbackPath="/subscription/callback"] page Flutterwave returns to
 *
 * @returns {Promise<{ success: boolean, message?: string }>}
 */
export async function initiateFlutterwavePayment(paymentData) {
  try {
    const { email, name, phone, plantype, planPrice, userId } = paymentData;
    const billingCycle = paymentData.billingCycle === "yearly" ? "yearly" : "monthly";

    const publicKey = import.meta.env.VITE_FLUTTERWAVE_PUBLIC_KEY;
    if (!publicKey) throw new Error("Flutterwave public key not configured");

    await loadFlutterwaveScript();

    const plan = String(plantype || "GROWTH").toUpperCase();
    const userKey = String(userId || email || "user").replace(/-/g, "_");
    // Format: subscription-{userKey}-{PLAN}-{timestamp} so webhook/verify can map the account + plan
    const txRef = `subscription-${userKey}-${plan}-${Date.now()}`;
    const callbackUrl = `${window.location.origin}${paymentData.callbackPath || "/subscription/callback"}`;

    // Meta Pixel: the checkout is opening (not a purchase; that is sent after the payment is verified)
    trackInitiateCheckout({ plan, amount: planPrice, billingCycle });

    return new Promise((resolve) => {
      window.FlutterwaveCheckout({
        public_key: publicKey,
        tx_ref:     txRef,
        amount:     planPrice,
        currency:   "NGN",
        payment_options: "card,ussd,bank_transfer",
        redirect_url: callbackUrl,
        customer: {
          email,
          phone_number: phone,
          name,
        },
        meta: {
          userId: userId || "",
          email: email || "",
          plantype: plan,
          billingCycle,
        },
        customizations: {
          title:       "FashionTally Subscription",
          description: tx("tpl.plan_4244", { v0: plan, v1: billingCycle === "yearly" ? "Yearly" : "Monthly" }),
          logo:        "https://www.fashiontally.com/favicon.ico",
        },
        callback: (response) => {
          console.log("Flutterwave callback:", response);
          const ok =
            response.status === "successful" ||
            response.status === "completed" ||
            response.status === "success";

          localStorage.setItem("pending_plan", plantype);
          localStorage.setItem("pending_cycle", billingCycle);
          localStorage.setItem("payment_gateway", "flutterwave");
          localStorage.setItem("pending_tx_ref", txRef);
          localStorage.setItem(
            "pending_payment_status",
            ok ? "completed" : String(response.status || "failed")
          );
          if (response.transaction_id) {
            localStorage.setItem("pending_transaction_id", String(response.transaction_id));
          }

          if (ok) {
            // Force web callback. Use status=completed — Flutterwave redirect often uses that.
            const params = new URLSearchParams({
              status: "completed",
              tx_ref: txRef,
              transaction_id: String(response.transaction_id || ""),
            });
            window.location.href = `${callbackUrl}${callbackUrl.includes("?") ? "&" : "?"}${params.toString()}`;
            resolve({ success: true });
          } else {
            resolve({ success: false, message: "Payment was not completed" });
          }
        },
        onclose: () => {
          // If they paid then closed, webhook still activates on the server.
          resolve({ success: false, message: "Payment window closed" });
        },
      });
    });
  } catch (error) {
    console.error("Flutterwave error:", error);
    return { success: false, message: error.message };
  }
}
