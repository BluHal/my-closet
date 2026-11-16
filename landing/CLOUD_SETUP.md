# Free personal account and cloud setup

The app now supports email/password accounts, PostgreSQL wardrobe records, and
private compressed photos using one Supabase Free project. No payment card or
paid upgrade is needed. Until configured, the existing local wardrobe keeps
working. The live Supabase project `sutfdjevdxonvlzpcqni` (My Closet, Tokyo) is now
created. The private schema and storage bucket are installed, email confirmation
is enabled, and the local app is connected through the ignored `.env.local`.
The same public connection settings are configured in Vercel Production.
Pushes to `main` rebuild and deploy the hosted website with accounts enabled.

## Capacity for one person

As checked on 15 November 2026, the Free plan includes a 500 MB database, 1 GB of
file storage, 5 GB egress plus 5 GB cached egress, and 50,000 monthly active users.
These quotas belong to the whole project. Free projects can pause after a week
of inactivity. Pricing and limits can change: check [Supabase pricing](https://supabase.com/pricing).

Photo sync resizes copies to at most 1280 pixels on the longest edge and caps
each uploaded file at 160 KiB. WebP preserves cutout transparency. For 1,000
photos, a separate source and cutout for every photo would use at most about
313 MiB for their current versions. Many images are smaller, and identical
content is stored only once. Full-resolution originals remain on the importing
device and in ZIP exports made there; other devices receive compressed sources.

Older cloud photo versions are retained when photos are edited or removed, so
actual usage can exceed the current wardrobe's total. Monitor Storage usage and
keep ZIP exports. Cloud sync errors leave local changes queued rather than
silently dropping them. Do not upgrade the project if you want a strict $0 bill.

Reddit research considered [separate image storage](https://www.reddit.com/r/webdev/comments/1mu7zel),
[Backblaze B2 free caps](https://www.reddit.com/r/backblaze/comments/1cgmy5d), and
[R2's payment-card requirement](https://www.reddit.com/r/CloudFlare/comments/1x2rszj/why_is_r2_the_only_freetier_product_that_needs_a/).
B2's [10 GB free storage](https://www.backblaze.com/cloud-storage/pricing) is a
reasonable later option. For one wardrobe, one Supabase project is simpler and
its photo quota is sufficient without adding another service.

## 1. Create the free project

1. Create your account at [Supabase](https://supabase.com/dashboard/sign-up).
2. Choose a **Free** organization and create a project named **My Closet**.
3. Choose the region closest to where you use the app, and save the database
   password in your password manager. The app does not need that password.
4. Open the SQL editor and run the entire file
   [`supabase/migrations/001_wardrobe.sql`](supabase/migrations/001_wardrobe.sql)
   once in the new project. It creates wardrobe records, account-only access
   rules, the save function, and the private `wardrobe-photos` bucket.

## 2. Configure email/password sign-in

In Authentication, enable Email sign-in and keep email confirmation enabled.
Set the Site URL to `https://my-closet.blue-hal.com/app/index.html` and add redirect URLs:

- `https://my-closet.blue-hal.com/app/index.html`
- `https://my-closet.blue-hal.com/app/index.html?recovery=1`
- `http://127.0.0.1:4173/app/index.html`
- `http://127.0.0.1:4173/app/index.html?recovery=1`

For **your own account**, use the same email address as your Supabase team
membership. Supabase's default email sender only delivers to team-authorized
addresses and is rate limited (currently two messages per hour); it is suitable
for this personal setup, not public registration. Before inviting anyone else,
configure your own SMTP sender. See [Supabase email restrictions](https://supabase.com/docs/guides/auth/auth-smtp).
The app includes account confirmation instructions, sign-in, password reset,
new-password entry, and sign-out. Supabase manages passwords and sessions.

Once your one app account is created and verified, you can disable **Allow new
users to sign up** in Supabase Authentication settings to keep the project
personal. Existing sign-in and password recovery still work.

## 3. Connect the application

Copy the **Project URL** and **publishable key** from the project's Connect/API
settings. The legacy `anon` key is also supported. Never use a `service_role` or
secret key in this frontend.

Copy `.env.example` to `.env.local` in `landing/` and fill in:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
```

Restart the development server. For the hosted app, add those same two values to
the Vercel project's Production environment and rebuild/redeploy. Vite embeds
them at build time, so changing them requires a new build. They are public
application configuration; the SQL access rules provide the data protection.
No administrative key belongs in the app or this repository.

## 4. Bring in the current wardrobe

Export a ZIP from the old browser wardrobe first. After signing into the new
account, open **Settings → Bring in your previous browser wardrobe → Import
browser wardrobe**. This explicitly merges the old browser's records into the
current account and leaves the old database intact. If the wardrobe is on
another address, browser, or device, use **Restore backup** with the ZIP instead.
A new account starts empty; examples are not automatically uploaded.

Wait for **Your wardrobe is up to date** in Settings before checking another
device. Sign in there with the same account and confirm the photos, outfits,
collections, preferences, and wear history appear.

## Sync behavior and checks

Each account has its own IndexedDB database and durable pending-change queue.
Record writes and queue entries use the same local transaction. Failed network
requests are retried on reconnect, explicit Sync now, subsequent edits, and
while the app is open. New edits made during sync remain pending. Different
records merge; the latest device save wins if the same record changes on two
devices. Keep device clocks accurate. Deletions sync as tombstones. Processing
jobs, backup-file handles, and export timestamps stay device-specific.

Photo objects are content-addressed, private, and accessible only to their
owner. The service worker does not cache Supabase API responses. Previously
synced photos remain available from account-scoped local storage offline;
first-time sign-in and uncached cloud photos need a connection. Signing out
keeps the local account cache for the next sign-in on the same device.

Run from `landing/`:

```sh
npm test
npm run lint
npm run build
PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npm run test:e2e
PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npm run test:accounts
```

The normal browser checks build their own local-only fixture, independently of
`.env.local`, so they never modify the real project. The account browser checks
use a local simulated Supabase API, including a
second isolated browser context for cross-device photo sync. SQL checks run the
migration against embedded PostgreSQL and exercise account/photo isolation and
conflict handling. Live Google sign-in and the initial authenticated wardrobe sync have been
verified against the real Supabase project. The hosted production build and account screens were verified on Vercel, and the
custom domain now has working DNS and HTTPS. Email delivery, hosted account
login, and physical-device/photo-transfer testing still require separate verification.

## Google sign-in

The app includes **Continue with Google** on both the sign-in and sign-up screens.
It uses Supabase's OAuth redirect flow and returns to the same app origin. No
Google client secret is stored in the browser or application source.

Google Cloud project: **My Closet** (`pacific-plating-514902-e4`). The Google app identity, personal testing audience, and Web OAuth client
(`My Closet Web`) are configured. Google sign-in is enabled in Supabase.
The client secret is stored only in the Supabase provider settings, not in the
repository or frontend environment. Testing currently allows `nico.red96@gmail.com`. Live Google login and the
initial authenticated wardrobe sync were verified on 16 November 2026.

1. Configure the Google Auth Platform app name, support contact, and External
   audience in Testing mode. Accept Google's API data policy using your own account.
2. Add your own Google email as a test user. Only basic identity scopes are needed:
   `openid`, `email`, and `profile`.
3. Create a **Web application** OAuth client. Authorized JavaScript origins:
   `http://127.0.0.1:4173` and `https://my-closet.blue-hal.com`.
4. Add this exact authorized redirect URI:
   `https://sutfdjevdxonvlzpcqni.supabase.co/auth/v1/callback`.
5. Enter the Google Client ID and Client Secret in Supabase → Authentication →
   Sign In / Providers → Google, then enable and save the provider. Keep nonce
   and email verification checks enabled. Never put the client secret in a
   `VITE_` variable or in this repository.
6. Click Continue with Google in the app, select your authorized Google account,
   and check Settings for a successful wardrobe sync.

See [Supabase's Google setup guide](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).
