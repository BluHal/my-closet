# My Closet — application development

See the [repository README](../README.md) for the project overview, Vercel setup,
data migration, and model notices. Run the commands below from `landing/`.

React wardrobe PWA with a separate landing route in the same project.

## Run

Use Node 22.13+ (22.x), or Node 24+, and npm. Run commands in this directory:

```sh
npm ci
npm run dev
```

Landing: http://127.0.0.1:4173/  
Wardrobe: http://127.0.0.1:4173/app/index.html

Production and offline preview:

```sh
npm run build
npm run preview
```

Stop the development server before starting the preview, as both use port 4173.
`predev` and `prebuild` copy the two model runtimes from installed dependencies.
The bundled U²-Net small model is in `public/models`; its source and license
are included there. Automated checks:

```sh
npm test
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser checks use isolated storage on port 4187. To use an installed Google
Chrome instead of downloading Chromium, run
`PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npm run test:e2e`.
The browser checks require a current production build. Mobile checks emulate a
phone viewport in Chromium; physical iOS/Safari testing is separate.

See [AUDIT.md](AUDIT.md) for prioritized findings, applied fixes, and verification.
There is no configured TypeScript check; the exploratory JavaScript type-check
results and limitations are recorded in the audit.

## Available

- Continuous swipeable clothing displays, shelves, search, sorting, custom sections,
  editable tags, bulk editing, and collections.
- Batch image import and repeated camera captures; persistent processing queue
  with pause, retry and skip; editable categories, colors and tags.
- On-device background removal, preserved originals, multiple photo views,
  cover selection, photo labels, and an erase/restore cutout brush with Undo.
- Individual, batch and outfit wear logging; past dates, duplicate prevention,
  Undo, editable history, rotation summaries, and optional cost per logged wear.
- Saved outfits with draggable and keyboard-adjustable composition; local outfit
  suggestions using the selected weather, occasion, anchor piece and exclusions.
- Recoverable archive for pieces and outfits, preserving wear history.
- ZIP export and merge restore, including original images, cutouts, metadata,
  collections, outfits, processing jobs, and CSV lists. Optional automatic backup
  to a selected file in desktop browsers supporting File System Access.
- Installable PWA with an offline application shell in the production build.

## Data and practical limits

The wardrobe is stored in IndexedDB in this browser, on this origin. Existing
version-one wardrobe data is migrated without clearing it. Optional email/password
accounts sync wardrobe records and compressed private photos using Supabase Free.
See [CLOUD_SETUP.md](CLOUD_SETUP.md) for activation, privacy, and storage limits.
Without that configuration, the app remains local. Export a
backup before clearing browser storage or moving to another device. The browser
can evict local storage; an installed app is not itself a backup.

No paid API or API key is required. Background removal uses a bundled model of
about 4.6 MB plus its runtime. Recognition uses the quantized FashionCLIP image encoder (about 89 MB),
downloaded on first use and cached in the browser. The two models share a runtime.
Garment descriptions are encoded in advance. Photos are
processed in a worker, one at a time. Once required resources are cached, they
can be used offline. An uncached model still needs a connection. Cache eviction
may require another download.

Recognition proposes a section, garment type tag and approximate color. These
are editable suggestions, not guaranteed identification. Uncertain categories
go to Uncategorized. Models cannot infer reliable fabric, brand, fit, weather
or care instructions. Cutouts can miss straps, delicate edges or unusual items;
keep the original and use the brush or retry. Local outfit suggestions are
rules, not generated styling advice or a live weather feed. Physical-phone
speed and memory usage still need device testing; batch accuracy stress testing
is deferred.

Photos are limited to 50 MB each and 50 views per piece. JPEG, PNG and WebP are
the safest formats; HEIC depends on browser decoding support. Cutouts are capped
at 2048 pixels and brush edits at 1536 pixels; originals are retained. ZIP restore
is limited to 512 MB, with export capped slightly below that to allow metadata.
Large wardrobes need a future streaming or split-backup implementation.

Camera and installation require HTTPS when hosted; localhost is accepted for
development. iOS installation uses Add to Home Screen. The automated file-backup
option depends on browser support and retained write permission, and works
while the app is open. Portable ZIP downloads work independently of that option.

## Verification

`npm test` checks wear-date validation and deduplication, time-window summaries,
search and sorting, outfit rules and a 600-piece fixture, version-one migration,
concurrent writes, and ZIP roundtrip/merge/validation. Visual checks cover mobile
and desktop layouts; one CC0 clothing photo exercises real model inference.
That baseline is not the deferred photo-dataset stress test.

Account checks: `npm run test:accounts` (or set `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome`).
These use a local simulated cloud; `npm test` also checks SQL access policies
against embedded PostgreSQL. Live cloud activation remains a separate setup step.
