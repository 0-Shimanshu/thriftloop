# ThriftLoop Setup Requirements

This document lists what I still need from you to finish the real authentication, escrow/vault, delivery, and production setup correctly.

## Important Architecture Decisions

### Authentication

Use Supabase Auth for authentication.

Postgres should not be the OAuth provider. Postgres stores the app profile, role, trust score, seller stats, listings, orders, and RLS-protected data. Supabase Auth owns Google OAuth, email OTP, email/password sessions, refresh tokens, and JWTs.

Flow:

1. User signs in with Google or email through Supabase Auth.
2. Supabase creates/returns an `auth.users` user.
3. The app creates or updates the matching `public.users` profile row.
4. The backend and RLS use `auth.uid()` / JWT user id to authorize data.

### Admin Verification

The current `verified` flag should not mean "email is verified."

There are two separate concepts:

1. Login identity verification: Google OAuth or Supabase email OTP/email confirmation.
2. Marketplace trust verification: admin-reviewed seller/KYC badge, optional.

I recommend renaming the admin button from `Verify` to `Trust verify` or `ID verify`. Email/Google verification should happen automatically through Supabase Auth.

## Minimum Needed From You

To continue properly, I need these decisions/details:

1. Do you want login to support:
   - Google only
   - Google plus email OTP
   - Google plus email/password

2. Do you want the admin verification badge to remain as a seller trust/KYC badge?
   - If yes, I will rename it and keep it.
   - If no, I will remove manual verification from the admin panel and only show Auth verification.

3. Do you want payments to use Razorpay test mode first or live mode?
   - The app now uses real Razorpay API calls in both test and live mode.
   - If keys are missing, payment and refund endpoints return a setup error instead of creating fake payments.
   - Real marketplace escrow/payout still needs Razorpay account setup, webhooks, settlement rules, and possibly Razorpay Route/RazorpayX.

4. What are the final deployment URLs?
   - Frontend URL, for example `https://thriftloop.vercel.app`
   - Backend API URL, for example `https://thriftloop-api.onrender.com`

## Supabase Google OAuth Setup

You can configure Google OAuth without sharing the Google client secret in chat. If you configure it yourself, just tell me when it is done.

### Step 1: Open Google Cloud Console

1. Go to https://console.cloud.google.com/
2. Create a new project or select your existing project.
3. Go to `APIs & Services` > `OAuth consent screen`.
4. Choose app type, app name, support email, and developer contact email.
5. Add scopes:
   - `openid`
   - `email`
   - `profile`
6. Save the consent screen.

### Step 2: Create Google OAuth Credentials

1. Go to `APIs & Services` > `Credentials`.
2. Click `Create Credentials`.
3. Select `OAuth client ID`.
4. Application type: `Web application`.
5. Add Authorized JavaScript origins:
   - `http://localhost:3000`
   - Your production frontend URL when available.
6. Add Authorized redirect URI:
   - `https://ojfsvpqmwhplhclyfxcw.supabase.co/auth/v1/callback`
7. Copy:
   - Google Client ID
   - Google Client Secret

### Step 3: Enable Google Provider In Supabase

1. Open Supabase Dashboard.
2. Select project `ojfsvpqmwhplhclyfxcw`.
3. Go to `Authentication` > `Providers`.
4. Open `Google`.
5. Enable Google.
6. Paste the Google Client ID and Client Secret.
7. Save.

### Step 4: Configure Supabase Redirect URLs

In Supabase Dashboard:

1. Go to `Authentication` > `URL Configuration`.
2. Set Site URL:
   - Development: `http://localhost:3000`
   - Production: your final frontend URL
3. Add Redirect URLs:
   - `http://localhost:3000`
   - `http://localhost:3000/auth/callback`
   - Your production frontend URL
   - Your production frontend URL plus `/auth/callback`

## Email OTP Setup

Only needed if you want passwordless email login.

### Development

Supabase default email can work for testing, but it is rate-limited and not ideal for production.

### Production

Please provide or configure SMTP:

1. Sender email address, for example `no-reply@yourdomain.com`
2. SMTP host
3. SMTP port
4. SMTP username
5. SMTP password
6. From name, for example `ThriftLoop`

Supabase path:

1. Supabase Dashboard
2. `Authentication` > `Email`
3. Configure SMTP settings
4. Configure email templates if needed

