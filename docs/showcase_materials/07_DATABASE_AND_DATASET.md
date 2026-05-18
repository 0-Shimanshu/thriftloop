# Database And Dataset

## Database

The system uses Supabase PostgreSQL.

## Main Tables

| Table | Purpose |
| --- | --- |
| `users` | Public profiles and roles |
| `listings` | Marketplace items |
| `transactions` | Buy, swap, rental transaction records |
| `offers` | Negotiation records |
| `swaps` | Swap proposals |
| `swap_payments` | Per-party swap payment state |
| `rentals` | Rental requests and returns |
| `meetups` | QR handoff records |
| `disputes` | Dispute cases |
| `conversations` | Chat threads |
| `messages` | Chat messages |
| `wishlists` | Saved listings |
| `notifications` | User notifications |
| `tryon_results` | Virtual try-on outputs |
| `user_photos` | Saved body photos |
| `vouches` | Trust endorsements |
| `sustainability_log` | Environmental savings |

## Storage Buckets

| Bucket | Purpose |
| --- | --- |
| `listing-images` | Product photos |
| `user-avatars` | Profile avatars |
| `user-photos` | Private try-on body photos |
| `tryon-results` | Private generated try-on results |
| `dispute-evidence` | Private dispute proof photos |

## Migrations

Apply migrations `001` through `010` in order. They create schema, policies, storage, workflow fields, try-on metadata, listing constraints, and rental approval support.

## Real Dataset

Dataset file:

```text
server/data/archive4-seed-dataset.json
```

Import script:

```text
server/scripts/importArchive4Seed.js
```

Dataset summary:

| Category | Count |
| --- | --- |
| tops | 24 |
| bottoms | 24 |
| dress | 24 |
| outerwear | 24 |
| footwear | 24 |
| accessories | 24 |

Total:
144 listings

Every listing has three images and realistic marketplace metadata.
