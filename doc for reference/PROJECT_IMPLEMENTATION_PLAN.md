# ThriftLoop Implementation Plan

This document is the execution plan for building the ThriftLoop project from the files in `doc for reference/`.
It uses `doc for reference/PROJECT_RULES.md` as the build rules and the eight numbered docs as the feature source.

The goal is to build the real product, not a demo shell: a usable thrift marketplace with authentication, listings, buy/sell escrow simulation, QR meetup confirmation, chat, swap, rental, virtual try-on, disputes, admin tools, notifications, and seeded demo data.

---

## 1. Source Documents

Use these documents as the reference material:

- `doc for reference/PROJECT_RULES.md`
- `doc for reference/DOC_1_Project_Setup_Architecture.md`
- `doc for reference/DOC_2_Database_Schema_Seed.md`
- `doc for reference/DOC_3_Auth_User_Module.md`
- `doc for reference/DOC_4_Listings_Module.md`
- `doc for reference/DOC_5_BuySell_Escrow_Meetup.md`
- `doc for reference/DOC_6_Chat_Swap.md`
- `doc for reference/DOC_7_TryOn_Rental_Dispute.md`
- `doc for reference/DOC_8_Admin_Notifications_FinalAssembly.md`
- `doc for reference/Untitled.txt`

The numbered docs define the feature plan. This implementation plan resolves conflicts, fixes build risks, and defines the final order of work.

---

## 2. Non-Negotiable Build Rules

These come from `PROJECT_RULES.md` and must guide every implementation choice.

- Build real end-to-end flows, not UI-only placeholders.
- Keep React, Node, and Supabase responsibilities clearly separated.
- Put business rules in the backend, not in React components.
- Validate request input on the backend even when the frontend validates too.
- Keep route handlers thin once logic starts to grow.
- Use Supabase as real persistence with foreign keys, constraints, RLS, indexes, and migrations.
- Avoid fake complexity, broad utility dumping grounds, and speculative abstractions.
- Do not leak raw database errors to clients.
- Keep payload shapes stable between frontend and backend.
- Add loading, empty, error, and success states for user-facing flows.
- Mark deferred work explicitly instead of pretending it is complete.
- Keep setup documentation accurate and runnable by another engineer.

---

## 3. Final Product Scope

### 3.1 Core Marketplace

- User registration, login, logout, profile editing, avatar upload.
- Saved user photos for virtual try-on.
- Seller storefront with trust score, vouches, public profile, active listings.
- Listing CRUD with minimum 3 photos: front, back, defect/detail.
- Listing photo guidelines.
- Search, filters, sorting, trending, recently viewed.
- Wishlist and save count.
- Seller dashboard with listing stats and revenue summary.

### 3.2 Transactions

- Buy flow with Razorpay sandbox payment.
- Internal escrow simulation using transaction state.
- Seller-selected delivery type: meetup or delivery.
- QR-based meetup confirmation.
- Fifteen-minute grace window and no-show flow.
- Delivery tracking integration through Shiprocket where credentials are available.
- Twenty-four-hour return/dispute window before final release.

### 3.3 Real-Time and Social Features

- Supabase Realtime chat.
- Message history in Postgres.
- Typing indicator through Supabase Presence.
- Read receipts.
- Notifications with realtime unread badge.

### 3.4 Swap and Rental

- Swap proposal flow.
- Value gap calculation.
- Per-party deposit/payment tracking.
- Swap acceptance, cancellation, and completion.
- Rental booking with rent amount and deposit.
- Rental return, owner review, deposit deduction, and dispute escalation.

### 3.5 Virtual Try-On

- Per-listing "Try This On" modal.
- Listing image is automatically used as clothing image.
- User can choose a saved try-on photo or upload a new one.
- Backend calls the provided virtual try-on API.
- API accepts two images and returns an image.
- Result is stored in Supabase Storage.
- User can download result and submit fit feedback.

### 3.6 Admin and Demo Readiness

