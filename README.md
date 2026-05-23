# ThriftLoop

ThriftLoop is a full-stack thrift marketplace for buying, renting, swapping, negotiating, and trying on pre-loved fashion. The project is built as a working academic/demo marketplace with real Supabase persistence, authentication, storage, escrow-state workflows, admin moderation, and deployment configuration for Vercel plus Render.

The core idea is simple: make second-hand fashion feel structured and trustworthy instead of informal. Listings require proof photos, transactions move through escrow states, local meetups use QR handoff confirmation, rentals support deposits and returns, and admins can resolve disputes or no-show cases.

## Highlights

- Browse marketplace listings with category, mode, size, condition, price, city, and text filters.
- Create listings with required front/back/proof photos and buy, rent, or swap availability.
- Supabase Auth with email/password and OAuth-ready profile records.
- Wishlist, offers, seller counters, and chat entry points for buyer/seller communication.
- Buy flow with Razorpay order creation, signature verification, webhook support, and optional demo payment bypass.
- Escrow-style transaction states for pending, held, in transit, completed, cancelled, refunded, disputed, and return-window flows.
- Meetup handoff with QR confirmation and no-show admin review.
- Delivery workflow wired for Shiprocket, with environment-controlled live configuration.
- Rental request, approval, payment, return photos, deposit release, and rental dispute flow.
- Smart swap proposals with value-gap calculation and seller acceptance.
- Virtual try-on through configurable API4AI/RapidAPI provider support, with cached result handling.
- Seller dashboard, storefronts, sustainability tracking, trust score, vouching, notifications, and admin command center.

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React 18, Vite, React Router, Axios, Lucide icons |
| Backend | Node.js, Express, Supabase JS service client |
| Database | Supabase Postgres with SQL migrations |
| Auth | Supabase Auth |
| Storage | Supabase Storage buckets for listing photos, avatars, body photos, try-on results, and dispute evidence |
| Realtime | Supabase Realtime for notifications and chat-related updates |
| Payments | Razorpay sandbox/live keys, plus demo bypass for showcase mode |
| Delivery | Shiprocket API wiring |
| Deployment | Vercel for frontend, Render for backend |
| Tests | Node test runner for backend utilities and workflow helpers |

## Repository Structure

```text
.
+-- client/                 # Vite React frontend
|   +-- src/components/      # Shared UI components
|   +-- src/pages/           # Route-level marketplace pages
|   +-- src/hooks/           # Client hooks such as Razorpay integration
|   +-- src/styles/          # Main application CSS
+-- server/                 # Express API
|   +-- routes/              # Feature endpoints
|   +-- services/            # Supabase, Razorpay, Shiprocket, try-on integrations
|   +-- utils/               # Workflow helpers
|   +-- scripts/             # Seed/import scripts
|   +-- tests/               # Backend tests
+-- supabase/migrations/     # SQL schema, policies, triggers, and follow-up fixes
+-- render.yaml              # Render backend blueprint
+-- vercel.json              # Vercel frontend config
+-- package.json             # Workspace scripts
```

Local planning and showcase notes may exist in `docs/` or `doc for reference/`, but those folders are intentionally ignored and not required to run the project.

## Main Pages

| Route | Purpose |
| --- | --- |
| `/` | Marketplace browse page with animated hero, filters, listing grid, and category rails |
| `/listing/:id` | Listing detail, gallery, seller card, buy/rent/swap actions, offer form, and try-on entry |
| `/sell` | Listing creation flow with image uploads, condition proof, price suggestion, and mode setup |
| `/swap` | Swap browsing and proposal builder |
| `/try-on` | Try-on studio with marketplace rack, body photo source, generated fit preview, and recent fits |
| `/saved` | Wishlist and saved listing rack |
| `/offers` | Incoming, sent, accepted, and closed offer management |
| `/orders` | Buyer/seller escrow and order ledger |
| `/order/:id` | Transaction tracking, payment, meetup/delivery, return window, rental return, and dispute entry |
| `/account` | User profile hub, photos, settings, wallet/vault summaries, and admin profile view |
| `/dashboard` | Seller analytics and listing performance |
| `/admin` | Admin command center for disputes, users, listings, no-shows, and recent transactions |

