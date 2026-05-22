# ThriftLoop Deployment: Vercel + Render

This is the deployment split for the current project:

- **Vercel** hosts the React/Vite frontend from `client/`.
- **Render** hosts the Express API from `server/`.
- **Supabase** remains the hosted database, auth, realtime, and storage provider.

## 1. Push The Clean Repo To GitHub

From the project root:

```powershell
git status
git remote add origin https://github.com/<your-username>/<your-repo>.git
git branch -M main
git push -u origin main
```

If `origin` already exists, use:

```powershell
git remote set-url origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## 2. Prepare Supabase

Apply every migration in order:

```text
supabase/migrations/001_initial_schema.sql
supabase/migrations/002_completion_fixes.sql
supabase/migrations/003_delivery_workflow.sql
supabase/migrations/004_delivery_in_transit.sql
supabase/migrations/005_razorpay_refund_audit.sql
supabase/migrations/006_user_delivery_address.sql
supabase/migrations/007_tryon_provider_metadata.sql
supabase/migrations/008_listing_available_for_constraint.sql
supabase/migrations/009_tryon_result_write_policy.sql
supabase/migrations/010_rental_request_approval.sql
```

Use either Supabase CLI or the Supabase SQL editor. After migrations, seed the real dataset if it is not already inserted:

```powershell
npm run seed:archive4 --workspace server
```

In Supabase Auth settings:

- Set the production Site URL to the Vercel frontend URL after Vercel deploys.
- Add redirect URLs:
  - `https://<your-vercel-domain>/auth/callback`
  - `http://localhost:3000/auth/callback`
- For Google OAuth, the Google Console redirect URI stays as:
  - `https://<your-project-ref>.supabase.co/auth/v1/callback`

## 3. Deploy Backend On Render

Recommended path: Render Dashboard -> **New** -> **Blueprint** -> select the GitHub repo. The root `render.yaml` creates a `thriftloop-api` web service.

If creating manually instead of Blueprint:

- Service type: **Web Service**
- Runtime: **Node**
- Root directory: repository root
- Build command: `npm install`
- Start command: `npm run start --workspace server`
- Health check path: `/health`

Set these Render environment variables:

```text
NODE_ENV=production
FRONTEND_URL=https://<your-vercel-domain>
CORS_ORIGINS=https://<your-vercel-domain>,http://localhost:3000
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<server-only service role key>
SUPABASE_ANON_KEY=<anon or publishable key>
DATABASE_URL=<supabase pooled connection string>
DIRECT_URL=<supabase direct/migration connection string>
RAZORPAY_KEY_ID=<razorpay key id>
RAZORPAY_KEY_SECRET=<razorpay key secret>
RAZORPAY_WEBHOOK_SECRET=<razorpay webhook secret>
RAZORPAY_REFUND_SPEED=normal
DEMO_PAYMENT_BYPASS=true
SHIPROCKET_MODE=live
SHIPROCKET_API_BASE_URL=https://apiv2.shiprocket.in/v1/external
SHIPROCKET_SERVICEABILITY_URL=https://serviceability.shiprocket.in
SHIPROCKET_EMAIL=<your Shiprocket account email>
SHIPROCKET_PASSWORD=<your Shiprocket API password>
SHIPROCKET_PICKUP_LOCATION=ThriftLoop Pickup Point
SHIPROCKET_COURIER_ID=
TRYON_API_URL=https://demo.api4ai.cloud/virtual-try-on/v1/results
TRYON_API_KEY=
TRYON_API_CLOTHING_FIELD=url-apparel
TRYON_API_PERSON_FIELD=image
TRYON_API_TIMEOUT_MS=45000
```

Pay Now normally uses Razorpay Checkout and the backend verifies the Razorpay signature before moving funds into escrow.

This deployment guide is configured for the project-showcase/demo behavior by default. The deployed site keeps the same payment shortcut used locally:

```text
Render backend:
DEMO_PAYMENT_BYPASS=true

Vercel frontend:
VITE_ENABLE_DEMO_PAYMENT=true
```

With both enabled, clicking Pay Now first asks whether this is a demo/test payment. Choosing OK skips Razorpay and marks escrow as paid through the backend demo-confirm endpoint. Choosing Cancel still attempts real Razorpay Checkout, so keep Razorpay test keys configured if you want that fallback available. For any public production deployment, set both values back to `false`.

After Render deploys, verify:

```text
https://<render-service>.onrender.com/health
```

Expected response:

```json
{
  "data": {
    "status": "ok",
    "service": "thriftloop-api"
  },
  "error": null
}
```

## 4. Deploy Frontend On Vercel

Vercel Dashboard -> **Add New Project** -> import the GitHub repo.

The root `vercel.json` already sets:

- Framework: Vite
- Install command: `npm install`
- Build command: `npm run build --workspace client`
- Output directory: `client/dist`
- SPA rewrite to `index.html` for React Router deep links

Use this Vercel setup:

- Root Directory: repository root / blank
- Framework Preset: Vite
- Build command: `npm run build --workspace client`
- Output directory: `client/dist`

If Vercel says `Command "npm run build --workspace client" exited with 1`, check the Root Directory first. That command only works when Vercel is building from the repository root. If you choose Root Directory `client` instead, change the Vercel dashboard build command to `npm run build` and output directory to `dist`.

Set these Vercel environment variables:

```text
VITE_API_BASE_URL=https://<render-service>.onrender.com
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<supabase publishable key>
VITE_SUPABASE_ANON_KEY=<supabase anon key if used>
VITE_ENABLE_DEMO_PAYMENT=true
```

Do **not** put `SUPABASE_SERVICE_ROLE_KEY`, database URLs, Razorpay secret, or Shiprocket password in Vercel. Those are backend-only and belong on Render.

For this showcase/demo deployment, keep `VITE_ENABLE_DEMO_PAYMENT=true` on Vercel and `DEMO_PAYMENT_BYPASS=true` on Render. Disable both only for a real public launch.

## 5. Connect The Two Deployments

After Vercel gives you the final domain:

1. Copy the Vercel URL.
2. Put it into Render as `FRONTEND_URL`.
3. Add it to `CORS_ORIGINS` too if you want multiple frontend origins.
4. Redeploy/restart the Render service.
5. Put the same Vercel URL into Supabase Auth Site URL and Redirect URLs.

## 6. Final Smoke Test

Run this checklist from the deployed Vercel site:

- Home page loads listings.
- Login/register works.
- Google OAuth returns to `/auth/callback`.
- Listing detail opens at the top of the page.
- Wishlist and message seller work.
- Create listing uploads three photos.
- Buy now creates an order.
- Pay now either opens Razorpay Checkout or, if demo payment is enabled, asks before confirming a demo escrow payment.
- Seller can see the order in Orders/Seller workspace.
- Meetup/delivery flow advances status.
- Dispute modal opens during return window.
- Admin panel loads only for admin users.
- Try-on studio loads listings and saved body photos.

## 7. Production Notes

- Render free services can sleep. For a smoother viva/demo, use a paid Starter instance or open `/health` a few minutes before presenting.
- Keep `SHIPROCKET_MODE=live` for Shiprocket serviceability, AWB assignment, and tracking.
- Production buying depends on Razorpay Checkout and backend signature verification. Demo/showcase buying can use the explicit demo-payment confirmation shortcut when both frontend and backend demo flags are enabled.
- Service role keys and database URLs must stay server-side on Render.
- Every time you add a custom domain, update Render CORS and Supabase Auth URLs.
