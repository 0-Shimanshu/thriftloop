# Features And Workflows

## Marketplace Discovery

Users can browse active listings, search by title/seller/city, filter by mode, category, size, condition, price, and locality, and open listing detail pages.

## Listing Creation

Sellers create listings with:

- title
- description
- category
- size
- condition grade
- price
- locality
- available modes
- three required proof photos
- rental price/deposit when rental is enabled

The three-photo rule makes condition proof visible before a buyer commits.

## Buy And Escrow Workflow

1. Buyer opens a listing.
2. Buyer starts checkout.
3. Transaction is created.
4. Listing becomes reserved.
5. Payment order is created in Razorpay and confirmed after signature verification.
6. Escrow status moves to held.
7. Seller chooses handoff/delivery.
8. Buyer confirms receipt or QR handoff completes.
9. Return/dispute window opens.
10. Transaction completes or dispute is filed.

## Offers

Buyers can submit lower offers. Sellers can accept, decline, or counter. Accepted offers connect to checkout at the agreed amount.

## Swap

Users can exchange items. The system calculates value gap and deposit amounts. Both sides must be valid and active before the swap can proceed.

## Rental

Rental uses an approval-first flow:

1. Buyer requests rental dates.
2. Seller approves availability.
3. Buyer pays rent plus deposit.
4. Item is handed off.
5. Buyer returns item with photos.
6. Seller/admin processes deposit outcome.

## Virtual Try-On

Users select a listing and a saved/uploaded body photo. The try-on provider returns or simulates a generated result. Results can be stored for later review.

## Disputes

A dispute requires:

- transaction
- dispute type
- reason/timeline
- requested outcome
- proof photos

Admin reviews original listing proof, buyer evidence, seller counter-evidence, and resolves the case.

## Admin

Admin features include:

- platform overview
- dispute review
- user/trust controls
- listing moderation
- no-show review
- order/escrow inspection
