import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import handler, { checkStripe, checkPayPal, tierForCents } from "../api/verify.js";

let routes;
beforeEach(() => {
  process.env.STRIPE_SECRET_KEY = "sk_test_x";
  process.env.PAYPAL_CLIENT_ID = "id"; process.env.PAYPAL_CLIENT_SECRET = "secret";
  routes = {};
  globalThis.fetch = async (url) => {
    const key = Object.keys(routes).find((k) => url.includes(k));
    const body = key ? routes[key] : { error: { message: "missing" } };
    return { ok: !!key, status: key ? 200 : 404, json: async () => body };
  };
});
const future = Math.floor(Date.now() / 1000) + 20 * 86400;

test("prices map to tiers", () => {
  assert.equal(tierForCents(300), "basic"); assert.equal(tierForCents(1000), "pro"); assert.equal(tierForCents(1800), "max"); assert.equal(tierForCents(500), "");
});

test("active card subscription unlocks its tier", async () => {
  routes["checkout/sessions/cs_test_abc"] = { status: "complete", payment_status: "paid", mode: "subscription", client_reference_id: "123",
    payment_method_types: ["card"], line_items: { data: [{ price: { unit_amount: 1000 } }] },
    subscription: { status: "active", items: { data: [{ current_period_end: future }] } } };
  const r = await checkStripe("cs_test_abc", "123");
  assert.equal(r.active, true); assert.equal(r.tier, "pro"); assert.equal(r.method, "Card");
});

test("cancelled subscription does not unlock", async () => {
  routes["checkout/sessions/cs_test_abc"] = { status: "complete", payment_status: "paid", mode: "subscription",
    line_items: { data: [{ price: { unit_amount: 1800 } }] }, subscription: { status: "canceled", current_period_end: future } };
  assert.equal((await checkStripe("cs_test_abc", "")).active, false);
});

test("someone else's receipt is refused", async () => {
  routes["checkout/sessions/cs_test_abc"] = { status: "complete", payment_status: "paid", mode: "payment", client_reference_id: "123", line_items: { data: [{ price: { unit_amount: 300 } }] }, created: future };
  await assert.rejects(checkStripe("cs_test_abc", "999"), /different account/);
});

test("WeChat Pay month lasts 31 days", async () => {
  const now = Math.floor(Date.now() / 1000);
  routes["checkout/sessions/cs_test_w"] = { status: "complete", payment_status: "paid", mode: "payment", payment_method_types: ["wechat_pay"], line_items: { data: [{ price: { unit_amount: 300 } }] }, created: now };
  const r = await checkStripe("cs_test_w", "");
  assert.equal(r.tier, "basic"); assert.equal(r.method, "WeChat Pay");
  routes["checkout/sessions/cs_test_old"] = { ...routes["checkout/sessions/cs_test_w"], created: now - 40 * 86400 };
  assert.equal((await checkStripe("cs_test_old", "")).active, false);
});

test("unpaid session does not unlock", async () => {
  routes["checkout/sessions/cs_test_u"] = { status: "open", payment_status: "unpaid", mode: "payment", line_items: { data: [{ price: { unit_amount: 300 } }] } };
  assert.equal((await checkStripe("cs_test_u", "")).active, false);
});

test("active PayPal subscription unlocks by plan price", async () => {
  routes["oauth2/token"] = { access_token: "t" };
  routes["subscriptions/I-ABC12345"] = { status: "ACTIVE", plan_id: "P-1", custom_id: "123", billing_info: { next_billing_time: "2027-01-06T00:00:00Z" } };
  routes["plans/P-1"] = { billing_cycles: [{ tenure_type: "REGULAR", pricing_scheme: { fixed_price: { value: "18", currency_code: "SGD" } } }] };
  const r = await checkPayPal("I-ABC12345", "123");
  assert.equal(r.tier, "max"); assert.equal(r.method, "PayPal");
});

test("handler rejects bad ids and sets CORS for the app", async () => {
  const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = JSON.parse(b); } };
  await handler({ method: "GET", url: "/api/verify?provider=stripe&id=nope", headers: { origin: "https://aljunwuma-ui.github.io" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.headers["Access-Control-Allow-Origin"], "https://aljunwuma-ui.github.io");
});