- Admin stats dashboard.
- Admin user listing and trust/verified controls.
- Admin disputes queue with side-by-side evidence.
- Admin no-show review.
- Seed data that makes all major features demonstrable.

---

## 4. Corrected Technical Stack

### 4.1 Frontend

Use Vite, not Create React App.

Reason: Create React App is deprecated for new React apps. Vite is simpler, current, and works well for this project.

Frontend stack:

- React
- Vite
- React Router
- Tailwind CSS
- Axios
- `@supabase/supabase-js`
- `react-hot-toast`
- QR rendering library
- QR scanner library only if camera scanning is implemented

Do not leave Tailwind class names in components without installing and configuring Tailwind.

### 4.2 Backend

Backend stack:

- Node.js
- Express
- Supabase JS SDK
- Razorpay SDK
- Axios
- FormData where needed for API calls
- Helmet, CORS, Morgan, Compression
- Central error handler

Use backend routes for business logic and sensitive operations.

### 4.3 Database and Storage

Supabase provides:

- Postgres
- Auth
- Storage
- Realtime
- RLS

Use migration files in the repo instead of relying only on copy-pasted SQL editor steps.

### 4.4 External Services

- Razorpay sandbox for payment collection and payment verification.
- Shiprocket API for shipment creation and tracking.
- Virtual try-on API provided by the user.

Important: Razorpay escrow is an internal simulation. Real Razorpay escrow/refund settlement is not implemented unless explicitly added later.

---

## 5. Required Fixes Before Coding

The numbered docs are strong, but these items must be corrected during implementation.

### 5.1 Project Setup

- Replace `npx create-react-app client` with Vite setup.
- Add Tailwind setup because the UI snippets use Tailwind classes.
- Add a real `client/package.json` and `server/package.json`.
- Do not install Node built-in modules such as `crypto` from npm.
- Avoid global `nodemon` requirement; use local dev dependency.

### 5.2 Auth and Users

Final decision: backend-driven email/password registration.

Implementation rule:

- `POST /api/auth/register` creates the Supabase auth user using service role.
- Backend creates the matching `public.users` row.
- Backend signs the user in and returns the session.
- Frontend calls `supabase.auth.setSession()` with the returned tokens.
- Do not also add a profile trigger unless the register flow is changed to client-side Supabase signup.

Database fix:

- `public.users.id` must reference `auth.users(id) on delete cascade`.

Seed fix:

- Seed users must be created in Supabase Auth first, then inserted into `public.users`.
- Seeded demo credentials must be documented.

### 5.3 Route Order

Specific routes must always come before dynamic `/:id` routes.

Fix these:

- In listings, put `/me/all` before `/:id`.
- In dispute, put `/admin/all` and `/me` before `/:id`.
- In rental, keep `/me` before `/:id`.
- In offers, keep `/me` before `/:id/...`.

### 5.4 RLS Completeness

Add missing RLS policies for tables that are written by authenticated users through Supabase or read through Realtime:

- `conversations`
- `offers`
- `tryon_results`
- `notifications`
- `vouches`
- `sustainability_log`
- `rentals`
- `swaps`
- `meetups`
- `disputes`

The backend service role can bypass RLS, but Realtime and direct client reads need explicit safe policies.

### 5.5 Escrow State Model

Do not release escrow immediately on meetup/delivery if a return window exists.

Use this transaction state sequence:

```text
pending
payment_created
escrow_held
handoff_confirmed
return_window_open
completed
disputed
cancelled
refunded
```

Use this escrow state sequence:

```text
pending
held
release_pending
released
refunded
partial_release
```

After meetup QR scan or delivery confirmation:

- Set transaction status to `return_window_open`.
- Set escrow status to `release_pending`.
- Set `return_window_end`.
- Release only after the window expires and no dispute exists.

For demo convenience, add an admin/manual endpoint to complete expired return windows.

### 5.6 Meetup Timer

Do not trust `filed_by_role` from the client.

Backend must derive no-show role from `req.user.id`:

