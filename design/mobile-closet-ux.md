# Wardrobe interaction review

The React wardrobe lives at `/app/index.html`, alongside the landing page in the same site. The landing and app load their own styles and page code separately.

## Direction

- Fraunces for names and headings; Newsreader for controls, descriptions, and piece labels.
- Coral painted frame, butter interior, brass rails, wooden hangers, cobalt action buttons.
- One continuous horizontal rack per section. Mobile gives one large piece the focus, with neighboring clothes peeking in; wider screens show three pieces. The photos overlap; the labels remain separate.
- One vertical wardrobe on phones. Two furniture bays on wider screens.
- No opening-door animation in the everyday app. Users go straight to their clothes.

## Current journey

1. Overview shows one horizontal rack per occupied section, with the full section count. Swipe along the rack to reach every piece.
2. A section heading opens a focused view of that same continuous rack. More pieces extend the rack horizontally instead of adding shelves.
3. A piece opens a native modal sheet. Closing retains the horizontal rack offset, vertical page position, and focus. Rack offsets also survive navigation between the overview and section.
4. Editing is an explicit action inside the sheet. Names, colors, section, and tags save on this device.
5. Search matches words across names, colors, sections, and tags. Search and Add stay within reach at the bottom.
6. Sections opens a jump sheet with counts, including empty sections and Uncategorized.
7. Uncategorized is a neutral compartment: it avoids forcing an unknown item onto a shoe shelf or clothes rail.

## Scope of this review

The first visit seeds 16 generated sample pieces. Device storage uses IndexedDB. Camera/library entry points and a manual batch review are available, but background removal and automatic categorization are not connected. No image datasets have been downloaded or tested. Photos are not uploaded to a server.

This is the first app-page review, not a complete installable PWA. Accounts, synchronization, offline installation, background processing, and testing with hundreds of real photos remain later work.

## Verification

Production build passed. Browser review at 390 × 844 and 1280 × 900 found no horizontal overflow. Verified full-section browsing, quick view, exact scroll/focus return, editing and persistence after reload, color/tag search across sections, section jump sheet, Uncategorized, Add choices, and entry from the landing page. No console errors were observed during these flows.

Screenshots: `closet-mobile-v1.jpg` and `closet-desktop-v1.jpg`.

## Detail refinement

- Phone navigation is now a 56px header followed by one compact Back/title/count row. The Outerwear cabinet starts at approximately 145px, compared with 251px previously, at the 390 × 844 review size.
- Cabinet frames, titles, and mobile actions use the same outer gutter. Desktop search and Add live in the header; the floating action dock is reserved for smaller screens.
- Each rack has three stable touch and label positions. Photographs overlap those positions and retain their size on incomplete rows.
- The rail's position and diameter scale with the photographs, keeping metal hooks seated on the rod at phone and desktop sizes.
- Equal-width desktop bays share a continuous divider. Structural ledges end at bay edges and align across the cabinet.
- Names have a maximum of two lines and align at the bottom of their shared name area. Colors share one baseline. Sample shoes, bags, and accessories account for transparent image margins so they rest on their shelves.
- Button heights, icon spacing, borders, and corner radii are consistent. Touch targets remain at least 44px.

The refinement was reviewed at 320 × 740, 390 × 844, and 1440 × 1000. Search and quick-view dismissal still work, including focus return. Screenshots for this pass are `closet-mobile-detail-v2.jpg` and `closet-desktop-detail-v2.jpg`.

## Continuous rack and larger mobile images

The latest direction supersedes the earlier layout with multiple short rails. Each section now has a single native horizontal scroller with momentum and snapping. Mobile users swipe left or right; desktop users can use a trackpad or previous/next buttons. Keyboard arrow keys also work when the rack itself has focus. Reduced motion is respected for button-triggered scrolling.

At the 390px phone review size, the main photo grew from approximately 138px to 299px wide, about 2.2 times larger. The focused mobile cabinet occupies approximately 57% of the viewport height. Neighboring pieces peek behind the cabinet frame; partial labels are hidden. The rod continues into the frame so cropped hangers still have a pole beneath them.

Mobile quick-view images and piece labels were enlarged to match. Desktop retains three visible labels and smaller navigation arrows inside the cabinet. The range indicator shows a single index on phones and a range on desktop.

Verified native horizontal scrolling to later pieces, end-of-rack access, desktop arrows, position/focus retention on sheet dismissal, and responsive sizing without whole-page horizontal overflow. Final screenshots: `closet-mobile-swipe-v3.jpg` and `closet-desktop-swipe-v3.jpg`.
