# ThriftLoop Feature Behavior Reference

Source: user-provided feature specification document, consolidated on 2026-05-14.

Use this as the working product contract when implementing or fixing the project. The older docs still matter for schema and phase details, but this file is the clearest reference for how each feature is supposed to behave from a user, API, database, and role perspective.

## Core Role Model

The system has four practical roles:

| Role | Database meaning | How assigned | Main permissions |
| --- | --- | --- | --- |
| Guest | No authenticated session | Anyone visiting without login | Browse, search, view listing detail, view storefronts |
| User as buyer | `users.role = 'user'` | Automatic on registration | Buy, rent, swap, chat, wishlist, try-on, file disputes |
| User as seller | `users.role = 'user'` | Same account, when they list items | Create listings, manage own listings, choose delivery/meetup, process own rental returns |
| Admin | `users.role = 'admin'` | Manually set in DB or seed | Resolve disputes, view admin data, force-delist listings, override trust |

Buyer and seller are not separate account roles. They are contextual transaction sides.

Admin actions must be protected both client-side and server-side. The server-side admin guard is authoritative.

## Auth And User Management

### Registration

Expected behavior:

1. Guest submits name, email, password, and optional locality.
2. Server validates the payload.
3. Supabase Auth user is created.
4. Matching `public.users` profile row is created.
5. If profile insert fails, the auth user must be deleted to avoid a ghost account.
6. User is signed in and redirected to onboarding/style quiz.

Important fields:

- Auth-owned: email, password, JWT/session.
- Profile-owned: name, locality, bio, avatar_url, trust_score, verified, role, style_prefs.
- Auth-derived on API responses: email_verified, auth_provider.

Rules:

- Already-authenticated users should not use login/register pages.
- The app must not manually store JWTs. Supabase client session handling should own that.
- Backend API requests attach `Authorization: Bearer <access_token>`.
- `authGuard` verifies the token with Supabase and loads the profile.
- Email/password registration requires at least 8 password characters in both the frontend and backend.
- Email/password registration stays backend-driven so the server can create the Supabase Auth user and matching public profile atomically.

### Login

Expected behavior:

1. User logs in with email/password or OAuth.
2. Supabase returns a session.
3. Auth context loads the matching `public.users` profile.
4. Profile state drives role checks, navbar, admin route, and protected pages.

OAuth behavior:

- Google OAuth should create or sync `public.users` through a backend profile sync endpoint.
- Magic link should complete through the same callback route.

### Profile

Users can edit:

- name
- locality
- bio
- avatar
- saved try-on photos
- saved delivery address
- style preferences through quiz

Users cannot edit:

- role
- trust_score
- verified/seller trust badge
- email through this project scope

Avatar upload:

1. Client reads image as base64.
2. Server uploads to `user-avatars`.
3. Public avatar URL is saved on `users.avatar_url`.

Try-on photos:

1. User uploads body photo.
2. Server stores it in private `user-photos`.
3. A signed URL is returned for display.

Saved delivery address:

1. User can save receiver name, phone, optional email, full address, city, and pincode on profile.
2. Order delivery forms prefill from the saved profile address when the transaction has no address yet.
3. Transaction-level delivery address is still copied into `transactions.delivery_address` before shipment so old orders remain immutable.

## Listings

Listings are the marketplace item unit. A listing can be available for buy, swap, rental, or any combination.

### Create Listing

Required fields:

- title
- description
- category
- size
- condition
- price
- locality
- available_for
- at least 3 images

Rental-only required fields when `available_for` includes `rental`:

- rental_price_per_day
- rental_deposit

Availability rules:

- `available_for` must contain at least one listing mode.
- Valid modes are `buy`, `swap`, and `rental`.
- Duplicate modes are normalized by the server.
- The create listing UI disables publish when no mode is selected.
- The server rejects empty or unsupported mode arrays on both listing create and edit.
- The database migration adds a check constraint so direct table writes cannot persist empty or unsupported listing modes.