- If requester is buyer, no-show claim is against seller.
- If requester is seller, no-show claim is against buyer.

Grace timer must be reliable:

- Store scheduled time.
- When any party loads meetup status after scheduled time, backend can activate the grace timer if it has not started.
- Also allow a scheduled/background job later, but do not require it for the demo.

### 5.7 Swap Payments

The docs currently mark swap escrow held after one payment. That is not enough.

Add payment tracking fields or a child table:

```text
swap_payments
- id
- swap_id
- user_id
- amount_due
- amount_paid
- razorpay_order_id
- razorpay_payment_id
- status
- created_at
```

Swap status becomes `escrow_held` only after both required payments are confirmed.

### 5.8 Try-On API

The implementation must match the actual API contract:

- Input: clothing image and user image.
- Output: generated image.

Do not assume the API returns a permanent public URL.

Backend should support:

- Binary image response.
- Base64 image response.
- URL response, if the API happens to return one.

The backend must persist the result into Supabase Storage and store the path plus a signed URL strategy.

### 5.9 Storage Paths

Do not store only long-lived signed URLs for private files.

Store both:

- `storage_path`
- derived signed URL when needed

Apply this to:

- user try-on photos
- try-on results
- dispute evidence

Public listing images can store public URLs.

### 5.10 UI and Design

The existing snippets are functional but visually generic. Build a proper product UI.

Design direction:

- Name: ThriftLoop
- Feel: modern marketplace, clean, fashion-focused, trustworthy.
- Avoid a marketing landing page as the main screen.
- First screen should be the actual marketplace.
- Use a restrained palette, not only green.
- Use cards only for repeated items, modals, and dashboard panels.
- Keep dashboards dense and scannable.
- Use responsive grids and stable card dimensions.
- Use loading skeletons, empty states, error states, and confirmation states.

Suggested palette:

- Ink: `#151515`
- Surface: `#ffffff`
- Soft surface: `#f6f3ee`
- Border: `#e7e1d8`
- Primary: `#2f6f5e`
- Secondary: `#d88c4a`
- Accent: `#4f6f9f`
- Danger: `#c2413a`

Use product photos as the main visual asset. Seed listings should use believable clothing images.

---

## 6. Final Repository Structure

Target structure:

```text
thriftloop/
  client/
    public/
    src/
      components/
      context/
      hooks/
      lib/
      pages/
      styles/
      utils/
      App.jsx
      main.jsx
    index.html
    package.json
    tailwind.config.js
    vite.config.js

  server/
    controllers/
    middleware/
    routes/
    services/
    utils/
    validators/
    index.js
    package.json

  supabase/
    migrations/
    seed/

  doc for reference/
  PROJECT_IMPLEMENTATION_PLAN.md
  README.md
  .gitignore
```

Keep feature code vertical where practical. Avoid broad shared helpers until duplication is real.

---

## 7. Build Phases

### Phase 0: Project Bootstrap

Goal: create a runnable empty app and server.

Tasks:

- Initialize root `.gitignore`.
- Create Vite React app in `client`.
- Configure Tailwind CSS.
- Create Express app in `server`.
- Add local scripts:
  - root `dev` script if using concurrently
  - `client` dev/build scripts
  - `server` dev/start scripts
- Add `.env.example` files.
- Add health check endpoint.
- Add frontend API client and Supabase client.

Acceptance criteria:

- `client` starts locally.
- `server` starts locally.
- `/health` returns JSON.
- Frontend can read API base URL from env.

### Phase 1: Database and Storage Foundation

Goal: create a stable database before building features on top of it.

Tasks:

- Create migration files under `supabase/migrations`.
- Create tables with constraints and indexes.
- Use corrected `public.users` schema with FK to `auth.users`.
- Add missing fields required by corrected flows:
  - transaction return window state
  - storage paths for private assets
  - swap payment tracking
  - delivery tracking fields if needed
