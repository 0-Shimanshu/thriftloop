# Testing Deployment And Limitations

## Verification

Backend:

```bash
npm run test --workspace server
```

Frontend:

```bash
npm run build --workspace client
```

Current project verification:

- Backend tests: 120 passing
- Frontend production build: passing
- Dataset: 144 Archive 4 listings

## Deployment Requirements

Frontend:

- static Vite build
- `VITE_API_URL`
- Supabase public URL/key

Backend:

- Node.js runtime
- Supabase service role key
- Razorpay keys if live payment is enabled
- Shiprocket credentials if live shipping is enabled
- try-on provider key if live try-on is enabled

Database:

- Supabase project
- migrations 001 through 010 applied
- storage buckets created
- realtime enabled for messages/notifications if used live

## Demo Limitations

- Shiprocket runs through configured Shiprocket credentials.
- Payment runs through Razorpay Checkout and backend signature verification.
- Seller payout settlement is represented by app state, not a real marketplace payout provider.
- QR scanning uses demo-friendly manual hash entry.
- Some rare edge cases are documented separately instead of blocking the demo.