## Environment Setup

Copy the examples:

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

On Windows PowerShell:

```powershell
Copy-Item client\.env.example client\.env
Copy-Item server\.env.example server\.env
```

### Client Environment

`client/.env`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
VITE_API_BASE_URL=http://localhost:5000
VITE_ENABLE_DEMO_PAYMENT=true
```

Notes:

- Use the publishable or anon key only on the client.
- `VITE_ENABLE_DEMO_PAYMENT=true` lets the frontend ask whether to skip Razorpay during a showcase. Keep it off for a real public production deployment.

### Server Environment

`server/.env`:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
CORS_ORIGINS=

SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
SUPABASE_ANON_KEY=your_anon_key
DATABASE_URL=postgresql://...
DIRECT_URL=postgresql://...

RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxxxxx
RAZORPAY_KEY_SECRET=your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
RAZORPAY_REFUND_SPEED=normal
DEMO_PAYMENT_BYPASS=true

SHIPROCKET_MODE=live
SHIPROCKET_API_BASE_URL=https://apiv2.shiprocket.in/v1/external
SHIPROCKET_SERVICEABILITY_URL=https://serviceability.shiprocket.in
SHIPROCKET_EMAIL=your_shiprocket_email
SHIPROCKET_PASSWORD=your_shiprocket_password
SHIPROCKET_PICKUP_LOCATION=ThriftLoop Pickup Point
SHIPROCKET_COURIER_ID=

TRYON_API_URL=https://demo.api4ai.cloud/virtual-try-on/v1/results
TRYON_API_KEY=
TRYON_API_CLOTHING_FIELD=url-apparel
TRYON_API_PERSON_FIELD=image
TRYON_API_TIMEOUT_MS=45000

SEED_PASSWORD=Password123!
```

Important:

- Never expose `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secrets, Shiprocket credentials, or database URLs in frontend env files.
- `DEMO_PAYMENT_BYPASS=true` is for local/showcase mode. It allows the backend to mark a payment as successful after the user confirms the demo shortcut.
- Shiprocket can stay configured but still depends on the actual Shiprocket account, pickup location, courier availability, and API access.

## Supabase Setup

Apply every migration in `supabase/migrations/` in numeric order.

Typical options:

1. Run each SQL file manually in the Supabase SQL editor.
2. Use your Supabase CLI workflow after linking the project.
3. Use a migration runner connected through `DIRECT_URL`.

The migrations create:

- public tables for users, listings, wishlists, offers, transactions, meetups, rentals, swaps, disputes, messages, notifications, sustainability logs, vouches, photos, and audit records.
- RLS policies and helper functions.
- listing status and availability constraints.
- delivery address fields.
- try-on provider metadata.
- rental request approval support.
- refund audit support.

Storage buckets expected by the app:

| Bucket | Visibility | Used For |
| --- | --- | --- |
| `listing-images` | public | Listing front/back/proof photos |
| `user-avatars` | public | Profile avatars |
| `user-photos` | private | Saved body photos |
| `tryon-results` | private | Generated virtual try-on output |
| `dispute-evidence` | private | Dispute proof photos |

Realtime should be enabled for the tables used by notifications and chat if you want live updates in the UI.

## Install and Run Locally

Install dependencies from the repository root:

```bash
npm install
```

Run both apps:

```bash
npm run dev
```

Run individually:

```bash
npm run dev --workspace server
npm run dev --workspace client
```

Local URLs:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:5000`
- Health check: `http://localhost:5000/health`

## Seed Data

After Supabase migrations and env variables are ready:

```bash
npm run seed
```

There is also an archive importer:

```bash
npm run seed:archive4 --workspace server
```

Default seeded login pattern:

- Password: value of `SEED_PASSWORD`, default `Password123!`
- Admin and demo users are created through Supabase Auth before matching rows are inserted in `public.users`.

If seed creation fails, check:

- `SUPABASE_SERVICE_ROLE_KEY` is present in `server/.env`.
- Auth user email already exists.
- Storage buckets exist and have the expected policies.
- Migrations are fully applied.

## Useful Scripts

From the root:

