# My Closet code audit

Audit date: 15 November 2026 (Asia/Tokyo). Project: `landing/`.

The audit reviewed all 26 production JavaScript/JSX modules, five stylesheets, both HTML entry points, the manifest, service-worker generator, runtime-copy script, package manifests/lockfile, existing tests and browser fixture, and relevant project/design documentation. Design prototypes are reference material and are not production entry points. Third-party runtime/model files were checked through package provenance, licenses, dependency audit, build output and an actual cutout run; their generated or binary internals were not manually audited. At the time of the audit, this directory had no Git repository. No existing browser wardrobe was read or modified; tests use fake IndexedDB or isolated browser contexts on port 4187.

The existing architecture is a local React PWA: IndexedDB persistence, workers for image inference and ZIP processing, and no application backend, login system or cloud photo upload. All direct production dependencies have active uses. Existing functionality was retained; no redesign or broad architecture rewrite was performed.

## Remaining findings, in priority order

Severity: High/P1 means possible lost edits; Medium/P2 means reliability or scaling problems under the stated conditions; Low/P3 means maintenance or distribution overhead. The races below are confirmed from the write ordering in source, but were not stress-tested across real browser tabs or physical devices.

### H1 — High: queued cutouts can overwrite a later brush edit

References: [src/closet/processing/useProcessing.js](src/closet/processing/useProcessing.js#L25), [src/closet/processing/useProcessing.js](src/closet/processing/useProcessing.js#L29), [src/closet/views/ItemSheet.jsx](src/closet/views/ItemSheet.jsx#L30).

A worker reads a photo, then inference runs asynchronously. The owner can save a brush edit to that same photo in the meantime. Completion fetches the fresh piece but checks only that the photo ID still exists, then replaces its image unconditionally. The original remains available, but the owner's brush work can be lost. Manual name/category protection does not protect photo content.

Recommended change: record a content revision when claiming a photo task and compare it in the same transaction that applies the result. Discard or explicitly requeue stale results; changes to labels should not invalidate image content. This needs concurrency tests spanning the editor, job completion and retries before altering these workflows.

### H2 — High: restoring a backup can overwrite edits made after its snapshot

References: [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L207), [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L211), [src/closet/backup-codec.js](src/closet/backup-codec.js#L104).

Restore reads all records, merges them in memory, then writes every merged record. Another tab can commit a newer piece/outfit/preference between the read and the bulk write. The older snapshot is then written back over it. Although `commit` is atomic after this audit's fix, the read/merge/write sequence is not one atomic operation. Ordinary small mutations already use safer transaction-based helpers.

Recommended change: merge each store against its current contents within one read/write transaction, or establish a cross-tab lock used by every writer. Include preference changes and job ownership in that design. This was left as a focused follow-up because a partial locking fix would still permit data loss.

### M1 — Medium: photo queue ownership is local to one tab

References: [src/closet/processing/useProcessing.js](src/closet/processing/useProcessing.js#L7), [src/closet/processing/useProcessing.js](src/closet/processing/useProcessing.js#L14), [src/closet/processing/useProcessing.js](src/closet/processing/useProcessing.js#L48), [src/closet/storage.js](src/closet/storage.js#L40).

Two open tabs can select the same queued job before either marks it processing. A newly opened tab also resets all processing jobs to queued, including work still active in another tab. Local window events do not notify another tab. Consequences include duplicate model downloads/inference, competing photo results, stale views and multiplied memory use.

Recommended change: transactionally claim jobs with an owner/lease, recover only expired leases, and notify other tabs through a broadcast channel. Test two-tab crash recovery as well as normal completion.

### M2 — Medium: automatic file backups do not serialize writes already in progress

Reference: [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L216), especially [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L225).

Cancellation is checked before opening the writable file. Once writing starts, a later wardrobe change or disabling backup only marks the effect cancelled; the writer continues. Another delayed backup may start while it is still writing. The resulting order depends on browser file-writer semantics and timing, and may leave an older snapshot or a stale success status. This is a source-level risk; native file-picker permission and concurrent file writes were not automated here.

Recommended change: one serialized writer, one pending newest snapshot, explicit abort/cleanup on failure, and status updates tied to the successfully written revision. Permission reconnection itself was repaired in this audit.

### M3 — Medium: full wardrobe reloads and wear summaries scale poorly

References: [src/closet/storage.js](src/closet/storage.js#L58), [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L43), [src/closet/views/TodayView.jsx](src/closet/views/TodayView.jsx#L11), [src/closet/domain.js](src/closet/domain.js#L28).

A data reload reads all stores, including every photo-bearing piece, even for a preference change or a single job transition. Several actions both reload directly and trigger the debounced change listener. Rotation summaries separately scan the entire wear history for every piece, giving roughly O(pieces × wear entries) work. Racks render every piece even when most are offscreen; lazy image decoding reduces but does not remove DOM and URL overhead.

The existing 600-piece outfit-search test passes, but it does not measure these paths with large photos and years of wear history. Recommended changes: targeted reloads, separate metadata/media access, indexed wear summaries and measured rack virtualization. Preserve rack positions and keyboard navigation during that work.

### M4 — Medium: byte limits do not bound decoded-image or ZIP peak memory

References: [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L165), [src/closet/processing/processor.worker.js](src/closet/processing/processor.worker.js#L21), [src/closet/backup-codec.js](src/closet/backup-codec.js#L58), [src/closet/components/CutoutEditor.jsx](src/closet/components/CutoutEditor.jsx#L13).

A photo below 50 MB may still expand into a very large bitmap. Decoding occurs before the 2048/1536-pixel output reduction. Large allowed ZIPs still require the archive, extracted arrays and reconstructed blobs in memory. The early export checks and transferable buffers added here reduce avoidable allocations but do not make the backup streaming. Memory pressure can terminate a tab on a phone; this is a capacity risk, not an observed remote-code-execution vulnerability.

Recommended change: establish a decoded-pixel budget, bound batch intake, evaluate decoder-side resizing, and implement streaming/split backups before claiming support near the 512 MB limit on phones.

### L1 — Low: production output contains about 32 MiB of duplicate WASM

References: [scripts/prepare-runtime.mjs](scripts/prepare-runtime.mjs#L9), [src/closet/processing/processor.worker.js](src/closet/processing/processor.worker.js#L1), [vite.config.js](vite.config.js#L8).

The final output is about 82 MiB before HTTP compression. SHA-256 comparison found exact duplicates of the 11,905,541-byte cutout runtime and the 21,596,019-byte recognition JSEP runtime in both `dist/assets` and `dist/runtime`. These are distribution bytes, not all an initial page download. The two model runtime versions are deliberately separate, so deleting arbitrary runtime files could break inference.

Recommended change: verify actual runtime requests and configure the bundler/runtime paths to emit each required binary once. Keep this separate from app-shell size and the separate first-use recognition-model download.

### L2 — Low: no maintained typecheck or CI gate

References: [package.json](package.json#L6), `audit/typecheck.txt` (local-only evidence).

There is no TypeScript/JSDoc project configuration or React/CSS/worker type setup. An exploratory TypeScript 6.0.3 JavaScript check with `strict=false` exits 2 with 33 diagnostics, including inferred required/optional props, worker globals, file-picker APIs and missing asset declarations. Many are typing setup/inference problems and must not be counted as 33 confirmed runtime defects. A successful Vite build does not establish type safety. The exact command and diagnostics are retained in the linked log.

Recommended change: establish declarations and typed domain/storage contracts incrementally, then add lint, unit, browser and type checks to CI. Lint and browser scripts now exist; no CI service was configured by this audit.

## Fixes applied

| Original priority | Confirmed issue and fix | Current source | Verification |
| --- | --- | --- | --- |
| High | A synchronous `put` failure rejected the promise while earlier writes could still commit. Abort the entire transaction before rejecting. | [src/closet/storage.js](src/closet/storage.js#L22) | New regression failed before the change and passes after it. Rollback uses the browser's [transaction abort API](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/abort). |
| High | Offline reload left a blank document under preview response variants. Use the current app cache and permit variant-independent matching only for known public core files. | [pwa-plugin.js](pwa-plugin.js#L37) | Desktop and mobile-sized offline reloads failed before; reload plus first opening of six lazy views now pass. |
| Medium | Cache versions only included JS/CSS filenames; HTML/public-only updates could retain stale assets. Fingerprint emitted content and public asset bytes. | [pwa-plugin.js](pwa-plugin.js#L11) | New deterministic generation test changes HTML and image contents independently. |
| Medium | Clicking/dragging an outfit piece implicitly submitted its enclosing form. Set `type="button"`. | [src/closet/components/OutfitCanvas.jsx](src/closet/components/OutfitCanvas.jsx#L17) | Browser regression reproduced premature save before the fix; both sizes now retain the editor until explicit Save. [Button defaults](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/button) explain the original behavior. |
| Medium | Restoring marked every field manual, suppressing queued recognition. Preserve the original boolean flags. | [src/closet/backup-codec.js](src/closet/backup-codec.js#L89) | Roundtrip regression preserves true, false and absent flags. |
| Medium | Accepted image formats such as BMP could export successfully but fail restore. Share a photo MIME policy between import and restore; retain SVG/non-image rejection. | [src/closet/domain.js](src/closet/domain.js#L8), [src/closet/backup-codec.js](src/closet/backup-codec.js#L72) | BMP roundtrip passes; SVG and HTML declarations are rejected. MIME policy is not a content signature validator. |
| Medium | Oversized exports allocated every photo before rejecting; export could also exceed restore's metadata/file-count limits. Preflight declared photo sizes/counts and enforce metadata limits. | [src/closet/backup-codec.js](src/closet/backup-codec.js#L14) | Oversized fixture rejects before any image is read. |
| Medium | Failed worker submission left `pending` set, permanently rejecting later photo jobs. Clear state and terminate the failed worker; tolerate omitted progress callbacks. | [src/closet/processing/engine.js](src/closet/processing/engine.js#L15) | New regression fails before the change and passes after it. |
| Medium | ZIP payloads/results were copied across the worker boundary. Transfer ownership of their buffers and clean up workers after submission failure. | [src/closet/backup.js](src/closet/backup.js#L9), [src/closet/backup.worker.js](src/closet/backup.worker.js#L3) | Browser ZIP export and merge restore pass at both sizes. |
| Medium | Reconnecting an already-enabled backup file did not change the effect signature, so no retry was scheduled. Clear the permission-attention flag and include it in the signature. | [src/closet/views/SettingsView.jsx](src/closet/views/SettingsView.jsx#L23), [src/closet/ClosetApp.jsx](src/closet/ClosetApp.jsx#L215) | Source review and lint; native file permission flow remains manual validation. |
| Low | Remove unused imports, unused prop/local, and five unreferenced exports: `matches`, `withPhotos`, `SelectionMark`, `savePieces`, `loadPieces`. Remove obsolete default React imports under the automatic JSX transform. Keep design archives and legacy CSS intact pending visual coverage. | [src/closet/data.js](src/closet/data.js), [src/closet/domain.js](src/closet/domain.js), [src/closet/components/Common.jsx](src/closet/components/Common.jsx), [src/closet/storage.js](src/closet/storage.js) | Source/test reference scan, ESLint and production build. |
| Low | Replace `latest` specs with their already-installed versions; add a Node engine range, ESLint 10/hooks checks and isolated Playwright checks. Runtime library versions were retained. | [package.json](package.json), [eslint.config.js](eslint.config.js), [playwright.config.js](playwright.config.js) | Direct lockfile specs match; dependency tree resolves; lint has zero warnings. ESLint 10 [tracks JSX references directly](https://eslint.org/docs/latest/use/migrate-to-10.0.0), so an additional React lint plugin is unnecessary. |

## Verification

Baseline: all 12 existing unit tests passed; production build passed; `npm audit --json` reported zero known vulnerabilities. No lint, typecheck or automated browser scripts existed.

Final checks:

| Check | Result |
| --- | --- |
| `npm test` | 18 tests passed, including migration, concurrent mutation, wear rules, 600-piece outfit search, backup validation/roundtrip and new regressions. |
| `npm run lint` | Pass, zero errors/warnings. Checks undefined/unused variables, hook ordering and effect dependencies across source, scripts, config and tests. |
| `npm run build` | Pass; both routes, workers, runtime copying and service worker generated. |
| `PLAYWRIGHT_CHROMIUM_CHANNEL=chrome npm run test:e2e` | 12 checks: six workflows each at desktop and phone viewport sizes, in isolated Chromium contexts. |
| Browser coverage | Landing navigation; explicit outfit save and keyboard arrangement; persisted wear logging/undo; offline shell and all lazy task views; photo import/keep/ZIP export/merge; real bundled U²-Net cutout retaining the original JPEG. |
| `npm audit --json` | Zero known vulnerabilities, including development dependencies. This is a registry advisory check, not a security guarantee. |
| `npm ls --depth=0` | Pass; no invalid or missing direct dependencies. |
| Exploratory JavaScript typecheck | Fails with 33 diagnostics. Not a configured or passing project gate; see retained log. |
| Source security inspection | No application secret-like assignments or dangerous HTML/eval sinks found in production source/scripts. ZIP path/size checks, React text rendering and non-image/SVG MIME rejection were reviewed. No backend authorization surface exists in this project. |

Not verified: physical phones, Safari/WebKit, HEIC decoding, camera hardware/permissions, native automatic-file-backup permissions/write races, the approximately 155 MB recognition download and classification quality, multi-tab contention under load, near-limit ZIP memory, or hosted HTTP/security headers. The mobile project uses Chromium device emulation, not iOS Safari. Model accuracy is not established by the single cutout fixture.

## Review artifacts and rerunning

- The local-only `audit/changes.patch` contains source/config/test/documentation changes against the local pre-audit snapshot. Generated `dist`, copied runtimes, dependency directories and the patch itself are excluded.
- The local-only `audit/typecheck.txt` retains the exploratory command and diagnostics.
- [README.md](README.md) documents checks and browser prerequisites.
- Node used for verification: v26.9.0; npm 11.19.1. Supported declared development engines: Node 22.13+ in the 22.x line, or Node 24+.

Run `npm ci`, `npm test`, `npm run lint`, `npm run build`, then the browser command. Install Chromium with `npx playwright install chromium` for the default browser command, or use the installed Chrome channel as above. Test output folders are ignored. No commits, deployment or external messages were made during the audit. Subsequent repository/deployment work is documented in the repository README.