- Add RLS policies.
- Create storage buckets:
  - `listing-images` public
  - `user-avatars` public
  - `user-photos` private
  - `tryon-results` private
  - `dispute-evidence` private
- Add RPCs:
  - increment listing views
  - optional admin/release expired return windows function

Acceptance criteria:

- Migrations can be applied from a clean Supabase project.
- Tables have required constraints.
- RLS is enabled and intentional.
- Storage bucket plan is documented.

### Phase 2: Backend Foundation

Goal: create backend patterns before feature work.

Tasks:

- Supabase service client.
- Auth guard.
- Admin guard.
- Request validation helpers.
- Central error handler.
- Stable response shape:

```json
{
  "data": {},
  "error": null
}
```

or for errors:

```json
{
  "data": null,
  "error": {
    "message": "Readable message",
    "code": "OPTIONAL_CODE"
  }
}
```

- Keep route handlers thin where logic grows.

Acceptance criteria:

- Protected route rejects missing/invalid token.
- Admin route rejects non-admin.
- Errors do not expose raw database internals.

### Phase 3: Frontend Design System

Goal: make the app look like a real marketplace before feature screens multiply.

Tasks:

- Define base CSS, Tailwind theme, typography, buttons, inputs, badges, tabs, modals.
- Build layout shell:
  - Navbar
  - mobile nav behavior
  - page container
  - toast placement
- Build core reusable components:
  - `Button`
  - `Input`
  - `Select`
  - `Modal`
  - `Badge`
  - `ListingCard`
  - `EmptyState`
  - `Skeleton`
  - `ErrorState`

Acceptance criteria:

- The home page shell is visually coherent on desktop and mobile.
- Components do not rely on random one-off styling.
- Text does not overflow buttons/cards.

### Phase 4: Auth and User Module

Reference: `DOC_3_Auth_User_Module.md`.

Tasks:

- Backend:
  - register
  - login if needed
  - logout/session handling
  - get current profile
  - update profile
  - upload avatar
  - user photos for try-on
  - storefront route
  - vouch route
  - trust score utility
- Frontend:
  - login
  - register
  - auth context
  - protected routes
  - profile page
  - try-on photo manager
  - storefront page
  - style quiz

Corrections:

- After backend registration returns session, call `supabase.auth.setSession()` on the client.
- Do not rely on a nonexistent auth trigger.
- Store private file paths, not only signed URLs.

Acceptance criteria:

- A new user can register and remains logged in.
- Profile row is created exactly once.
- User can update profile.
- User can upload/delete saved try-on photos.
- Public storefront loads seller profile and active listings.

### Phase 5: Listings Module

Reference: `DOC_4_Listings_Module.md`.

Tasks:

- Backend:
  - upload listing images
  - create listing
  - update listing
  - delete/delist listing
  - get listings with search/filter/sort/pagination
  - get listing detail
  - increment views
  - trending
  - wishlist
  - seller analytics
  - price suggestion
- Frontend:
  - marketplace home
  - search and filters
  - listing detail
  - create listing
  - listing card
  - condition badge
  - recently viewed via localStorage
  - seller dashboard

Corrections:

- Fix route order: `/me/all` must come before `/:id`.
- Enforce minimum 3 images on backend.
- Use real upload flow before listing creation.
- The condition "AI suggestion" should be named "condition suggestion" unless a real model/API is used.

Acceptance criteria:

- A seller can create a listing with required photos.
- Buyers can browse, search, filter, and sort.
- Listing detail supports wishlist and recently viewed.
- Seller dashboard shows useful stats.

### Phase 6: Buy/Sell, Escrow Simulation, Meetup, Delivery

Reference: `DOC_5_BuySell_Escrow_Meetup.md`.

Tasks:

- Backend:
  - create transaction
  - create Razorpay order
  - verify Razorpay payment
  - set delivery type
  - create meetup
  - QR generation and verification
  - grace timer activation
  - no-show filing
  - delivery shipment creation
  - delivery tracking
  - return window completion
  - sustainability logging
