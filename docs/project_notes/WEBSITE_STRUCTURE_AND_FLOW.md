# ThriftLoop Website Structure and Flow

This document defines how the website should look, how pages should be distributed, and how users should move through the product. Use this file as the editable reference before redesigning each page.

## Product Feel

ThriftLoop should feel like a real premium thrift marketplace, not a project demo page.

Visual direction:

- Clean marketplace layout with strong product images.
- Deep green, charcoal, white, soft grey, and warm coral accents.
- Spacious desktop layouts with fewer competing sections per page.
- Rounded corners should stay restrained, around `8px`.
- Cards should be used for listings, order rows, modals, and focused tools only.
- Avoid huge feature grids on the homepage.
- Avoid visible text like "demo", "project", "workflow lanes", or "feature command center".
- Explain features through page design and actions, not classroom-style copy.

## Main Navigation

Primary nav should stay simple:

```text
ThriftLoop
Browse | Rent | Swap | Try-on | Saved | Offers | Orders | Sell | Admin
```

Notes:

- `Try-on`, `Saved`, `Offers`, `Orders`, and `Sell` require login.
- `Admin` appears only for admin users.
- The header should not contain every sub-feature.
- Most feature actions should appear inside the correct page or listing detail page.

## Page Tree

```text
/
  Browse marketplace homepage

/listing/:id
  Listing detail
  Main action hub for one item

/storefront/:id
  Public seller storefront

/login
  Login with email/password and Google OAuth

/register
  Create account

/auth/callback
  Supabase OAuth callback

/try-on
  Virtual try-on studio

/swap
  Swap marketplace and proposal flow

/wishlist
  Saved listings

/offers
  Offer negotiation inbox

/vault
  Orders and escrow ledger

/order/:id
  Single order tracking page

/rental/:id
  Rental booking page for one listing

/create-listing
  Seller listing creation

/dashboard
  Seller dashboard

/profile
  Private user profile and settings

/style-quiz
  Onboarding style preferences

/chat/:id
  Listing conversation

/admin
  Admin operations panel
```

## Homepage Structure

Purpose: browsing and discovery only.

The homepage should not try to show every feature. It should help users find listings quickly.

Recommended structure:

```text
Hero
  Large fashion image composition
  Short headline
  Search / browse CTA
  Sell CTA as secondary

Marketplace Controls
  Buy / Rent / Swap tabs
  Search and filters
  Category row

Trending or Recently Viewed
  Optional, only if data exists

Listing Grid
  Main product grid

Trust Strip
  Small section near bottom
  Escrow, proof photos, return window
```

Remove from homepage:

- Large feature command grids.
- Demo workflow explanations.
- Admin/dispute explanations.
- Too many CTAs for every module.
- Long sustainability/impact section unless it is visually lightweight.

## Listing Detail Page

Purpose: decide what to do with one item.

This should be the main action hub.

Structure:

```text
Image Gallery
  Front photo
  Back photo
  Defect/proof photo

Item Summary
  Title
  Price
  Size
  Condition
  Category
  Location
  Available modes: Buy, Rent, Swap

Primary Actions
  Buy now
  Make offer
  Rent
  Propose swap
  Try on
  Message seller
  Save

Seller Trust Panel
  Seller name
  Trust score
  Verified status
  Storefront link
  Vouches

Condition and Proof
  Condition grade
  AI suggestion
  Proof photos
  Defect notes

More from Seller
  Other active listings
```

## Try-On Studio

Purpose: preview fit before taking action.

Structure:

```text
Studio Header
  Try-on title
  Saved photos count
  Recent try-ons count

Main Studio Workspace
  Left: item picker
  Center: garment photo, user photo, result
  Right: saved photos and recent results

Actions
  Upload photo
  Generate try-on
  Download result
  Fit feedback
  Continue to listing
```

Important:

- This page should feel like a real fashion tool.
- Do not make it look like a testing panel.
- Keep provider/mock labels subtle.

## Rent Flow

Entry points:

```text
Browse -> Rent tab -> Listing Detail -> Rent action -> /rental/:id
```

Rental page structure:

```text
Item Summary
Date Range
Price Breakdown
  Daily rent
  Number of days
  Deposit
  Total
Delivery or meetup details
Book and pay
Return proof guidance
```

The rent feature should not be fully explained on the homepage. It belongs in listing detail and rental booking.

## Swap Flow

Entry points:

```text
Browse -> Swap tab -> Listing Detail -> Propose swap
/swap -> choose target item -> choose your item -> submit proposal
```

Swap page structure:

```text
Swap-eligible marketplace
Target item
Your offered item
Value gap calculation
Deposit calculation
Proposal status
```

## Offer Flow

Entry points:

```text
Listing Detail -> Make offer
Offers nav -> /offers
```

Offers page structure:

```text
Tabs
  Incoming
  Sent
  Accepted
  Expired

Offer Cards
  Listing image
  Offer amount
  Counter amount
  Status
  Accept / Counter / Decline / Checkout
```

This should feel like a negotiation inbox.

## Orders and Vault Flow

Entry points:

```text
Buy / rent / accepted offer -> /order/:id
Orders nav -> /vault
```

`/order/:id` structure:

```text
Order status timeline
Item summary
Escrow status
Payment action
Delivery or meetup action
QR handoff
Return window
Dispute action
Notifications and next step
```

`/vault` structure:

```text
Active orders
Escrow holds
Pending seller releases
Refund history
Partial outcomes
Disputes needing action
```

The label in nav should be `Orders`, even if the route remains `/vault`.

## Seller Flow

Entry points:

```text
Sell nav -> /dashboard
List item button -> /create-listing
```

Seller dashboard structure:

```text
Overview metrics
Active listings
Offers to respond to
Orders to fulfill
Rental returns
Performance analytics
Create listing CTA
```

Create listing structure:

```text
Basic details
Photos
Condition proof
Buy / rent / swap availability
Pricing
Rental price and deposit if rental enabled
Publish
```

## Profile and Storefront

Private profile:

```text
/profile
  Personal details
  Delivery address
  Style preferences
  Saved try-on photos
  Account settings
```

Public storefront:

```text
/storefront/:id
  Seller identity
  Trust score
  Verified badge
  Vouches
  Active listings
  Sustainability impact
```

Keep private profile and public storefront visually different.

## Admin Flow

Admin is an internal operations page, not part of the customer shopping flow.

Admin page structure:

```text
Overview
Disputes
Users and trust
Listings moderation
Meetups and no-shows
Transactions and refunds
```

Admin can be denser than the marketplace UI, but it should still look polished.

## Redesign Order

Recommended order:

```text
1. Homepage / Browse
2. Listing Detail
3. Try-on Studio
4. Rental Booking
5. Swap Page
6. Offers Page
7. Orders and Vault
8. Seller Dashboard
9. Profile and Storefront
10. Admin Panel
```

## Current Problem to Fix First

The homepage feels clustered because it mixes:

- Marketplace browsing.
- Try-on promotion.
- Rental promotion.
- Swap promotion.
- Seller onboarding.
- Trust/escrow explanation.
- Impact/sustainability messaging.
- Listing grid.

Fix:

- Homepage should focus on marketplace discovery.
- Move detailed feature flows into their own pages.
- Listing detail should become the place where item actions branch out.
- Keep only lightweight entry points on home.

