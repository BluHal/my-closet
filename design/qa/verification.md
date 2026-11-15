# Verification — 15 November 2026

- Production build passed; generated service worker passed syntax validation.
- 12 automated checks passed. Dependency audit reported zero vulnerabilities.
- Responsive browser checks used 320 × 740, 390 × 844 and 1440 × 1000 viewports.
  At the narrow viewport the page had no horizontal overflow. These are browser
  viewport checks, not physical-device performance tests.
- Search/Add dock is limited to wardrobe rack views. New-pieces actions follow
  the content; task pages have independent bottom spacing and safe-area padding.
  Long processing failures wrap and known technical errors use a readable retry
  message. Screenshot: `mobile-import-spacing.jpg`.
- Individual and batch wear logging persisted; Today showed three entries.
- Saved a three-piece outfit and a two-piece collection through the interface.
- One CC0 fixture completed real background removal and local recognition.
  Recognition placed it in Tops, with an approximate Shirt type; this is a
  baseline, not an accuracy benchmark. The owner-facing fields remain editable.
- Grouped two imports as two views of one piece; tested brush erase, Undo and
  save. The clearly named test piece was moved to the recoverable archive.
- Exported a real ZIP and merged it back through the restore preview. It showed
  zero new pieces and retained existing records.
- Production model processing completed without browser errors. After resources
  were cached, stopped the local server, reloaded and opened Today with photos
  and saved wear entries successfully. Restarted the server afterwards.
- Local production preview remains at http://127.0.0.1:4173/app/index.html.

Camera hardware/permission behavior, physical-phone memory and speed, native
installation, and the deferred larger photo dataset still need device testing.

## Uncategorized photo-layout regression

Mixed portrait uploads, a wide image and an atlas cutout previously produced
different visual heights: at the desktop check, portrait labels were about
72 px lower than the atlas label. Uploaded images now sit absolutely inside
the square photo stage, keeping their natural proportions with `object-fit`.
Verified equal label baselines at 320, 390, 680 and 1440 px viewport widths,
including hanging and shelf displays. Native horizontal scrolling still works;
the 320 px page has no horizontal overflow. Production build and service-worker
syntax validation passed. The live preview loads the corrected stylesheet.

Manual reproduction fixture: `landing/tests/fixtures/wardrobe-media.html`, served
by the development server. It does not read or modify wardrobe records.
Screenshot: `uncategorized-layout-desktop.jpg` (test images).

## Hanger-free presentation

Removed app-added hanger SVGs, poles and hanging-specific photo offsets. Replaced
the example atlas with a transparent hanger-free edit, preserving all 16 item
indices. Settings display labels are Clothes, Objects and Mixed, with existing
saved values still compatible. Production build and service-worker syntax
validation passed. Checked 1440 px desktop, 390 px mobile and 320 px mobile:
no added hanger/pole nodes, aligned garment labels, no horizontal page overflow,
and native scrolling reaches the last item. Saved mobile and desktop screenshots
as `wardrobe-hanger-free-mobile.jpg` and `wardrobe-hanger-free-desktop.jpg`.

## Consistent image sizes and soft strip edges

All display types now use the same inset image frame. Demo images use their
visible garment bounds instead of their uneven atlas padding, preserving aspect
ratios and matching the treatment of trimmed uploads. Removed the separate
shoe/accessory scale. The existing atlas is reused without additional image assets.

Each scrolling window has left and right alpha fades; headings, counts, arrows
and the cabinet frame remain outside the fade. Keyboard focus remains visible
around the strip. Checked native swiping, desktop arrows and keyboard arrows.
At the desktop check all section photo frames measured 181.6px; at the mobile
check all measured 251.1px. Checked 320px and 390px mobile widths and 1440px
desktop, with no horizontal page overflow. Production build and service-worker
syntax validation passed. Screenshots: `wardrobe-sized-fades-mobile.jpg` and
`wardrobe-sized-fades-desktop.jpg`.
