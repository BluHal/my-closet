# My Closet — art direction and OpenDesign brief

Status: OpenDesign and its Codex connection have been installed and checked. This is the revised creative brief; it does not record completed design generation. It supersedes the earlier Atelier, Open Wardrobe, Field Notes, and Cutout Studio proposals.

## The user's agreed direction

Opening the app should feel like being inside your own wardrobe, with the ease and visibility of a digital copy. You recognize your clothes immediately. Everything is accessible without moving garments aside, rearranging belongings, or opening furniture to reveal hidden pieces.

The atmosphere is warm and cozy, colorful and personal, built from real materials with playful touches. The user found the earlier examples too flat and lacking personality. Start from this atmosphere rather than prescribing grids, panels, or generic application layouts.

## The world to create

Imagine a wardrobe in a bedroom you enjoy spending time in. Soft daylight catches painted wooden edges. Garments retain the physical character of cotton, wool, denim, and leather. The surrounding space feels familiar, cheerful, cared for, and a little quirky.

Real materials are central: painted wood, occasional visible grain, softened edges, tactile hardware, textile backing, and gentle contact shadows. Keep these details intentional and sufficiently subtle that the actual clothes remain clear. Let the materials and illumination produce depth rather than relying on flat blocks of pastel color alone.

Suggested color family, open to refinement: butter yellow, faded coral, and pistachio, grounded by creamy neutrals and deeper accents. Use a deliberate hierarchy of colors; preserve the recognizable colors of the garments. Keep the warmth fresh and varied. A blanket sepia tint would undermine the accuracy of the collection.

Playfulness should feel like a personal choice in a real room: an unusually shaped handle, a small hand-lettered label, a pleasing painted edge, or a restrained combination of colors. Pick a small number of recurring details that give each interpretation a coherent identity. Expressive headings and labels can carry personality while functional text stays effortless to read.

The emotional promise: this is my space, these are my things, and I can finally see what I own.

## Digital ease

The physical atmosphere must support immediate access to the collection. Keep garments unobstructed and individually recognizable. The experience can suggest the interior of a wardrobe without making the user operate furniture, walk around a virtual room, or move clothes to see other pieces. Depth and visual character should remain compatible with smooth scrolling, readable text, and a small amount of navigation.

Use short, tactile movement that makes selection and saving feel responsive. Preserve the user's position when returning from a piece. Honor reduced-motion preferences. Treat native-like performance as a target to verify during implementation, not a claim made by the concept.

## Shared product brief

Mobile-first React PWA for privately cataloging owned clothes, shoes, bags, and accessories, with synchronization between phone and desktop. Keep the feature set small. The collection itself is the main experience.

Core capabilities:

- Take several photographs in one uninterrupted session or import a batch.
- Remove backgrounds while preserving the actual garment and retaining the original image.
- Suggest editable category, subtype, main colors, and visible-pattern tags.
- Review and save ready pieces together; correct uncertain suggestions and retry individual failures.
- Browse, search, filter, inspect, and edit owned pieces.

Capture flow: Add pieces → photograph or import → individual upload and processing states → quick batch review → save ready pieces. Do not interrupt each photograph with a form. Default to one piece per picture. Let users explicitly group front/back/label photos of the same piece. Keep unknown attributes unknown; avoid inferring brand or fabric composition without evidence. Recover unfinished batches. Processing can continue on the server after upload; do not promise that phone uploads always finish with the app closed.

Keep outfit recommendations, shopping, social feeds, wear tracking, analytics dashboards, and calendars outside this exploration.

Public landing page at /; closet app at /app; installed PWA starts inside the closet. Share the same visual world across the landing page and app. The landing page can show more of the room's atmosphere, while the app keeps clothes immediately accessible. Demonstrate the photograph-to-cutout transformation using believable results.

## Four suggestions to create

Use OpenDesign with Local Codex. Create four distinct interpretations of the agreed world, not four unrelated moods or simple recolors. Independently explore material finish, the character of the light, typography, personal details, and how the wardrobe's physical atmosphere surrounds the clothes. Give each a short memorable name and a one-sentence description of its feeling. Do not simply reuse the previous four concepts.

For each interpretation, show:

1. The mobile closet on opening, at approximately 390 px wide.
2. A desktop closet view at approximately 1440 px wide.
3. Mobile batch capture and review.
4. A matching landing-page opening and a photo-to-cutout demonstration.

Prioritize the feeling of the actual closet screen. A beautiful marketing image alone is insufficient to show how the product feels in use. These are design concepts, not a production React implementation or a working image-processing service. Describe mocked interactions and imagery in the handoff.

## Shared wardrobe and accessibility

Use the same sample wardrobe in all four: ecru tee, indigo jeans, olive chore jacket, clay knit, black dress, navy trousers, off-white sneakers, brown loafers, cocoa leather tote, silver watch, black belt, and patterned scarf. Show shoes as pairs where appropriate. Preserve garment proportions, texture, colors, and distinguishing features. Use realistic garment imagery; identify placeholders honestly in the handoff. Do not let every piece look like the same garment icon with a different fill.

Maintain readable contrast, visible focus, keyboard access, approximately 44 px touch targets, and labels alongside meaningful color. No essential action should depend on hover. Support reduced motion. Check that tiny accessories and both light and dark clothing remain legible against their surroundings.

## Comparison and delivery

Present the four mobile opening views together first, then desktop views and landing-page treatments. Explain each atmosphere and the few choices that establish it. Recommend the interpretation that best combines warmth, personality, garment clarity, and ease of use. Keep discussion focused on the experience and feeling rather than a catalogue of layout mechanics.

Save the concepts and comparison into this project folder when the chosen OpenDesign flow supports it. Design exploration only: do not publish or purchase a subscription as part of this request.
