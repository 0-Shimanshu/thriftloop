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
SHIPROCKET_MODE=dummy
SHIPROCKET_API_BASE_URL=https://apiv2.shiprocket.in/v1/external
SHIPROCKET_SERVICEABILITY_URL=https://serviceability.shiprocket.in
SHIPROCKET_EMAIL=<optional if dummy mode>
SHIPROCKET_PASSWORD=<optional if dummy mode>
SHIPROCKET_PICKUP_LOCATION=ThriftLoop Demo Pickup
SHIPROCKET_COURIER_ID=
TRYON_API_URL=https://virtual-try-on7.p.rapidapi.com/results
TRYON_API_KEY=<try-on provider key>
TRYON_API_CLOTHING_FIELD=url-apparel
TRYON_API_PERSON_FIELD=image
TRYON_API_TIMEOUT_MS=45000
```

For a real payment demo, set `DEMO_PAYMENT_BYPASS=false` and configure Razorpay webhooks. For college/demo testing, keep it `true` so **Pay now** records escrow without opening Razorpay.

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
```

Do **not** put `SUPABASE_SERVICE_ROLE_KEY`, database URLs, Razorpay secret, or Shiprocket password in Vercel. Those are backend-only and belong on Render.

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
- Pay now works with demo bypass or Razorpay.
- Seller can see the order in Orders/Seller workspace.
- Meetup/delivery flow advances status.
- Dispute modal opens during return window.
- Admin panel loads only for admin users.
- Try-on studio loads listings and saved body photos.

## 7. Production Notes

- Render free services can sleep. For a smoother viva/demo, use a paid Starter instance or open `/health` a few minutes before presenting.
- Keep `SHIPROCKET_MODE=dummy` until you are ready to create real shipments.
- Keep `DEMO_PAYMENT_BYPASS=true` only for demo mode.
- Service role keys and database URLs must stay server-side on Render.
- Every time you add a custom domain, update Render CORS and Supabase Auth URLs.