## Payment, Escrow, And Vault Setup

The current app has an escrow-style state machine:

1. Buyer starts checkout.
2. Payment order is created.
3. Payment is confirmed.
4. Transaction status becomes `escrow_held`.
5. Handoff/delivery opens the return window.
6. Admin/system releases, refunds, or partially releases funds.

This is not the same as a legally held marketplace escrow unless your payment provider supports that model. For production, we need to decide the real payment provider behavior.

### Razorpay Checkout

Get these from Razorpay Dashboard:

1. `RAZORPAY_KEY_ID`
2. `RAZORPAY_KEY_SECRET`
3. `RAZORPAY_WEBHOOK_SECRET`
4. Confirm the account is activated for live payments.

Steps:

1. Go to https://dashboard.razorpay.com/
2. Open `Account & Settings`.
3. Go to `API Keys`.
4. Generate live keys.
5. Create a webhook after the backend is deployed.
6. Webhook URL should be something like:
   - `https://your-api-domain.com/api/webhooks/razorpay`
7. Events likely needed:
   - `payment.captured`
   - `payment.failed`
   - `refund.processed`
   - payout/settlement events if using RazorpayX or Route

### If Sellers Must Receive Payouts From The Platform

We need one of these:

1. Razorpay Route / Marketplace split payment support, if available for your account.
2. RazorpayX payouts.
3. Another marketplace-capable provider.

I need:

1. Seller onboarding method.
2. Whether sellers have linked Razorpay accounts.
3. Platform commission percentage.
4. Refund policy.
5. Return window duration.
6. Whether partial refunds are allowed.
7. Who pays delivery charges.
8. Who pays payment gateway fees.

## Delivery Setup

Current env uses Shiprocket dummy mode for project demos. This creates realistic AWB/tracking data inside the app without calling Shiprocket or scheduling a pickup.

Needed for dummy mode:

1. `SHIPROCKET_MODE=dummy`
2. `SHIPROCKET_PICKUP_LOCATION=ThriftLoop Demo Pickup`

Only needed if switching to live Shiprocket later:

1. `SHIPROCKET_MODE=live`
2. `SHIPROCKET_EMAIL`
3. `SHIPROCKET_PASSWORD`
4. `SHIPROCKET_PICKUP_LOCATION`
5. Optional `SHIPROCKET_COURIER_ID` if you want to force a courier for AWB assignment.
6. Optional `SHIPROCKET_API_BASE_URL`; defaults to `https://apiv2.shiprocket.in/v1/external`.

## Virtual Try-On Setup

Current env supports an external try-on API.

Needed:

1. `TRYON_API_URL`
2. `TRYON_API_KEY`
3. Clothing image field name, default `clothing`
4. Person image field name, default `person`
5. Expected response format from the provider.

If you do not have a provider yet, I can keep it in demo mode and make the UI clear.

## Environment Variables Needed

### Client

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
VITE_API_BASE_URL=
```

### Server

```env
PORT=5000
NODE_ENV=production
FRONTEND_URL=

SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_ANON_KEY=
DATABASE_URL=
DIRECT_URL=

RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=

SHIPROCKET_MODE=dummy
SHIPROCKET_EMAIL=
SHIPROCKET_PASSWORD=
SHIPROCKET_PICKUP_LOCATION=ThriftLoop Demo Pickup
SHIPROCKET_API_BASE_URL=https://apiv2.shiprocket.in/v1/external
SHIPROCKET_SERVICEABILITY_URL=https://serviceability.shiprocket.in
SHIPROCKET_COURIER_ID=

TRYON_API_URL=
TRYON_API_KEY=
TRYON_API_CLOTHING_FIELD=clothing
TRYON_API_PERSON_FIELD=person
```

Do not commit real `.env` files.

## Security Note

The Supabase service role key was pasted in chat earlier. Before production, rotate it in Supabase Dashboard and update only the server `.env`. Never put the service role key in the client app.

## What I Can Build After This

After you confirm/provide the items above, I can implement:

1. Google OAuth button on login/register.
2. Supabase OAuth callback route.
3. Profile sync for Google users.
4. Optional email OTP login.
5. Rename/remove admin verification according to your decision.
6. Real vault page showing held, pending release, released, refunded, and disputed funds.
7. Seller payout model once provider support is confirmed.
