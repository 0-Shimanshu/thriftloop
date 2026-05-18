# UI Pages And Navigation

## Main Pages

| Page | Purpose |
| --- | --- |
| `/` | Marketplace home and discovery |
| `/login` | User login |
| `/register` | User registration |
| `/auth/callback` | OAuth callback handling |
| `/style-quiz` | Onboarding preferences |
| `/listing/:id` | Listing detail and actions |
| `/sell` or `/create-listing` | Listing creation |
| `/saved` | Wishlist/saved rack |
| `/offers` | Incoming, sent, accepted, closed offers |
| `/orders` | Order and escrow ledger |
| `/order/:id` | Single order tracking |
| `/swap` | Swap browse/proposal/desk |
| `/try-on` | Try-on studio |
| `/chat` | Conversations/messages |
| `/profile` | Profile and personal settings |
| `/account` | Account hub |
| `/dashboard` | Seller workspace |
| `/storefront/:id` | Public seller storefront |
| `/admin` | Admin command center |

## Navigation Logic

The normal user navigation focuses on marketplace actions:

- Browse
- Rent
- Swap
- Try-On
- Saved
- Chat
- Offers
- Orders
- Sell

Admin users should see admin tools without mixing every buyer/seller tab into the admin command center.

## UI Direction

The chosen frontend direction is a warm editorial marketplace style:

- dark hero on home page
- cream marketplace background
- compact listing cards
- clear page sections
- fewer nested boxes
- stronger spacing and alignment
- desktop-first layout for project demo
