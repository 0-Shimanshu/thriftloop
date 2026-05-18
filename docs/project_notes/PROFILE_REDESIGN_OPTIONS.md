# Profile Page Redesign Options

The current profile page is trying to hold public identity, account settings, delivery defaults, style preferences, try-on photos, sustainability, and seller links in one long workspace. A cleaner profile should split those jobs into sections the way mature marketplace apps do.

## Option 1: Account Hub With Section Cards

Best if we want the profile page to feel like a dashboard.

- Left rail: avatar, name, trust score, verification badges, quick links.
- Main area:
  - Public profile card: name, bio, locality, storefront preview.
  - Delivery card: saved receiver and address.
  - Style card: categories, sizes, vibe chips.
  - Try-on library card: saved body photos.
  - Impact card: sustainability totals.

Pros: easy to scan, all sections visible.
Cons: still one page, can feel long if many photos are saved.

## Option 2: Settings Tabs

Best if we want it to feel like a real account settings area.

- Header: profile summary with avatar, trust score, storefront button.
- Tabs:
  - Profile
  - Delivery
  - Style Preferences
  - Try-On Photos
  - Trust & Impact

Pros: clean, less clutter, focused editing.
Cons: slightly more clicks.

## Option 3: Public Profile + Private Settings Split

Best if we want the marketplace to feel more professional.

- `/profile`: private account hub with tabs/cards.
- `/storefront/:id`: public seller page only.
- `/settings`: delivery, OAuth/account info, style preferences, privacy.
- `/try-on/photos`: dedicated reusable body photo library.

Pros: most scalable and realistic.
Cons: more routes and navigation changes.

## Recommended

Use Option 2 for this demo. It will make the page look organized quickly without adding too many new routes. Later, if the project grows, split it into Option 3.
