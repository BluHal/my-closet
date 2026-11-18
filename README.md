# My Closet

A private, local-first wardrobe app. Photograph your clothes, organize your pieces,
keep favorite outfits, and record what you wear. Background removal and photo
recognition run on your device.

The project includes a public landing page and an installable wardrobe app.
Local use needs no account or paid AI service. Optional email/password accounts
and private cloud sync use a Supabase Free project; see [cloud setup](landing/CLOUD_SETUP.md).

**Production address:** [my-closet.blue-hal.com](https://my-closet.blue-hal.com/) ·
[Open your wardrobe](https://my-closet.blue-hal.com/app/index.html) ·
[Deployment details](DEPLOYMENT.md)

## Features

- Browse clothing racks and shelves; search, sort, tag, and organize custom sections.
- Import batches of photos or take several camera photos in one session.
- Remove backgrounds locally, keep originals, add multiple views, and touch up cutouts.
- Log individual pieces or complete outfits, edit wear history, and see rotation summaries.
- Save outfits with an editable layout and get combinations from the clothes you own.
- Group pieces into collections and recover archived pieces or outfits.
- Export and merge ZIP backups containing photos, details, outfits, collections, and history.
- Install the app and reopen its application shell offline after the first successful load.

## Getting started

Use **Node.js 24 LTS** and npm. Node 22.13+ in the 22.x line is also supported.

```sh
git clone https://github.com/BluHal/my-closet.git
cd my-closet/landing
npm ci
npm run dev
```

- Landing page: <http://127.0.0.1:4173/>
- Wardrobe: <http://127.0.0.1:4173/app/index.html>

Development and preview both use port 4173. Stop one before starting the other.

```sh
npm run build
npm run preview
```

The build creates `landing/dist/`. The `predev` and `prebuild` steps copy the
matching model runtimes from installed dependencies into `public/runtime/`.
Those generated runtime copies are not committed.

## Data and privacy

Your wardrobe is stored in **IndexedDB in the current browser, on the current
website origin**. Photos are processed locally; they are not sent to an AI service.
When Supabase is configured, accounts sync wardrobe records and private compressed
photos across devices. Full-size originals remain on the importing device. Without
that configuration, the app stays local. See [cloud setup and limits](landing/CLOUD_SETUP.md).
The site requests fonts from Google Fonts and downloads recognition model files
from Hugging Face when recognition is first used.

Export a ZIP from **Settings → Export wardrobe** before clearing browser data,
changing browsers, or moving from localhost to a deployed domain. Open the app on
the new origin and restore that ZIP. Installing the PWA does not create a backup,
and browsers may evict local storage.

Background removal uses the bundled U²-Net small model, approximately 4.6 MB plus
its runtime. Recognition uses the quantized FashionCLIP image encoder,
approximately 89 MB of weights downloaded on first use. Garment descriptions are precomputed. An uncached model needs
a connection; cached models can be used offline. Recognition and cutouts can be
wrong, so originals are retained and suggestions remain editable.

## Deployment on Vercel

Import this GitHub repository into Vercel with these project settings:

| Setting | Value |
| --- | --- |
| Root directory | `landing` |
| Framework | Vite |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| Node.js | `24.x` |
| Environment variables | None for local use; two public Supabase values for cloud sync |

Deployment settings are in [`landing/vercel.json`](landing/vercel.json).
Keep both the landing page and `app/index.html` entry points; this is a multipage
build with hash-based navigation inside the wardrobe. Do not add a catch-all
rewrite that serves the landing page for every request.

The production domain is **my-closet.blue-hal.com**. It is attached to the Vercel project,
with Cloudflare managing the parent zone `blue-hal.com`. Configure the `my-closet`
CNAME using the project-specific target in [DEPLOYMENT.md](DEPLOYMENT.md).
DNS and HTTPS must be valid before using the new hostname.
Use this hostname consistently so browser-local wardrobes do not become split
across separate origins. Exact DNS recommendations and verification details are
in [DEPLOYMENT.md](DEPLOYMENT.md).

For CLI deployments, run `npx vercel` from `landing/` after signing in and selecting
the correct account/project. Production deployments use `npx vercel --prod`.

## Checks

Run these commands from `landing/`:

```sh
npm test
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

To use an installed Google Chrome instead of downloading Chromium:

```sh
PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npm run test:e2e
```

Browser checks use isolated storage on port 4187. They cover desktop and phone
viewport sizes, offline routes, photo import and backups, outfit editing, wear
logging, and real local cutout inference. Phone checks use Chromium emulation;
physical iOS/Safari behavior requires separate testing.

The current checks have **30 passing unit/SQL tests and 24 passing browser checks**
(including eight account checks against a local simulated cloud).
Lint and the production build pass. A maintained typecheck is not configured.
See [`landing/AUDIT.md`](landing/AUDIT.md) for prioritized remaining concurrency,
memory, and performance findings and verification limitations.

## Practical limits

- Photos: up to 50 MB each and 50 views per piece; decoding support varies by browser.
- Cutouts: up to 2048 pixels; brush editing: up to 1536 pixels.
- ZIP restore: up to 512 MB; export has additional metadata and file-count limits.
  Large backups can still exceed the memory available on a phone.
- Camera access and installation require HTTPS, except on localhost.
- Automatic backup to a selected file depends on browser support and retained
  permission, and operates while the app is open.
- Outfit suggestions use local matching rules and selected conditions, rather
  than live weather or a remote styling service.

## Project structure

```text
landing/                  React/Vite application and deployment root
  src/App.jsx             Public landing page
  src/closet/              Wardrobe, persistence, views, and image processing
  public/models/           Bundled model and its license/provenance notices
  scripts/                 Model runtime preparation
  tests/                   Unit tests, browser checks, and fixtures
  AUDIT.md                 Code audit and known limitations
design/                   Design references, screenshots, and CC0 test fixture
```

React handles the UI, IndexedDB stores the wardrobe, Web Workers run inference and
ZIP work, ONNX Runtime provides local inference, and a generated
service worker caches the application shell. GSAP powers landing-page animation.

## Licenses and model notices

No license has been selected for the application source. Third-party dependencies
retain their own licenses. Model sources and notices are documented in
[`landing/public/models/README.txt`](landing/public/models/README.txt), including
the bundled model's Apache-2.0 license. The clothing test image's source and CC0
status are documented in [`design/test-fixtures/README.md`](design/test-fixtures/README.md).