Three-photo rule:

- At least 3 photos are required.
- Intended proof types: front, back, defect/detail.
- Client should prevent publish until 3 uploads exist.
- Server must enforce minimum 3 images.
- The create listing UI presents the first three uploads as explicit proof slots: front view, back view, and defect/detail. Additional photos are optional.

Photo upload flow:

1. Client uploads each photo before listing creation.
2. Server stores it in `listing-images`.
3. Server returns public URL and storage path.
4. Listing creation stores image URLs and paths.

### Condition Grading

Grades:

| Grade | Meaning |
| --- | --- |
| A | Like new, barely worn |
| B | Gently used, minor wear |
| C | Good, visible wear but wearable |
| D | Fair, heavy wear or minor damage |

Expected fields:

- `condition`: seller-selected grade.
- `condition_suggestion` or `condition_ai`: system/AI suggestion.

Current acceptable demo behavior can be rule-based, but the UI should not pretend a true AI call happened unless one is actually configured.

Implemented behavior:

- Listing creation and edit run a conservative rule-based text check over title, description, and tags.
- The check can downgrade the seller-selected grade when defect terms such as stain, pilling, hole, tear, or repair are mentioned.
- The check does not upgrade a seller-selected grade because no visual AI verification is configured.
- Listing cards and listing detail show a `Condition check suggests Grade X` badge only when the suggested grade differs from the seller grade.
- This is deliberately labeled as a condition check, not as AI.

Future provider option:

- A real image-based condition service can replace the rule-based check later if an API key and request/response contract are provided.

### Listing State Machine

| Status | Meaning | Set by | Next states |
| --- | --- | --- | --- |
| active | Visible and purchasable | Creation or relist | reserved, rented, delisted |
| reserved | Held for checkout or accepted offer | Transaction/offer flow | active, sold |
| sold | Completed sale/swap | Completion flow | terminal |
| rented | Currently rented out | Rental payment confirm | active |
| delisted | Removed by seller/admin | Seller/admin | terminal for feed |

Rules:

- Only `active` listings appear in public search/feed.
- `reserved`, `sold`, and `rented` listings must not be purchasable.
- Seller can edit own active listings.
- Editing reserved listings should be blocked unless explicitly allowed.
- Sold/rented locked listings must not be deleted or materially edited.

### Search, Filter, Trending, Recently Viewed

Search/filter must support:

- query text
- category
- size
- condition
- locality
- price min/max
- available_for
- sorting
- pagination

Trending:

- Based on active listings.
- Rank by saves/views.
- Should not include sold/reserved/rented/delisted items.

Recently viewed:

- Stored in browser localStorage.
- Max 10 listing IDs.
- Listing detail page prepends current ID.
- Home page shows these listings in a dedicated row.

Implemented behavior:

- Listing detail saves viewed listing IDs under `thriftloop_recently_viewed`.
- The helper dedupes IDs, moves the current listing to the front, and caps history at 10.
- Home fetches the latest 6 stored IDs and renders them in a horizontal `Recently viewed` row above trending and the main feed.

### Price Suggestion

Expected behavior:

1. Compare historical sold/completed prices by category and condition.
2. Return min/avg/max or range.
3. Fall back to category defaults when sample size is low.
4. Advisory only; seller can choose any valid price.

Implemented behavior:

- The create listing form calls `GET /api/listings/price-suggestion` with category, condition, and the draft price.
- Existing listings can still use `GET /api/listings/:id/price-suggestion`.
- The response includes source (`historical_sales` or `category_defaults`), sample size, condition multiplier, range, average, and whether the current draft price is below/within/above range.

## Transactions, Payment, Escrow, Vault

Escrow in this project is an internal state model. Razorpay sandbox can collect test payments and the server now calls the Razorpay Refund API when a captured payment must be refunded. This is still not a regulated marketplace escrow/payout system; seller release remains an app-state transition unless a payout product is added.

