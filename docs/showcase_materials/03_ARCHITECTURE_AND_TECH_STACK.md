# Architecture And Tech Stack

## High-Level Architecture

```text
React + Vite Client
  -> Axios API calls
  -> Supabase browser client for auth/session

Express API Server
  -> Auth guard verifies Supabase JWT
  -> Route modules implement marketplace logic
  -> Service-role Supabase client performs protected server operations

Supabase
  -> Auth
  -> PostgreSQL
  -> Storage
  -> Realtime
  -> Row-Level Security

External Service Layers
  -> Razorpay payment workflow
  -> Shiprocket delivery workflow
  -> Virtual try-on provider
```

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router |
| Styling | CSS modules/global app stylesheet |
| Icons | lucide-react |
| Backend | Node.js, Express |
| Database | Supabase PostgreSQL |
| Auth | Supabase Auth with OAuth-ready callback |
| Storage | Supabase Storage buckets |
| Realtime | Supabase Realtime subscriptions |
| Payments | Razorpay SDK/service layer |
| Delivery | Shiprocket dummy/live service layer |
| Tests | Node.js built-in test runner |

## Folder Structure

```text
client/                 Frontend app
server/                 Backend API
server/routes/          Feature route modules
server/services/        External service adapters
server/utils/           Testable business logic
server/tests/           Backend tests
server/data/            Real-data seed manifest
server/scripts/         Seed/import scripts
supabase/migrations/    Database schema and policy files
docs/                   Project documentation
```

## API Route Groups

| Route Group | Purpose |
| --- | --- |
| `/api/auth` | Register, profile, avatar, user data |
| `/api/listings` | Browse, create, edit, delist, relist, views |
| `/api/uploads` | Listing/evidence uploads |
| `/api/wishlist` | Save and remove listings |
| `/api/offers` | Buyer offers and seller counters |
| `/api/transactions` | Buy flow, payment, escrow states |
| `/api/meetup` | QR handoff and no-show handling |
| `/api/delivery` | Delivery and tracking workflow |
| `/api/rental` | Rental request, approval, payment, return |
| `/api/swap` | Swap proposal, value gap, deposits |
| `/api/chat` | Conversations and messages |
| `/api/tryon` | Virtual try-on request/result |
| `/api/dispute` | Evidence-based disputes |
| `/api/admin` | Admin-only operations |
| `/api/vault` | Orders and escrow ledger |

## Deployment Shape

Frontend can be deployed as a static Vite build. Backend should be deployed as a Node service with environment variables configured. Supabase remains the hosted database/auth/storage layer.
