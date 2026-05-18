# ThriftLoop Frontend Redesign Plan

## Goal

Make ThriftLoop feel like a real marketplace product, not a demo dashboard. The app should separate major workflows into focused pages, keep the homepage centered on shopping/discovery, and avoid explaining the project to the user inside the UI.

## Design Direction

- Product mood: premium secondhand marketplace, practical and trust-focused.
- Visual theme: deep green, charcoal, warm coral accents, soft neutral surfaces, real listing imagery.
- Layout style: marketplace-first, clear navigation, focused pages, restrained cards, strong typography.
- Avoid: "demo", "feature command center", "workflow lanes", project-explanation copy, too many feature cards on one page, everything crammed into homepage.
- Desktop priority first. Mobile can be tightened after desktop pages are correctly structured.

## App Navigation Model

Primary buyer navigation:

- Browse
- Rent
- Swap
- Try-on
- Saved

Primary account/workflow navigation:

- Offers
- Orders / Vault
- Sell
- Profile

Admin navigation:

- Admin appears only for admin users.

Header should stay compact. It should not try to expose every feature as a nav item. Feature entry points should appear naturally inside the relevant page.

## Page Ownership

### 1. Home / Browse

Purpose: marketplace discovery.

Keep:

- Strong marketplace hero with search/filter intent.
- Category strip.
- Trending listings.
- Recently viewed.
- Main listing grid.

Remove or replace:

- Remove "Feature command center".
- Remove "Demo workflow lanes".
- Remove project-explanation copy.

Add:

- Better segmented marketplace modes: Buy, Rent, Swap.
- A refined trust strip, but phrased as marketplace trust, not project architecture.
- Seller CTA as a small contextual block near marketplace, not a huge feature card grid.

### 2. Listing Detail

Purpose: inspect one item and choose the next action.

Required sections:

- Image gallery.
- Title, price, condition, size, seller trust.
- Available actions: Buy, Make offer, Rent, Propose swap, Try-on, Message seller, Save.
- Seller storefront summary.
- Condition/proof photos.
- Similar or more from seller.

This should become the main hub for item-specific actions.

### 3. Try-on Studio

Purpose: visual fit preview.

Structure:

- Left: item picker/search from marketplace.
- Center: garment photo, body photo, generated result.
- Right: saved photos, recent results, selected listing actions.

Tone:

- Product tool, not demo explanation.
- Keep result provider badges small and operational.

### 4. Rental Page

Purpose: date-based rental checkout.

Structure:

- Item summary.
- Date selector.
- Price breakdown: days, rent, deposit, total.
- Delivery/meetup requirements.
- Return proof guidance.

Need a clearer route from browse/rent filters into this page.

### 5. Swap Page

Purpose: propose and manage swaps.

Structure:

- Browse swap-eligible items.
- Select target listing.
- Select your offered listing.
- Show value gap and deposits.
- Proposal state cards.

Avoid mixing swap browsing with unrelated listing discovery.

### 6. Offers Page

Purpose: negotiation inbox.

Structure:

- Tabs: Incoming, Sent, Accepted, Expired.
- Offer cards with item image, offer/counter amount, action buttons.
- Accepted offer should clearly continue to checkout.

This page should feel like a transaction inbox.

### 7. Orders / Vault

Purpose: active transaction tracking and escrow ledger.

Split visually into:

- Active orders.
- Escrow holds.
- Refund/release history.
- Disputes needing action.

Current "Vault" name can stay, but page copy should explain less and show more transaction state.

### 8. Seller Dashboard

Purpose: seller operations.

Structure:

- Listing performance.
- Active listings.
- Offers to respond to.
- Orders to fulfill.
- Rental returns.
- Create listing CTA.

This should be the seller's daily workspace.

### 9. Profile / Storefront

Profile purpose:

- Private account settings.
- Saved photos for try-on.
- Delivery address.
- Style preferences.

Storefront purpose:

- Public seller page.
- Trust score.
- Vouches.
- Active listings.
- Completed impact.

Do not mix public storefront logic into private profile layout.

### 10. Admin

Purpose: operational review.

Structure:

- Overview.
- Disputes.
- Users/trust.
- Listings/moderation.
- Meetups/no-shows.
- Transactions/refunds.

Admin UI can be denser, but should still look like an internal tool, not a classroom checklist.

## Implementation Order

### Phase 1: Undo Showcase Feel

Files:

- `client/src/pages/Home.jsx`
- `client/src/styles/app.css`
- `client/src/components/Navbar.jsx`

Tasks:

- Remove feature command center.
- Remove demo workflow lanes.
- Replace with marketplace sections only.
- Keep clear entry points through nav and contextual CTAs.

Acceptance:

- Homepage looks like a real marketplace homepage.
- No visible "demo", "workflow lanes", or "feature command center" language.

### Phase 2: Listing Detail as Action Hub

Files:

- `client/src/pages/ListingDetail.jsx`
- `client/src/components/ListingCard.jsx`
- `client/src/components/TryOnModal.jsx`

Tasks:

- Make item actions clear and grouped.
- Add stronger seller/trust panel.
- Improve proof photo presentation.

Acceptance:

- A user can understand every action for a listing without hunting through other pages.

### Phase 3: Try-on Studio Real Product Tool

Files:

- `client/src/pages/TryOnStudio.jsx`
- `client/src/styles/app.css`

Tasks:

- Remove explanatory demo copy.
- Make it a clean studio interface.
- Keep item picker, photo picker, result, feedback, and continue-to-listing actions.

Acceptance:

- Try-on feels like a useful fashion tool, not a test panel.

### Phase 4: Transaction Pages

Files:

- `client/src/pages/OrderTracking.jsx`
- `client/src/pages/VaultPage.jsx`
- `client/src/components/DisputePanel.jsx`
- `client/src/components/EscrowStatus.jsx`

Tasks:

- Orders and vault should clearly separate active status, escrow, delivery/meetup, dispute, and refund states.

Acceptance:

- Buyer/seller can see what they must do next.

### Phase 5: Seller and Admin Workspaces

Files:

- `client/src/pages/SellerDashboard.jsx`
- `client/src/pages/AdminPanel.jsx`

Tasks:

- Seller page becomes operations-focused.
- Admin page becomes review/moderation-focused.

Acceptance:

- These pages feel like working dashboards, not feature lists.

## Visual QA Standard

For each page:

- Desktop screenshot at `1440px` width.
- Check no text clipping, awkward wrapping, or oversized empty panels.
- Verify primary buttons route to real pages/actions.
- Run `npm.cmd run build --workspace client`.
- Run `npm.cmd test --workspace server` after any shared workflow changes.