### Transaction Fields

Important transaction concepts:

- `status`: lifecycle of the deal.
- `escrow_status`: state of the money.
- `delivery_type`: meetup or delivery.
- `return_window_end`: time until dispute window closes.
- `razorpay_payment_id`: captured payment reference used for refunds.
- `razorpay_refund_id`, `refunded_amount`, `refund_status`, `refund_metadata`: refund audit trail.

### Intended Transaction States

| Status | Meaning |
| --- | --- |
| pending | Transaction created, payment not done |
| payment_created | Razorpay order created |
| escrow_held | Payment verified and held in app state |
| in_transit | Delivery shipment created |
| return_window_open | Handoff/delivery happened; dispute window active |
| completed | Window ended or admin resolved to seller |
| disputed | Dispute filed |
| cancelled | Transaction voided before completion |
| refunded | Buyer refunded after dispute/cancel |

### Escrow States

| Escrow status | Meaning |
| --- | --- |
| pending | No payment yet |
| held | Payment confirmed and held |
| release_pending | Handoff/delivery done; return window active |
| released | Released to seller |
| refunded | Returned to buyer |
| partial_release | Split outcome, normally admin-driven |

### Buy Flow

1. Buyer clicks buy on active listing.
2. Server creates transaction with status `pending`.
3. Listing moves to `reserved`.
4. Buyer creates Razorpay payment order.
5. Buyer completes payment.
6. Server verifies signature.
7. Transaction moves to `escrow_held`, escrow moves to `held`.
8. Seller chooses meetup or delivery.
9. Handoff/delivery opens return window.
10. If no dispute, admin job/cron releases escrow after return window.

### Cancellation

Rules:

- Buyer can cancel only before irreversible fulfillment.
- Allowed statuses should be limited to `pending`, `payment_created`, and possibly `escrow_held`.
- Cancel should set transaction to `cancelled` and escrow to `refunded`.
- Listing should return to `active`.
- If payment was captured, server should call Razorpay refund first and store refund audit fields.
- If the payment is a local mock payment, server records a mock refund for demo consistency.

### Escrow Ledger

The escrow ledger is not a bank wallet. It is a ledger view over transactions:

- held payments
- release pending payments
- released amounts
- refunded amounts
- partial releases

UI language should say "escrow ledger" rather than presenting it as a stored wallet balance. The `/vault` route can remain for compatibility.

## Delivery

Delivery is the non-meetup fulfillment path.

Expected behavior:

1. Seller chooses delivery after payment.
2. Buyer address details are pulled from profile when available, or entered on the order form.
3. Seller creates Shiprocket shipment.
4. Transaction records AWB/tracking status.
5. Buyer can track shipment.
6. Buyer confirms receipt.
7. Return/dispute window opens.

Required UI:

- Seller delivery/meetup selector on order page.
- Address capture for delivery.
- Shipment creation button for seller.
- Tracking panel with AWB/status.
- Confirm received button for buyer.

Implementation note:

- Buyer shipping address lives in `users.delivery_address` as a reusable default and in `transactions.delivery_address` as the per-order snapshot.
- Shiprocket can still run in mocked mode when credentials are missing.

## Meetup QR And Grace Timer

The meetup system releases escrow based on a one-time QR confirmation.

### Meetup Flow

1. Seller schedules meetup time and location.
2. Server creates meetup row and QR hash.
3. Seller sees QR code.
4. Buyer scans QR at meetup.
5. Server verifies:
   - buyer is transaction buyer
   - QR matches
   - QR not already used
   - grace window is valid
6. Transaction moves into return window.
7. QR is marked used.

Implemented scheduling behavior:

