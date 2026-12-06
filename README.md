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