- Frontend:
  - checkout initiation from listing detail
  - Razorpay hook
  - order tracking page
  - escrow status component
  - QR display
  - QR scan/manual demo input
  - meetup timer

Corrections:

- Treat Razorpay escrow as simulated state.
- Do not release escrow until return window ends.
- Derive no-show role server-side.
- Add manual/demo path for QR confirmation if camera scanning is not installed.

Acceptance criteria:

- Buyer can initiate purchase and pay through Razorpay sandbox.
- Seller can schedule meetup or choose delivery.
- Meetup QR confirmation opens return window.
- No-show flow works after grace period.
- Admin/manual completion can release expired return windows.

### Phase 7: Real-Time Chat

Reference: `DOC_6_Chat_Swap.md`.

Tasks:

- Backend:
  - create/get conversation
  - list conversations
  - send message
  - get messages
  - mark read
- Frontend:
  - chat page
  - embedded listing chat entry
  - message subscription
  - typing presence
  - unread counts

Corrections:

- Add RLS for `conversations`.
- Ensure message insert verifies sender is a participant.
- Keep message content constrained and sanitized.

Acceptance criteria:

- Buyer can start conversation from listing.
- Both users see messages in realtime.
- Messages persist and reload.
- Read status updates.

### Phase 8: Swap Engine

Reference: `DOC_6_Chat_Swap.md`.

Tasks:

- Backend:
  - browse swap opportunities
  - propose swap
  - accept/reject swap
  - create per-party swap payment records
  - verify payment for each party
  - reserve both listings after both payments
  - create swap transaction and meetup
  - cancel swap
- Frontend:
  - swap browse
  - propose swap flow
  - my swaps
  - swap card/status display
  - payment prompts

Corrections:

- Do not mark swap as escrow held after only one payment.
- Track user A and user B payment state separately.

Acceptance criteria:

- User can propose a swap with one of their active swap listings.
- Recipient can accept.
- Payment state is clear for both parties.
- Both listings reserve only when required payments are complete.

### Phase 9: Virtual Try-On

Reference: `DOC_7_TryOn_Rental_Dispute.md`.

Tasks:

- Backend:
  - resolve listing clothing image
  - resolve saved or uploaded user photo
  - call virtual try-on API with two images
  - support binary/base64/url response
  - store result in Supabase Storage
  - cache by user, listing, and user photo path
  - fit feedback endpoint
  - try-on history
- Frontend:
  - per-listing try-on modal
  - saved photo picker
  - upload new photo
  - loading/progress state
  - result display
  - download result
  - fit feedback controls

Corrections:

- Match the real API contract when keys/docs are available.
- Do not assume the result URL is permanent.
- Keep user photos private.

Acceptance criteria:

- User can try on an item from listing detail.
- Result persists and can be downloaded.
- Repeating the same listing/photo uses cached result.
- Fit feedback is saved.

### Phase 10: Rental Flow

Reference: `DOC_7_TryOn_Rental_Dispute.md`.

Tasks:

- Backend:
  - book rental
  - create rental payment order
  - confirm rental payment
  - get my rentals
  - get rental detail
  - submit return photos
  - owner/admin process return
  - deposit deduction logic
- Frontend:
  - rental page
  - date picker or date inputs
  - price breakdown
  - rental payment
  - rental status display
  - return photo upload

Corrections:

- Validate date overlap for active rentals.
- Keep listing `rented` only for confirmed rental period.
- Owner can process return; admin can override when disputed.

Acceptance criteria:

- User can rent eligible item.
- Payment holds rent plus deposit.
- Return process records photos.
- Deposit release/deduction updates transaction and listing.

### Phase 11: Disputes

Reference: `DOC_7_TryOn_Rental_Dispute.md` and `DOC_8_Admin_Notifications_FinalAssembly.md`.

Tasks:

- Backend:
  - file dispute
  - upload evidence
  - get my disputes
  - get admin disputes
  - resolve dispute
  - update transaction escrow state
  - notify parties