- Order page uses a structured date/time and public-location form, not a browser prompt.
- Server rejects missing, invalid, or past meetup times.
- Server rejects missing meetup location notes.
- Seller can schedule only after payment is held and only when the transaction delivery type is `meetup`.
- A transaction can have only one scheduled meetup through the API.
- Fulfillment choice is locked once a meetup is scheduled, once a shipment exists, or once the buyer has saved a delivery address.

### Grace Timer

Expected states:

| Meetup status | Meaning |
| --- | --- |
| scheduled | Future meetup, timer not active |
| active | Scheduled time reached, 15-minute window active |
| completed | QR scanned successfully |
| buyer_noshow | Seller reports buyer missed meetup |
| seller_noshow | Buyer reports seller missed meetup |
| disputed | Admin review needed |

No-show rules:

- Buyer can file seller no-show after grace window expires.
- Seller can file buyer no-show after grace window expires.
- Transaction is refunded/cancelled in demo state.
- Listing returns to active.
- Penalized party loses trust score.

Open clarification:

- Is client polling acceptable for the grace timer, or should we add a server-side cron/Supabase scheduled function?
- Is manual QR hash input acceptable for the final demo, or must camera scanning be implemented?

## Real-Time Chat

Chat is tied to a listing and a pair of users.

### Conversation Flow

1. Buyer clicks message seller.
2. Server checks for existing conversation with same participant pair and listing.
3. Existing conversation is reused or new conversation is created.
4. User is sent to `/chat/:conversationId`.

### Message Flow

1. Chat page loads recent messages.
2. Client subscribes to Supabase Realtime `messages` inserts by `conversation_id`.
3. Sending inserts a message row.
4. Realtime pushes message to both participants.
5. Read endpoint marks messages from the other user as read.

Expected extras:

- typing indicators through Supabase presence
- read receipts
- unread badge in navbar

Implemented behavior:

- Chat subscribes to message inserts and updates so read status can change in place.
- Incoming messages are marked read while the recipient has the conversation open.
- The sender's latest message shows `Sent`, `Sending`, or `Read`.
- Typing indicators use Supabase Realtime Presence on a conversation-scoped channel and are not stored in the database.

Privacy:

- Only conversation participants can read messages.
- Admin should not read private chats unless we explicitly change the product rule.

Open clarification:

- Should admin have no chat visibility, or should admin be allowed to inspect chat only for active disputes?

## Swap Engine

Swap allows two users to exchange items with value-gap and safety-deposit handling.

### Swap Calculation

Given:

- item A price = 600
- item B price = 400

Then:

- value gap = 200
- lower-value item owner pays the gap
- both parties pay a safety deposit, default 15 percent of own item value

### Swap Flow

1. User A selects a target swap listing.
2. User A selects one of their own active swap-eligible listings.
3. Server validates ownership and eligibility.
4. Server creates swap with value_a/value_b, gap, payer, deposits.
5. User B receives notification.
6. User B accepts or cancels.
7. Both parties pay their required amount.
8. Only after both payments does swap move to escrow held.
9. Swap uses meetup handoff/QR.
10. Successful handoff completes swap and marks both listings sold.

Important rules:

- User cannot swap with themselves.
- Both listings must be active.
- Both listings must include `swap` in `available_for`.
- Both parties must pay before escrow held.
- Cancel before payment should reactivate both listings.

Open clarification:

- Should swap completion create one shared transaction, two transactions, or one transaction plus swap_payments?
- Should swap handoff use the same order page as buy transactions or a dedicated swap detail page?

## Rental System

Rental lets owners lend items temporarily with rent and deposit.

### Rental Listing

Seller must provide:

- rental_price_per_day
- rental_deposit

Listing can still also support buy/swap unless rented.

### Rental Booking Flow

1. Renter opens rental page.
2. Renter chooses start and end dates.
3. Client and server validate that the start date is not in the past and the end date is after the start date.
4. Server checks overlapping active rentals.
5. Server creates rental row and rental transaction.
6. Renter pays rent plus deposit.
7. Payment confirmation marks rental active.
8. Listing moves to rented.
9. Handoff/delivery happens.
10. Renter submits return photos.
11. Owner can release the full deposit, or admin can process damage/dispute outcomes.
12. Deposit is fully released, partially released, or disputed.
13. Listing returns to active unless dispute keeps it locked.

