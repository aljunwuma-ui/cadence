// Cadence payment check (Vercel serverless function): GET /api/verify
//
// The app calls this after someone pays, and again about twice a day, to confirm that
// the payment is real and the subscription is still active. Nothing is stored here:
// it asks Stripe or PayPal directly each time.
//
//   GET /api/verify?provider=stripe&id=cs_...&user=<google id>
//   GET /api/verify?provider=paypal&id=I-...&user=<google id>
//   ->  { active: true, tier: "pro", until: "2027-01-06T03:00:00.000Z", method: "Card" }
//
// Environment variables (Vercel > Project > Settings > Environment Variables):
//   STRIPE_SECRET_KEY     a restricted key with read access to Checkout Sessions and
//                         Subscriptions is enough (rk_live_...), or your secret key (sk_live_...)
//   PAYPAL_CLIENT_ID      from developer.paypal.com > Apps & Credentials
//   PAYPAL_CLIENT_SECRET
//   PAYPAL_ENV            "live", or "sandbox" while testing (default: live)
//   ALLOWED_ORIGINS       optional, comma-separated. Default: https://aljunwuma-ui.github.io,http://localhost:8080
//   PLAN_PRICES           optional, cents per tier. Default: basic:300,pro:1000,max:1800

const env = (k) => (process.env[k] || "").trim();

function tierPrices() {
  const out = {};
  for (const part of (env("PLAN_PRICES") || "basic:300,pro:1000,max:1800").split(",")) {
    const [tier, cents] = part.split(":").map((x) => x.trim());
    if (tier && /^\d+$/.test(cents || "")) out[cents] = tier;
  }
  return out;
}
export const tierForCents = (cents) => tierPrices()[String(cents)] || "";

function allowedOrigin(origin) {
  const list = (env("ALLOWED_ORIGINS") || "https://aljunwuma-ui.github.io,http://localhost:8080").split(",").map((s) => s.trim().replace(/\/$/, ""));
  return list.includes(origin) ? origin : "";
}

function send(res, status, body, origin) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (origin) { res.setHeader("Access-Control-Allow-Origin", origin); res.setHeader("Vary", "Origin"); }
  res.end(JSON.stringify(body));
}
const fail = (status, message) => Object.assign(new Error(message), { status });
const iso = (secs) => new Date(secs * 1000).toISOString();