- Frontend:
  - dispute panel/component
  - evidence upload
  - admin dispute queue
  - side-by-side evidence comparison
  - status labels

Corrections:

- Fix route order: `/admin/all` before `/:id`.
- Use `adminGuard` for admin dispute routes.
- Use `dispute-evidence` bucket, not listing image upload.
- Store evidence paths and generated signed URLs.

Acceptance criteria:

- Party can file dispute during valid return window.
- Other party can upload evidence.
- Admin can resolve with buyer wins, seller wins, partial refund, or no action.
- Transaction state reflects admin decision.

### Phase 12: Admin, Notifications, Offers, Sustainability

Reference: `DOC_8_Admin_Notifications_FinalAssembly.md`.

Tasks:

- Backend:
  - admin stats
  - admin users
  - trust score override/recalculate
  - admin listings
  - force delist
  - no-show flags
  - offers routes
  - notifications routes
  - sustainability summary
- Frontend:
  - admin panel
  - notification context
  - notification dropdown
  - navbar
  - offer UI from listing detail
  - sustainability score component

Corrections:

- Offers should become a transaction only when accepted and buyer proceeds to payment.
- Do not reserve listing just because an offer is accepted unless the buyer starts checkout.
- Notification reads/updates must be scoped to the current user.

Acceptance criteria:

- Admin panel works for seeded admin.
- Notifications arrive in realtime.
- User can make/counter/accept/decline offers.
- Sustainability impact appears after completed transactions.

### Phase 13: Seed Data and Demo Accounts

Goal: make the app feel alive for review/demo.

Seed targets:

- 50 auth users and matching profiles.
- 1 admin user with documented credentials.
- 200 listings.
- 80 transactions across pending, escrow, return window, completed, disputed.
- 150 messages.
- 100 wishlist entries.
- 30 swap records with mixed statuses.
- 20 rentals with mixed statuses.
- 10 disputes with evidence.
- Several notifications per demo user.
- Several try-on results if static sample images are available.

Seed requirements:

- Use stable demo credentials.
- Use realistic listing photos.
- Avoid relying on production assumptions.
- Do not seed impossible states.

Acceptance criteria:

- Fresh setup can run one seed command.
- Demo admin can log in.
- Demo buyer and seller can log in.
- Home, admin, chat, disputes, rentals, and transactions show real-looking data.

### Phase 14: Final Polish and Verification

Tasks:

- Add README with setup steps.
- Add `.env.example`.
- Verify frontend routes.
- Verify backend routes.
- Verify Supabase setup instructions.
- Verify mobile layout.
- Verify all demo flows:
  - register/login
  - create listing
  - browse/filter
  - wishlist
  - buy/pay/order tracking
  - meetup QR
  - chat
  - swap
  - try-on
  - rental
  - dispute
  - admin resolution
  - notifications

Acceptance criteria:

- App starts from documented commands.
- No known route ordering bugs.
- No obvious broken imports.
- Core flows persist data.
- UI has loading, empty, and error states.
- Known deferred items are documented.

---

## 8. API Planning Rules

Use stable REST routes. Keep response shapes predictable.

Recommended route groups:

```text
/api/auth
/api/user-photos
/api/storefront
/api/vouches
/api/listings
/api/uploads
/api/wishlist
/api/analytics
/api/transactions
/api/meetup
/api/delivery
/api/chat
/api/swap
/api/tryon
/api/rental
/api/dispute
/api/notifications
/api/offers
/api/admin
```

Route rules:

- List/query routes before `/:id`.
- Admin routes should use `adminGuard`.
- Mutations validate ownership and current state.
- Avoid frontend-only role checks.
- Use backend-generated status transitions.

---

## 9. Database Planning Rules

Use relational modeling for domain data.

Important constraints:

