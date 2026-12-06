# Cadence

A calm, dark green-on-black planner in a single file: a habit-tracker dashboard (daily check grid, goals, completion charts), tasks, priorities, focus blocks with a timer, your own calendars, sleep and gym logs, custom tables, and charts. No build step and no dependencies.

## Files

| File | What it is |
|---|---|
| `index.html` | The whole app (HTML, CSS and JavaScript in one file) |
| `README.md` | This guide |

## Put it on GitHub Pages (free)

1. On github.com, click **New repository**, name it `cadence`, and click **Create repository**.
2. Click **uploading an existing file**, drag in `index.html` and `README.md`, and click **Commit changes**.
3. Go to **Settings → Pages**. Under **Branch**, pick `main` and `/ (root)`, then click **Save**.
4. After about a minute your app is live at `https://YOUR-USERNAME.github.io/cadence/`.

## Turn on "Sign in with Google"

1. Open https://console.cloud.google.com/ and create a project (any name, e.g. "Cadence").
2. Go to **APIs & Services → OAuth consent screen**, choose **External**, and fill in the app name and your email. Save.
3. Go to **APIs & Services → Credentials → Create credentials → OAuth client ID**.
   - Application type: **Web application**
   - **Authorized JavaScript origins**: add `https://YOUR-USERNAME.github.io` (and `http://localhost:8080` if you want to test locally)
   - You do not need a redirect URI.
4. Copy the **Client ID** (it ends in `.apps.googleusercontent.com`).
5. In `index.html`, search for `YOUR_GOOGLE_CLIENT_ID` and replace it with your Client ID. Commit the change on GitHub.

The Client ID is public by design, so it is safe to have in the file. Never put a client *secret* in it.

Until the Client ID is set, or when the file is opened straight from your computer, the sign-in screen shows **Continue in preview mode** so you can still try the app.

## Payments (Basic S$3, Pro S$10, Max S$18 a month)

The **Upgrade** button (top right) opens the plans. There is no server: card and WeChat Pay use **Stripe Payment Links**, and PayPal uses **PayPal subscription buttons**. All settings live in one block in `index.html`: search for `CADENCE_PAYMENTS`. Any button whose link or ID is empty stays hidden, so you can switch methods on one at a time.

| Method | How it bills | Set up in |
|---|---|---|
| Card (plus Apple Pay / Google Pay) | Monthly subscription, renews until cancelled | Stripe |
| WeChat Pay | One month at a time (Stripe does not support recurring WeChat Pay) | Stripe |
| PayPal | Monthly subscription, renews until cancelled | PayPal |

### Stripe: card and WeChat Pay

1. Sign up at https://dashboard.stripe.com/register with **Singapore** as the country, and finish the business verification so you can take live payments. Use **Test mode** first.
2. **Settings → Payment methods**: turn on **WeChat Pay**. Stripe reviews it, and wants a live website that shows your products, prices and a checkout, so publish the plans first.
3. **Product catalogue → Add product**, three times: `Cadence Basic` S$3, `Cadence Pro` S$10, `Cadence Max` S$18, each **Recurring, Monthly**, currency **SGD**.
4. **Payment Links → New** for each product. Under **After payment**, pick **Don't show confirmation page** and redirect to
   `https://aljunwuma-ui.github.io/cadence/?paid=basic&session_id={CHECKOUT_SESSION_ID}` (use `pro` / `max` for the others).
   Paste each link into `card:` for that plan.
5. For WeChat Pay, add three more products with a **One-off** price (`Cadence Basic – 1 month` S$3, and so on), make a Payment Link for each, and redirect to
   `https://aljunwuma-ui.github.io/cadence/?paid=basic&via=wechat` (pro / max likewise). Paste these into `wechat:`.
6. So subscribers can cancel themselves: **Settings → Billing → Customer portal**, turn on the link and share it (for example in your emails).

### PayPal

1. Open a **PayPal Business** account (Singapore).
2. Create the plans: in PayPal, **Pay & Get Paid → Subscriptions → Create plan** (create a product `Cadence` first). Make `Basic` S$3, `Pro` S$10 and `Max` S$18, **monthly**, currency **SGD**. Copy each **Plan ID** (starts with `P-`) into `paypal:` for that plan.
3. At https://developer.paypal.com → **Apps & Credentials → Live → Create App**, copy the **Client ID** into `paypalClientId`. The Client ID is public by design; never put the **secret** in this file.
4. To test first, use the **Sandbox** Client ID and sandbox plans, then swap in the live ones.

### Good to know

- **Fees:** Stripe in Singapore charges 3.4% + S$0.50 per card payment, plus 0.7% for subscriptions, so about S$0.62 of each S$3 Basic payment. PayPal has its own fees.
- **Who has paid** is in your Stripe and PayPal dashboards (each Stripe payment carries the person's Google ID as `client_reference_id`; PayPal carries it as `custom_id`).
- **The app trusts the return link.** After paying, the browser remembers the plan and shows it on the Upgrade button. Nothing is locked behind a plan yet, and because there is no server, someone could fake the return link. If you later lock features to paid plans, add a small backend (for example a Stripe webhook on Vercel or Supabase) that checks payments.

## How data is stored

- Everything is saved in the browser's `localStorage`, separately for each Google account that signs in on that browser.
- Data does not sync between devices. Use **Export** / **Import** in the side panel to move it.
- Google sign-in here identifies the person on this device; it is not a server-side account. If you later need syncing across devices, you would add a backend (for example Supabase or Firebase) and verify the Google token there.

## Try it locally

Sign-in needs the page served over http(s), not opened as a file:

```
npx serve -l 8080 .
```

Then open http://localhost:8080.

## Keyboard shortcuts

`N` new task · `/` search · `1`–`6` switch view (Habits, Today, Priorities, Focus, Calendar, Logs) · `J`/`K` move · `X` complete · `E` edit · `F` focus · `P` priority · `B` schedule · `Alt+↑/↓` reorder · `Z` undo · `?` all shortcuts