Implemented date behavior:

- Rental dates use day-level booking, not hourly booking.
- Start date cannot be before today.
- End date must be at least one day after start date.
- The rental page disables booking and shows the validation message instead of showing a fake one-day rent for invalid ranges.

### Rental Return Processing

Inputs:

- return_status: returned_ok, returned_damaged, disputed
- damage_deducted
- return photos

Rules:

- Renter must submit return photos.
- Return photos can only be submitted after the rental is active. A booked rental that has not reached payment confirmation cannot be returned.
- Owner can process only `returned_ok` with no damage deduction.
- Admin must approve any `returned_damaged` outcome or damage deduction.
- Full deposit release means no damage.
- Partial release means admin-approved damage deduction and renter receives remainder.
- If return is marked disputed, escrow remains held and admin reviews original and return evidence.
- A rental already in `disputed` status can only be processed by admin, not by the owner.
- Does the renter get a 24-hour dispute window after owner return processing?

## Virtual Try-On

Try-on combines a listing clothing image with a user body photo.

### Try-On Flow

1. Authenticated user chooses listing.
2. User selects saved body photo or uploads a new one.
3. Server checks cached result for same user, listing, and photo.
4. If cached, return result.
5. If not cached, call external try-on API.
6. Server downloads API result.
7. Server stores result in private `tryon-results` bucket.
8. Server stores result path, signed URL, provider, and mock-mode flag in `tryon_results`.
9. User sees side-by-side result.
10. User can download result.
11. User submits fit feedback: fits_well, too_big, too_small.

Rules:

- Guests cannot use try-on.
- Seller should not need to try on their own listing.
- Result URLs must not depend on expiring third-party API URLs.
- History should regenerate signed URLs from stored `result_path`, not trust old expired URLs.
- If no real try-on provider is configured, the server may return a demo/mock result, but it must persist `provider = 'mock'` and `is_mock = true`.
- The modal, studio result, and history must visibly label mock results so demo users do not confuse them with real AI output.

Open clarification:

- Which provider are we actually using: API4AI or a generic try-on endpoint?
- What is the exact request/response contract and API key name?

## Dispute Resolution

Disputes freeze escrow and require evidence.

### Dispute Types

| Type | Typical filer | Scenario |
| --- | --- | --- |
| condition_mismatch | Buyer against seller | Item does not match listing condition/photos |
| rental_damage | Owner or renter | Rental returned damaged or deduction contested |
| swap_misrepresentation | Either swap party | Swap item value/condition misrepresented |

Implemented eligibility behavior:

- `condition_mismatch` can only be filed by the buyer on a buy transaction.
- `rental_damage` can only be filed on rental transactions by either rental party.
- `swap_misrepresentation` can only be filed on swap transactions by either swap party.
- The dispute modal only shows dispute types that match the current transaction type and signed-in user's role.
- The server enforces the same type and role rules before creating a dispute.
- A dispute requires a valid unexpired return window; completed transactions without a return window cannot be disputed indefinitely.

### Filing Flow

1. Eligible party opens dispute panel during return/dispute window.
2. User selects dispute type.
3. User enters requested outcome, condition/timeline, and reason.
4. User uploads proof photos.
5. Server validates transaction participant and window.
6. Server creates dispute row.
7. Transaction status moves to `disputed`.
8. Defendant receives notification.
9. Defendant can upload counter-evidence.
10. Admin reviews and resolves.

Evidence:

- listing proof
- filer proof
- defense proof
- timestamps where available
- signed URLs for private evidence

### Admin Resolution