- Users must map to Supabase Auth users.
- Listing seller must exist.
- Transaction parties must exist.
- Transaction listing must exist.
- Swap/rental/dispute rows must reference transactions where applicable.
- Status columns must use checks or enums.
- Money fields must use numeric values.
- Arrays are acceptable for simple image URL lists, but private assets should have storage paths.

Important indexes:

- Listing search/filter fields.
- Listing seller/status/created_at.
- Transaction buyer/seller/status.
- Message conversation/created_at.
- Notification user/read.
- Dispute status/transaction.
- Rental renter/owner/status.
- Swap users/status.

---

## 10. Frontend Planning Rules

Build actual app screens, not a landing page.

Page order:

- Home marketplace.
- Listing detail.
- Create listing.
- Auth pages.
- Profile.
- Storefront.
- Chat.
- Order tracking.
- Swap.
- Rental.
- Seller dashboard.
- Admin.

Component rules:

- Use icons or compact symbols for repeated controls where appropriate.
- Keep listing cards stable in size.
- Avoid nested cards.
- Do not put feature explanation text inside the app unless it helps the user complete a flow.
- Keep admin views dense and scannable.
- Make mobile layouts first-class.

State rules:

- Keep state local unless shared.
- Auth and notifications use context.
- Avoid global state for everything.
- Use explicit loading/error/empty states.

---

## 11. Testing and Verification Plan

Use focused tests where risk is highest.

Backend test targets:

- auth guard
- admin guard
- listing validation
- transaction state transitions
- meetup no-show role derivation
- swap payment completion rules
- dispute filing window
- try-on response handling helper

Frontend verification targets:

- auth redirects
- create listing validation
- listing search/filter
- try-on modal states
- order tracking states
- admin dispute resolution states

Manual end-to-end demo checks:

- New user registration.
- Seller creates listing.
- Buyer purchases listing.
- Seller schedules meetup.
- Buyer confirms QR.
- Buyer files dispute within return window.
- Admin resolves dispute.
- Notification appears.

---

## 12. Deferred or Optional Items

These should not block the first working build:

- Real Razorpay escrow/refund settlement.
- Real push notifications outside the web app.
- Fully automated background job scheduler.
- Camera QR scanning if manual QR input is enough for demo.
- Advanced image condition grading unless a real API is available.
- B2B dashboard.
- Video condition proof.

Document any deferred work in the README if it remains deferred at delivery time.

---

## 13. Build Readiness Checklist

Before implementation starts:

- Supabase project URL and keys are available.
- Supabase service role key is available for backend only.
- Razorpay sandbox keys are available or feature is run in mocked sandbox mode.
- Shiprocket credentials are available or delivery feature is run in mocked mode.
- Virtual try-on API key and exact request/response format are available.
- Decision accepted: Vite instead of Create React App.
- Decision accepted: backend-driven auth registration.
- Decision accepted: escrow is simulated internal state.

Before marking complete:

- App runs from documented commands.
- Seed command works.
- Demo accounts work.
- Core flows persist to Supabase.
- Admin can review disputes and no-shows.
- UI is responsive.
- README, env examples, and migration instructions match the actual app.

---

## 14. Implementation Order Summary

Use this exact order during build:

1. Bootstrap Vite client and Express server.
2. Add Tailwind and shared frontend UI basics.
3. Add Supabase migrations and storage plan.
4. Add backend foundation: auth guard, admin guard, errors, validation.
5. Build auth and profiles.
6. Build listings and image uploads.
7. Build home, listing detail, create listing, storefront.
8. Build wishlist, recently viewed, seller dashboard.
9. Build transaction payment and order tracking.
10. Build meetup QR and grace timer.
11. Build chat and realtime notifications.
12. Build swap with corrected per-party payments.
13. Build try-on with real API response handling.
14. Build rentals.
15. Build disputes.
16. Build admin panel.
17. Build offers and sustainability.
18. Build seed data and demo accounts.
19. Polish UI, mobile, error states.
20. Verify all demo flows and update README.

This sequence keeps the schema stable before business flows are built and prevents UI screens from being completed without backend and database support.