```bash
npm run dev       # run frontend and backend together
npm run build     # build client for production
npm run test      # run server tests
npm run seed      # seed Supabase data
npm run start     # start backend only
```

Workspace-specific:

```bash
npm run build --workspace client
npm run preview --workspace client
npm run test --workspace server
npm run start --workspace server
```

## Verification Before Deploy

Run:

```bash
npm run test --workspace server
npm run build --workspace client
```

Manual smoke checklist:

- Guest can browse and filter listings.
- User can register/login and view account profile.
- Listing creation uploads three photos and creates an active listing.
- Buy flow creates a transaction and either opens Razorpay or triggers the demo payment prompt.
- Seller can schedule meetup or choose delivery after escrow is held.
- QR meetup confirmation completes the handoff.
- Rental request, approval, payment, return, and deposit processing are visible.
- Swap proposal can be created and reviewed.
- Offer page separates incoming, sent, accepted, and closed offers.
- Try-on studio returns or caches a generated result.
- Admin can view disputes, users, listings, no-show flags, and recent transactions.

## Deployment

### Backend on Render

`render.yaml` defines the backend service:

- Runtime: Node
- Start command: `npm run start --workspace server`
- Health path: `/health`
- Region: Singapore

Set Render environment variables from `server/.env.example`. At minimum:

- `NODE_ENV=production`
- `FRONTEND_URL=https://your-vercel-domain.vercel.app`
- `CORS_ORIGINS=https://your-vercel-domain.vercel.app`
- all Supabase server values
- Razorpay keys if using real payment windows
- Shiprocket values if using live delivery calls
- try-on provider values

For showcase deployments, `DEMO_PAYMENT_BYPASS=true` can remain enabled so the demo shortcut works after confirmation.

### Frontend on Vercel

`vercel.json` is configured for Vite:

- Framework: Vite
- Build command: `npm run build --workspace client`
- Output directory: `client/dist`
- SPA rewrite to `index.html`

Set Vercel environment variables:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
VITE_SUPABASE_ANON_KEY=your_anon_key
VITE_API_BASE_URL=https://your-render-service.onrender.com
VITE_ENABLE_DEMO_PAYMENT=true
```

After both deployments are live, update the backend CORS values to include the Vercel domain.

## Demo Mode vs Production Mode

ThriftLoop is configured to support a smooth project showcase while keeping real integrations wired:

| Feature | Demo Setting | Production Setting |
| --- | --- | --- |
| Razorpay payment shortcut | `VITE_ENABLE_DEMO_PAYMENT=true`, `DEMO_PAYMENT_BYPASS=true` | Set both to `false` and use real Razorpay flow |
| Shiprocket | Live config can be present, but courier movement can be explained as external logistics | Use real pickup location, courier ID, serviceability, and AWB flow |
| Try-on | API4AI demo endpoint can work without a private key | Use paid provider key and stable endpoint |
| QR meetup | Manual hash entry is available for demo reliability | Replace with camera QR scanner if needed |

## Security Notes

- Keep `.env`, `.env.local`, logs, generated uploads, `.vercel/`, and local docs out of Git.
- Use Supabase RLS for exposed public tables.
- Do not use Supabase `service_role` in browser code.
- Keep admin actions on server routes guarded by both authentication and role checks.
- Use the Razorpay webhook secret for payment status updates in real deployments.
- Move background release/no-show jobs to a proper scheduler for production-grade uptime.

## Known Demo Limitations

- Seller payout settlement is modeled in app state; real marketplace payouts require Razorpay Route, RazorpayX, or another payout provider.
- Physical shipping cannot be fully demonstrated without a live Shiprocket pickup/courier process.
- QR scanning is demo-friendly manual entry rather than camera scanning.
- Background jobs run with the API process and should be moved to cron or Supabase Edge Functions for production.
- The app is optimized for desktop showcase first.

## Contributing / Handoff

For a new developer:

1. Clone the repository.
2. Copy both `.env.example` files.
3. Fill Supabase, Razorpay, Shiprocket, and try-on values as needed.
4. Apply Supabase migrations.
5. Run `npm install`.
6. Run `npm run dev`.
7. Run `npm run test --workspace server` and `npm run build --workspace client` before pushing.
