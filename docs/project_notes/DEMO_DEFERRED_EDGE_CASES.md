# Deferred Production Edge Cases

This project is being prepared for a working academic presentation first. The items below are known production-hardening points that are intentionally lower priority than visible workflow quality, UI polish, and reliable feature coverage.

## Payments and Escrow

- Razorpay checkout, order verification, webhook signature checks, and refund calls are wired for real credentials, but marketplace seller settlement still needs a real payout model such as Razorpay Route, RazorpayX, or another payout provider.
- Partial refunds are tracked in app state and refund audit fields. Production should reconcile every refund and payout against Razorpay webhook events.
- Admin dispute decisions are trusted. Production should add stronger audit logs, immutable event records, and reviewer identity history.

## Logistics

- Shiprocket is wired through the live API path for pickup locations, rates, shipment creation, AWB assignment, and tracking.
- Production deployment still needs the exact verified Shiprocket pickup location name, courier selection rules, package dimension validation, and handling for failed AWB assignment.
- Delivery tracking is refreshed on demand in the UI. Production should also consume logistics webhooks if available.

## Background Jobs

- Meetup grace timers and return-window escrow release jobs currently run from the API process. For production, move them to Supabase Edge Function cron, Vercel Cron, or another hosted scheduler so they run even if the API process sleeps.
- Job retry/backoff and dead-letter logging are not yet modeled.

## Frontend and Browser Support

- QR scanning uses the browser-native `BarcodeDetector` API and falls back to manual hash entry where unavailable. A production mobile-first build could add `html5-qrcode` for broader browser support.
- There is no Playwright/Cypress end-to-end suite in the repo yet. Current validation is build plus server/unit tests.
- Very old browsers are not a target for the demo.

## AI Try-On

- Try-on should keep a single configured provider contract for production and avoid exposing provider/debug labels in the user interface.
- A production setup should lock to one specific provider contract, validate response image type/size, and add stronger retry and timeout messaging.

## Security Hardening

- The demo already avoids the obvious proof-photo and saved-photo path ownership issues, but a production review should still audit all service-role storage reads.
- Rate limiting, fraud scoring, device fingerprinting, bot defenses, and abuse queues are not included.
- Admin actions should eventually require stronger operational controls such as step-up auth or separate admin identity management.
