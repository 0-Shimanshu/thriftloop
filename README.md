# ThriftLoop

ThriftLoop is a React, Node.js, and Supabase thrift marketplace. It includes marketplace listings, backend-driven Supabase Auth, escrow-state transactions, QR meetup confirmation, chat, swaps, rentals, virtual try-on, disputes, notifications, admin tools, and seed data.

## Project Structure

```text
client/      Vite React app
server/      Express API and service integrations
supabase/    SQL migration
docs/        showcase material, deployment notes, and project notes
doc for reference/ original planning docs and local reference archives
```

## Environment Files

Copy the examples and fill real values:

```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

Required Supabase values:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` in `server/.env` only
- `SUPABASE_ANON_KEY` / `VITE_SUPABASE_ANON_KEY`

External integrations:

- Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- Shiprocket: set `SHIPROCKET_MODE=live` plus `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, and `SHIPROCKET_PICKUP_LOCATION` for serviceability, order creation, AWB assignment, and tracking.
- Virtual try-on: `TRYON_API_URL`, `TRYON_API_KEY`, `TRYON_API_CLOTHING_FIELD`, `TRYON_API_PERSON_FIELD`

## Supabase Setup

Run every SQL file in `supabase/migrations/` in numeric order through the Supabase SQL editor, or apply them through your normal Supabase migration workflow. The migrations create tables, RLS policies, indexes, helper functions, storage buckets, and follow-up schema fixes:

- `listing-images` public
- `user-avatars` public
- `user-photos` private
- `tryon-results` private
- `dispute-evidence` private

Enable Realtime replication for `messages` and `notifications` in the Supabase dashboard.

## Install and Run

```bash
npm install
npm run dev
```

Client: `http://localhost:3000`

API: `http://localhost:5000`

Health check:

```bash
curl http://localhost:5000/health
```

## Seed Data

After the migration is applied and env values are set:

```bash
npm run seed
```

Demo credentials:

- Admin: `admin@thriftloop.test`
- Buyer/seller: `priya1@thriftloop.test`
- Password: value of `SEED_PASSWORD`, default `Password123!`

The seed creates Supabase Auth users first, then matching `public.users` rows, listings, transactions, conversations, messages, swaps, rentals, disputes, notifications, and sustainability entries.

## Verification

```bash
npm run test --workspace server
npm run build --workspace client
```

## Documentation

Project submission material is grouped under:

```text
docs/showcase_materials/
```

Deployment cleanup notes are under:

```text
docs/project_notes/DEPLOYMENT_CLEANUP_STATUS.md
```

Known deferred items:

- Razorpay orders, signature verification, webhooks, and refunds are wired to the live API when keys are present. Seller payout settlement is still an internal app-state model until Razorpay Route/RazorpayX or another marketplace payout provider is configured.
- Shiprocket API wiring is in place for delivery serviceability, order creation, AWB assignment, and tracking. Physical pickup and courier movement still depend on real Shiprocket account setup and operational availability.
- Camera QR scanning is represented by manual hash entry for demo reliability.
- Background meetup grace and return-window release jobs run in the API process. For production, move them to a hosted scheduler or Supabase Edge Function cron.