// ---- Stripe ----
async function stripeGet(path) {
  const key = env("STRIPE_SECRET_KEY");
  if (!/^(sk|rk)_/.test(key)) throw fail(503, "Card and WeChat Pay checks aren't set up yet.");
  const r = await fetch("https://api.stripe.com/v1/" + path, { headers: { Authorization: "Bearer " + key } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw fail(404, "We couldn't find that payment.");
  if (!r.ok) { console.error("[verify] Stripe", r.status, j.error?.message); throw fail(502, "Couldn't reach Stripe. Please try again."); }
  return j;
}

export async function checkStripe(id, user) {
  if (!/^cs_(test|live)_[A-Za-z0-9]+$/.test(id)) throw fail(400, "That isn't a valid receipt number.");
  const s = await stripeGet(`checkout/sessions/${id}?expand[]=line_items&expand[]=subscription`);
  if (s.client_reference_id && user && s.client_reference_id !== user) throw fail(403, "This payment belongs to a different account.");
  const paid = s.status === "complete" && (s.payment_status === "paid" || s.payment_status === "no_payment_required");
  if (!paid) return { active: false, error: "This payment hasn't gone through." };
  const line = s.line_items?.data?.[0];
  const tier = tierForCents(line?.price?.unit_amount ?? line?.amount_subtotal);
  if (!tier) return { active: false, error: "This payment isn't for a Cadence plan." };
  const method = (s.payment_method_types || []).includes("wechat_pay") && s.mode === "payment" ? "WeChat Pay" : "Card";

  if (s.mode === "subscription") {
    const sub = typeof s.subscription === "object" ? s.subscription : await stripeGet("subscriptions/" + s.subscription);
    const end = sub.current_period_end || sub.items?.data?.[0]?.current_period_end;
    const active = ["active", "trialing", "past_due"].includes(sub.status);
    return active ? { active: true, tier, until: end ? iso(end) : "", method } : { active: false, error: "This subscription has ended." };
  }
  // One-off payment (WeChat Pay): one month from the payment.
  const until = s.created * 1000 + 31 * 864e5;
  return until > Date.now() ? { active: true, tier, until: new Date(until).toISOString(), method } : { active: false, error: "This month has ended." };
}

// ---- PayPal ----
async function paypalGet(path) {
  if (!env("PAYPAL_CLIENT_ID") || !env("PAYPAL_CLIENT_SECRET")) throw fail(503, "PayPal checks aren't set up yet.");
  const base = env("PAYPAL_ENV").toLowerCase() === "sandbox" ? "https://api-m.sandbox.paypal.com" : "https://api-m.paypal.com";
  const t = await fetch(base + "/v1/oauth2/token", {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(env("PAYPAL_CLIENT_ID") + ":" + env("PAYPAL_CLIENT_SECRET")).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
  });
  const token = (await t.json().catch(() => ({}))).access_token;
  if (!token) { console.error("[verify] PayPal sign-in failed", t.status); throw fail(502, "Couldn't reach PayPal. Please try again."); }
  const r = await fetch(base + path, { headers: { Authorization: "Bearer " + token } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 404) throw fail(404, "We couldn't find that subscription.");
  if (!r.ok) { console.error("[verify] PayPal", r.status, j.name); throw fail(502, "Couldn't reach PayPal. Please try again."); }
  return j;
}

export async function checkPayPal(id, user) {
  if (!/^I-[A-Z0-9]{6,30}$/.test(id)) throw fail(400, "That isn't a valid subscription ID.");
  const sub = await paypalGet("/v1/billing/subscriptions/" + id);
  if (sub.custom_id && user && sub.custom_id !== user) throw fail(403, "This subscription belongs to a different account.");
  if (sub.status !== "ACTIVE") return { active: false, error: sub.status === "APPROVAL_PENDING" || sub.status === "APPROVED" ? "PayPal is still confirming this subscription." : "This subscription isn't active." };
  const plan = await paypalGet("/v1/billing/plans/" + encodeURIComponent(sub.plan_id));
  const cycle = (plan.billing_cycles || []).find((c) => c.tenure_type === "REGULAR") || plan.billing_cycles?.[0];
  const price = cycle?.pricing_scheme?.fixed_price;
  const tier = price && price.currency_code === "SGD" ? tierForCents(Math.round(parseFloat(price.value) * 100)) : "";
  if (!tier) return { active: false, error: "This subscription isn't for a Cadence plan." };
  const next = sub.billing_info?.next_billing_time;
  return { active: true, tier, until: next || new Date(Date.now() + 31 * 864e5).toISOString(), method: "PayPal" };
}

export default async function handler(req, res) {
  const origin = allowedOrigin(String(req.headers.origin || ""));
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET");
    res.setHeader("Access-Control-Allow-Headers", "Accept");
    return send(res, 204, {}, origin);
  }
  if (req.method !== "GET") return send(res, 405, { error: "Method not allowed." }, origin);
  const q = new URL(req.url, "http://x").searchParams;
  const provider = q.get("provider"), id = (q.get("id") || "").trim(), user = (q.get("user") || "").trim().slice(0, 200);
  try {
    const result = provider === "stripe" ? await checkStripe(id, user)
      : provider === "paypal" ? await checkPayPal(id, user)
      : (() => { throw fail(400, "Unknown payment provider."); })();
    return send(res, 200, result, origin);
  } catch (e) {
    if (!e.status) console.error("[verify]", e);
    return send(res, e.status || 500, { active: false, error: e.status ? e.message : "Something went wrong. Please try again." }, origin);
  }
}
