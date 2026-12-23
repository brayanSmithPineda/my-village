# My 2027 House: setup

## Guest play and device sync

[Open the public village](https://my-2027-house.vercel.app/). Guest progress and pending invites stay in the current browser. Clearing site data removes local saves. Open Friends to connect or Village settings → Sync devices to save online. On another device, select Sync an existing village before creating a buddy. Use the same email. The newest save replaces the older village.

Run `node tests/sync.browser.mjs` against local Vite to test guest invitations and restoration with simulated email and cloud responses.

## Run it locally
```bash
npm ci
npm run dev -- --port 5174        # http://localhost:5174 (phone on same Wi-Fi: use the "Network" URL)
```
Without Supabase keys the app works fully, but only on one device and without friends.
Add `?2d` to the URL to force the 2D house (what browsers without WebGL see).

## Turn on sync + friends (Supabase, free)
1. Create a project at https://supabase.com (any name, pick the region closest to you).
2. **SQL Editor → New query** → paste all of `supabase/migrations/001_init.sql` → **Run**. Then run `supabase/migrations/002_neighborhood.sql` in the same project, followed by `supabase/migrations/003_companion.sql` and `supabase/migrations/004_share_rewards.sql`.
3. **Authentication → Sign In / Providers → Email**: keep it enabled.
4. **Authentication → Emails → Templates**: in both **Magic Link** and **Confirm signup**,
   add the code to the message so people can type it on their phone, e.g.
   `<p>Your code: <b>{{ .Token }}</b></p>` (keep the link too, both work).
5. **Authentication → URL Configuration**: set **Site URL** to where the app lives
   (`http://localhost:5174` now, your Vercel URL later) and add it to **Redirect URLs**.
6. **Project Settings → API**: copy the Project URL and the anon / publishable key.
   `cp .env.example .env.local` and paste them in. Restart `npm run dev`.

> Supabase's built-in email sender only allows a few emails per hour. That is fine for testing;
> before inviting a big group, connect a free SMTP sender (e.g. Resend) under
> Authentication → Emails → SMTP Settings.

## Put it online so friends can open a link (Vercel, free)
1. Push this repo to GitHub.
2. https://vercel.com → **Add New → Project** → import the repo (it detects Vite).
3. Add the two `VITE_SUPABASE_*` environment variables → **Deploy**.
4. Put the Vercel URL into Supabase step 5 (Site URL + Redirect URLs).

## Friends and privacy

- Friends → Add friend accepts a 12-character code, a link, a QR image or a camera scan. The recipient approves the request. Use HTTPS for a camera on a phone. Localhost previews share a code because a localhost link only opens on the same device.
- Accepted friends see village snapshots, completed buildings and focus contributions. User-entered task text, visions and journal entries stay private. Goal names and active timers are opt-in under Friends → Privacy & account. Starting a direct invitation shares a timer with its recipient.
- Crews and sealed Christmas gifts remain available under Friends → Crews & gifts. Garden sharing in the weekly challenge also applies to crews.
- Focus contributions are recorded at pause, end or completion. A completed joined session earns three coins. Daily help resets at midnight UTC and Firefly Ridge resets Monday UTC. The client records time, so this is intended for cooperative play among trusted friends.
- Apply all four migrations in numeric order. The Friends tables use row-level security and the authenticated neighborhood function. The app polls while visible.

## Browser checks

Start Vite on port 5174 and set CHROME_PATH to a Chromium executable if Playwright does not have one installed. Run npm test, npm run test:browser and npm run test:friends. The last command needs PostgreSQL command-line tools (initdb, pg_ctl, psql). It starts a private temporary database, loads all migrations, and uses three browser contexts with test identities. It does not send emails or write test records to Supabase.

## Social invitations

Friends → Add friend offers WhatsApp, Facebook, X, Telegram, email and the device share menu. Instagram and TikTok use a downloadable portrait QR card or a link pasted into a message. A recipient still has to request access.

The hosted app uses the current HTTPS origin and path with only the friend code in the query. If a development build should share links to a deployed copy, set VITE_INVITE_BASE_URL to that public HTTPS URL before starting Vite. Use a copy that supports direct friends and connects to the same Supabase project. Local development defaults to code sharing. A preview protected by hosting-provider sign-in cannot serve as a public invitation destination.

## Timer alerts

Open Village settings → Timer alerts. Warning tones and the finish melody use a separate volume from ambient sounds. Preferences are saved locally. Notifications and vibration are opt-in. Serve public/timer-worker.js at /timer-worker.js with the rest of the Vite output over HTTPS. The worker displays browser notifications and handles clicks. The page runs the timer, so a suspended or closed tab cannot deliver a timely alert.

## Optional SMS sign-in

Friends and Sync devices check Supabase Auth settings when opened. To show Phone, configure an SMS provider in Supabase Authentication → Providers → Phone, require phone confirmation, and enable the provider. Keep provider secrets in Supabase. Review SMS rate limits and costs before enabling. See [Supabase phone login](https://supabase.com/docs/guides/auth/phone-login). Use the same sign-in method across devices. The app does not link separately created phone and email accounts.

With Vite on port 5174 and CHROME_PATH set, run the following checks. The SMS and email tests use simulated responses and do not send messages.

```sh
node tests/alerts.browser.mjs
node tests/sync.browser.mjs
TEST_SMS=1 node tests/sync.browser.mjs
```