| Decision | Escrow result | Transaction result |
| --- | --- | --- |
| buyer_wins | refunded | refunded |
| seller_wins | released | completed |
| partial_refund | partial_release | completed |
| no_action | released | completed |

Rules:

- Admin notes required.
- Partial refund must be greater than 0 and less than transaction amount.
- Resolution notifies both parties.
- Trust score should be recalculated/adjusted after resolution.

Open clarification:

- Should dispute outcomes call a real Razorpay refund in sandbox, or keep DB-only escrow simulation?
- Should chat evidence be attached to disputes, or only uploaded photos?

## Trust Score And Vouching

Trust score is a 0-5 reputation number.

Expected formula:

```text
trust_score = clamp(
  0,
  5,
  min(completed_transactions * 0.5, 12.5)
  - resolved_disputes_against * 2
  + min(vouches_received, 5)
  + verified_bonus
)
```

Vouching rules:

- User cannot vouch for themselves.
- Voucher must have at least 3 completed transactions.
- One vouch per voucher/vouchee pair.
- Vouch should trigger trust recalculation for vouchee.

Implemented behavior:

- Storefronts show public vouches with voucher avatar, name, and note.
- Signed-in users see vouch eligibility on another seller's storefront.
- The server exposes `GET /api/vouches/eligibility/:voucheeId` and enforces the same rules on `POST /api/vouches`.
- Successful vouches recalculate the seller's trust score and refresh the storefront.

Verified/trust badge:

- Supabase Auth handles login identity and exposes `email_verified` in API responses.
- The `users.verified` profile field is a seller/community trust badge, not email verification.
- Admin can approve or remove the seller trust badge, but admin does not verify login identity.
- Trust score may use the seller trust badge as a reputation bonus.

## Wishlist And Offers

### Wishlist

Expected behavior:

- Authenticated user can save/unsave listings.
- Saves counter is maintained by DB trigger.
- Wishlist rows are unique by user/listing.
- Future wishlist price-drop/match notifications can use `wishlist_match`.

Implemented behavior:

- Listing cards and listing detail share a reusable wishlist button.
- The button checks saved state, toggles save/unsave, and updates visual heart state.
- `/wishlist` shows all saved listings and removes a card immediately when unsaved.
- The navbar exposes the saved listings page for signed-in users.

Open clarification:

- Are wishlist match/price-drop notifications required now or future?

### Offers

Offer statuses:

| Status | Meaning |
| --- | --- |
| pending | Buyer made offer |
| countered | Seller countered |
| accepted | Offer accepted and buyer can checkout |
| declined | Closed by buyer/seller |
| expired | Past expiry |

Expected behavior:

1. Buyer makes offer on active listing.
2. Seller accepts, counters, or declines.
3. Buyer can accept counter or decline.
4. Accepted offer reserves listing for buyer.
5. Checkout uses accepted/counter amount, not original price.
6. Other pending offers on same listing are declined after checkout begins.

Implemented behavior:

- Pending and countered offers expire after the `expires_at` window and are shown as closed in `/offers`.
- Accepted offers create a 24-hour checkout reservation. If the accepted offer expires before checkout, the offer is marked `expired` and the listing reservation is released back to `active`.
- Direct checkout attempts with an expired accepted offer are blocked and also clean up the stale reservation.

## Notifications

Notifications are stored in `notifications` and displayed in the app.

Expected realtime behavior:

1. Notification context loads existing notifications.
2. Client subscribes to `notifications` inserts filtered by user_id.
3. New row updates navbar badge immediately.
4. User can mark all as read.
5. Multiple open tabs for the same user keep notification inserts and read state in sync.

Important types:

- listing_sold
- meetup_reminder
- meetup_grace_start
- swap_matched
- escrow_released
- dispute_update
- offer_received
- offer_accepted
- offer_declined
- rental_return_due
- wishlist_match

Implemented behavior:

- Supabase Realtime insert events add new notifications without polling.
- Cross-tab sync uses `BroadcastChannel` when available and falls back to browser storage events.
- Insert and read-all events are merged idempotently, so duplicate realtime/storage delivery does not duplicate rows.

