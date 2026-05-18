# Demo Script And Talking Points

## Demo Setup

Run:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Backend:

```text
http://localhost:5000
```

## Demo Flow

1. Open home page and explain the marketplace.
2. Use filters/search to show realistic data.
3. Open a listing and explain proof photos.
4. Save a listing.
5. Send a message or offer.
6. Start a buy transaction.
7. Demo-confirm payment if live Razorpay is unavailable.
8. Show order/escrow tracking.
9. Show meetup/return/dispute path.
10. Open try-on studio.
11. Show swap page.
12. Show seller dashboard.
13. Show admin command center.

## Key Talking Points

- The project is not a static UI. It has backend rules and database workflows.
- Supabase handles auth, database, storage, realtime, and RLS.
- Every listing has proof photos.
- Transactions use separated transaction and escrow states.
- Rental now asks seller approval before payment.
- Realistic seed data makes the demo believable.
- Tests cover important business rules.