Open clarification:

- Is in-app realtime enough, or do we need push/email notifications?

## Admin Panel

Admin panel must cover:

- overview stats
- users/trust management
- dispute review/resolution
- listings moderation
- no-show review
- return-window release action or scheduler visibility

Admin dispute review should show:

- listing proof
- filer proof
- defense proof
- transaction amount
- involved users
- decision options
- required admin notes

Admin no-show review should allow:

- viewing transaction/listing details
- seeing who filed no-show
- spotting repeated abuse
- optional manual override

Open clarification:

- Should admin be able to manually mark meetups completed/disputed?

## Sustainability

Completed transactions should log environmental impact.

Expected categories:

| Category | CO2 saved | Water saved |
| --- | --- | --- |
| tops | 2.1 kg | 2700 L |
| bottoms | 3.8 kg | 7000 L |
| dress | 3.2 kg | 5000 L |
| outerwear | 5.5 kg | 4000 L |
| footwear | 2.8 kg | 1500 L |
| accessories | 0.5 kg | 300 L |

Rules:

- Log once per completed transaction.
- Include buy, delivery, meetup, swap, and rental completions where applicable.
- Profile shows user's cumulative impact.
- Admin shows platform totals.

Open clarification:

- Should sustainability be logged when return window opens or only when transaction fully completes?

## Seller Dashboard

Expected metrics:

- active listings
- sold listings
- total revenue
- conversion rate
- total views
- total saves
- average days to sell
- open disputes
- best performing listing
- category breakdown

Rules:

- Seller only sees own data.
- Admin can see platform-wide stats separately.

## Style Quiz And Personalization

Style quiz stores:

- preferred categories
- preferred sizes
- style vibe

Expected behavior:

- New users are routed to style quiz after registration.
- Quiz is skippable.
- Results saved to `users.style_prefs`.
- Feed personalization should improve discovery without hiding valid marketplace results.

Implemented behavior:

- When the user has saved style preferences and no manual search/filter/sort is active, the home feed boosts listings matching preferred category, size, and style vibe.
- Personalization reorders the current result set only; it does not filter out non-matching listings.
- Manual discovery controls take priority. Search text, filters, or non-default sort keep the server-provided order.
- The marketplace heading shows a `Personalized` badge when this ranking is active.

## Demo Limitations That Must Be Disclosed

These limitations are acceptable only if they are disclosed clearly:

- Razorpay seller release is still an internal DB state transition; refunds call Razorpay only when a captured payment id exists.
- Shiprocket can run in mocked mode if credentials are missing.
- Try-on can fall back to mock behavior if no real provider key exists, but the UI must make this obvious during testing.
- QR scanning uses browser camera support where available and keeps manual entry as a fallback.
- Return-window release and meetup grace checks run through backend interval jobs in this project; a hosted cron/Supabase Edge Function would be stronger for production.

## Specific Questions For User

Please answer these before the next implementation pass:

1. Deployment choice: should backend interval jobs be replaced with hosted cron/Supabase Edge Functions?
2. Payments: do you want Razorpay Route/vendor payouts, or is app-state seller release enough for this project?
3. Swap settlement: should partial dispute refunds be distributed automatically across the two swap payment records by oldest payment first, or manually by admin?
4. Try-on provider: what exact API provider, endpoint, request fields, and response fields should be used?
5. AI listing features: should condition grading, tags, pricing, and dispute analysis be real AI or rule-based demo logic?
6. Rental return: does the renter get a 24-hour dispute window after owner full-deposit release?
7. Admin chat access: should admin stay blocked from private chats, or can admin inspect chat only for disputes?
8. Style quiz: should personalization only boost matching listings, or should it hide non-matching listings?
9. Wishlist notifications: should price-drop alerts stay in-app only, or also send email later?
