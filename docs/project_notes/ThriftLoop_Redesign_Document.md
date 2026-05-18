# ThriftLoop — Full Website Redesign & Restructuring Document

**Version:** 1.0  
**Project:** AI-Powered Thrift Marketplace  
**Prepared for:** Shimanshu Chouhan, Siddarth Yarde, Siya Talreja, Somya Choudhary  
**Purpose:** Complete design specification for all 16 pages of ThriftLoop

---

## Part 1 — Design Philosophy

### The Core Idea

ThriftLoop should feel like **Depop had a child with Net-a-Porter**. Depop's social energy and affordability, Net-a-Porter's visual confidence and trust signals. It should not look like a student project, a landing page, or a feature list. Every page should look like it was built for one job — and that job should be obvious the moment someone lands on it.

The biggest mistake in current marketplaces like Depop is the **monotonous grid** — endless scrolling with no visual hierarchy, no rest points, no discovery moments. ThriftLoop fixes this by having pages that breathe and information that is layered, not dumped.

### What Real Marketplaces Get Right

Research on Vinted, Poshmark, and Depop shows:

- **Vinted** wins on clarity: condition grading, structured listings, and buyer protection are front and centre. Their biggest weakness is that the trust UI feels clinical and cold.
- **Poshmark** wins on community: seller storefronts feel personal and active. Their escrow UI is clean — a simple "Buyer pays → Platform holds → Seller ships → Buyer accepts → Seller paid" bar.
- **Depop** wins on aesthetics but loses on usability: the Instagram-style grid is visually fun but fails at search, filter, and transaction clarity. Their listing page is too busy.

ThriftLoop's advantage is that it does **Buy + Rent + Swap** in one platform with escrow on all three. That's the product story. The design must reinforce this — not by explaining it in text, but by making all three modes visible and easy inside the listing detail page.

### Tone & Visual Direction

- **Not minimal, not maximalist.** Structured editorial. Think: well-designed Indian fashion brand's website.
- **Warm, not clinical.** Cream backgrounds, charcoal text, forest green as the brand anchor, coral for CTAs.
- **Trust through structure.** Condition grades, seller scores, and escrow status should never be hidden — they are the product.
- **Images do the talking.** Every listing card's image area should be large enough to actually communicate the item. Do not shrink product images for filters.

---

## Part 2 — Design System

### Colour Palette

| Token | Hex | Usage |
|---|---|---|
| `--bg` | `#F3EDE0` | Page background (warm cream) |
| `--bg-card` | `#FDFAF4` | Card, panel, modal backgrounds |
| `--dark` | `#1B3628` | Nav, hero, primary dark surfaces |
| `--green-mid` | `#2D5A44` | Secondary buttons, success states, links |
| `--green-light` | `#4A7D65` | Subtle accents, hover states |
| `--coral` | `#C94F34` | Primary CTA buttons, offer alerts, urgent actions |
| `--coral-light` | `#E08060` | Coral hover, secondary coral |
| `--charcoal` | `#1A1A16` | Primary body text |
| `--gray` | `#686760` | Secondary text, metadata |
| `--gray-light` | `#B5B2A6` | Placeholders, tertiary text, disabled |
| `--border` | `#DDD8CC` | Card borders, dividers |
| `--white` | `#FEFEFE` | White surfaces |

### Typography

| Role | Font | Size | Weight |
|---|---|---|---|
| Display / Page Titles | Georgia, serif | 30–48px | 400 (normal) |
| Section Headers | Georgia, serif | 20–26px | 400 |
| Card Titles | Georgia, serif | 15–17px | 400 |
| Body Text | System UI / Segoe UI | 14px | 400 |
| Labels, Metadata | System UI | 11–12px | 500–600 |
| Prices | System UI | 18–28px | 700–800 |
| Badge Text | System UI | 10–11px | 700 |

Serif headers for everything editorial (titles, section headers, seller name). Sans-serif for all UI chrome (buttons, labels, prices, filters, metadata).

### Spacing System

| Scale | Value | Use |
|---|---|---|
| xs | 4px | Badge padding, icon gap |
| sm | 8px | Inner element gap |
| md | 12–16px | Card padding, between-field |
| lg | 24–28px | Section spacing |
| xl | 32–40px | Page section breaks |
| 2xl | 52–60px | Hero padding |

### Border Radius

- Cards: `10px`
- Buttons: `8px`
- Badges / Pills: `4px` for status, `20px` for category pills
- Inputs: `8px`

### Condition Grade Badges

These appear on every listing card and listing detail. They must be immediately readable.

| Grade | Background | Text | Meaning |
|---|---|---|---|
| A | `#C8E6DC` | `#1B3628` | Mint — like new, no visible wear |
| B | `#F5E6A0` | `#4A3800` | Good — minor signs of wear |
| C | `#F5CDB8` | `#5C1A00` | Fair — visible wear, clearly stated |
| D | `#F0CECE` | `#5C0000` | Worn — significant wear, priced accordingly |

### Mode Badges

| Mode | Background | Text |
|---|---|---|
| Buy | `#E8F5EE` | `#1B3628` |
| Rent | `#F0EAF5` | `#4A2A5C` |
| Swap | `#FEF3F0` | `#C94F34` |

---

## Part 3 — Navigation Architecture

### Primary Navigation Bar

```
ThriftLoop    Browse  Swap  Try-On  |  Saved  Offers  Orders  Sell  [Avatar]
```

- Left: logo (serif, clicks to homepage)
- Centre: Browse, Swap, Try-On (public pages)
- Divider pipe
- Right: Saved, Offers, Orders, Sell (login required — show login modal if not logged in)
- Far right: Avatar circle with initials if logged in; "Sign In" link if not
- Admin link appears only for admin users after the avatar

### Nav Height and Behaviour

- Height: 54px
- Background: `--dark` (forest green)
- Sticky on scroll (position: sticky, top: 0, z-index: 100)
- Active page: bottom border `--coral`, font weight 600, text `--white`
- Inactive pages: text `--gray-light`, font weight 400
- On listing detail page: back button replaces breadcrumb but nav stays visible

### Secondary Nav (Context-Dependent)

Some pages have their own tab bar below the main nav:

- Browse page: Buy / Rent / Swap tabs + category chips
- Dashboard: Overview / Listings / Offers / Orders / Analytics tabs
- Vault: Active / Completed tabs
- Admin: Overview / Disputes / Users / Listings / Transactions tabs

These appear immediately below the main nav in a lighter bar (`--bg-card`, bottom border `--border`).

---

## Part 4 — Page-by-Page Specification

---

### Page 1: Homepage / Browse (`/`)

**Purpose:** Help users find items to buy, rent, or swap. Nothing else. Do not explain the platform on this page.

**Layout (top to bottom):**

**1. Hero Block**
- Background: `--dark` (forest green)
- Height: ~280px (not a full-screen takeover — users should see the listing grid as soon as they scroll even slightly)
- Left side (60% width): Tag line + search bar
  - Small eyebrow label: `SECOND HAND · FIRST CHOICE` in uppercase `--green-light` at 10px
  - Headline: 2-line editorial serif, ~44px, warm cream
  - Subtext: Single line, 14px gray-light, max-width 440px
  - Search bar: Full-width input with search icon on left, Search button on right (coral)
- Right side (40% width): Decorative element — abstract circular shapes or leave with subtle pattern. No stock photography because this is a minor project. Color-block composition in greens.

**2. Marketplace Controls Strip**
- Background: `--bg-card`
- Contains tab bar: Buy / Rent / Swap (with icons: 🛒, 📦, 🔄)
- Inline with the tab bar or just below it: Sort dropdown, Price range, Size multiselect, Condition multiselect
- These filters should collapse to a "Filters" button on screens narrower than 900px

**3. Category Chip Row**
- Horizontal scroll row of rounded pill buttons
- Categories: All, Dresses, Outerwear, Bottoms, Kurtas, Sets, Knitwear, Formal, Accessories, Footwear
- Active chip: `--charcoal` fill, white text
- Inactive chip: transparent fill, `--border` border, `--gray` text
- Right-aligned item count: "84 results"

**4. Listing Grid**
- 3 columns on desktop, 2 on tablet, 1 on mobile
- Grid gap: 18px
- Card anatomy (see Card Spec below)
- Infinite scroll or pagination — for minor project, add a "Load more" button at bottom

**5. Trust Strip (bottom of browse)**
- Lightweight, 80px height, 3-column horizontal band
- Background: `--dark`, text `--bg`
- Three short items: "🔒 Escrow Protected", "📸 Condition Verified", "↩ 24hr Return Window"
- No long copy. Just the label and a one-line sub-label.
- This is the only place you explain the platform on the homepage.

**Listing Card Anatomy:**
```
┌─────────────────────────────────┐
│  [Image Area — 220px height]    │
│  [colored bg with category icon]│
│  [Mode badges: buy / rent]      │
├─────────────────────────────────┤
│  ₹1,299          [B · Good]     │  ← price + condition badge
│  Vintage Levi's Denim Jacket    │  ← serif title, 2 lines max
│  M · Indore        [★ 94]       │  ← size + city, trust score
└─────────────────────────────────┘
```

- Hover: `translateY(-3px)`, soft box-shadow
- Click: navigates to `/listing/:id`
- Do NOT put seller name on the listing card. That belongs on the detail page.
- Save icon (heart) visible on hover in top-right of image area

---

### Page 2: Listing Detail (`/listing/:id`)

**Purpose:** The main action hub for one item. Every transaction type (buy, rent, swap) should be accessible from here.

**Layout: Two-column, 55/45 split**

**Left Column (55%): Visual & Trust**

1. Main image (large, 380px height, colored category background + icon for the prototype)
2. Thumbnail row: 3 small thumbnails (80–90px height) for proof photos, back photo, defect photo
3. Condition & Proof Panel:
   - Condition grade badge (large, readable)
   - AI condition suggestion: "AI Grading: Consistent with Grade B — minor fading on collar"
   - Note area for seller defect notes
4. Seller Trust Panel:
   - Avatar circle (initials), name, sales count, "Verified" badge
   - Trust score pill (large)
   - Stats row: Sales completed / Disputes / Response time
   - Storefront link: "View all listings →"
   - Community vouches count
5. More from this Seller:
   - Horizontal scroll of 3–4 small cards linking to their other listings

**Right Column (45%): Item Info & Actions**

1. Mode badges row (Buy / Rent / Swap — only modes the seller enabled)
2. Title (large, serif, 30px)
3. Price (28px, bold) + Condition badge inline
4. Item metadata grid (2x2 compact panels): Category, Size, Condition, Location
5. Description (seller's text, collapsible if >3 lines)
6. Action Panel (tabbed by mode):

   **Buy tab:**
   - Escrow notice: "Payment held securely until you confirm receipt."
   - Buy Now button (full width, coral)
   - Make an Offer button (full width, outlined)

   **Rent tab:**
   - Daily rate + deposit shown side by side (large numbers)
   - Date range picker (start date, end date — calendar UI or two inputs)
   - Auto-calculated: duration, rent total, deposit, grand total
   - Book Rental button (full width, purple dark)

   **Swap tab:**
   - Short explanation: "Both items valued, gap settled via escrow."
   - Propose a Swap button (full width, green-mid)
   - Estimated value gap based on this item's price

7. Secondary Actions row: Message Seller | Save | Try On (3 equal width buttons)

**Mobile Behaviour:**
- Columns stack: image first, then actions
- Make the primary CTA button sticky at the bottom of the viewport on mobile

---

### Page 3: Try-On Studio (`/try-on`)

**Purpose:** Virtual try-on powered by API4AI. Must feel like a real fashion tool.

**Layout: Three-panel workspace**

```
┌─────────────────────────────────────────────────────────────────┐
│  Studio Header: "Virtual Try-On"  |  5 saved  |  3 recent      │
├───────────────┬─────────────────────────────┬───────────────────┤
│  Item Picker  │    Main Canvas              │  Results Panel    │
│               │                             │                   │
│  Search items │  [Garment photo]            │  [Saved try-ons]  │
│  or enter     │       +                     │                   │
│  listing URL  │  [Your photo / upload]      │  [Recent results] │
│               │       =                     │                   │
│  Swap-list    │  [Try-on Result]            │  Download btn     │
│  of your      │                             │  Fit feedback     │
│  wardrobe     │  Generate / Regenerate CTA  │                   │
└───────────────┴─────────────────────────────┴───────────────────┘
```

**Left Panel (Item Picker, ~220px wide):**
- Search bar for finding listings to try on
- Grid of listing thumbnails (from Browse or from a listing they arrived from)
- Selected item highlighted with coral border
- "Your wardrobe" section below — items they own (or dummy items for the prototype)

**Center Canvas (~480px):**
- Top: Selected garment photo (or placeholder)
- Middle: Upload your photo area (click to upload, or camera icon)
- Bottom: Result image area — initially a placeholder, fills after API call
- Generate button (coral, full width of canvas)
- Loading state: skeleton shimmer or a "generating…" animation
- Fit Feedback after result: two buttons — "Fits well" / "Doesn't fit"
- "Go to listing" link appears after result is generated

**Right Panel (Results, ~180px):**
- Saved try-on photos (grid of saved results)
- Recent history (last 3 results, small thumbnails)
- Download button for current result
- Share button (copies a link or downloads)

**Important:**
- Never use the word "mock" or "API test" on this page
- If the API4AI call fails, show a clean error: "Try-on unavailable for this item's photo. Please try another listing." Not a technical error message.
- The interface should feel like a dressing room, not a developer tool.

---

### Page 4: Swap Page (`/swap`)

**Purpose:** Browse swap-eligible listings and submit a swap proposal.

**Layout:**

**1. Swap Hero (compact, ~120px)**
- Background: `--green-mid`
- Headline: "Find something to swap for" (serif)
- Short explanation: "Both items valued. Any gap settled in escrow. No risk."

**2. Two-Panel Layout:**

```
┌────────────────────────┬────────────────────────┐
│  What you want         │  What you'll offer     │
│                        │                        │
│  Swap-eligible grid    │  Your wardrobe items   │
│  (filter by category,  │  (your listings or     │
│  size, condition)      │  draft offer items)    │
│                        │                        │
│  [Select Target Item]  │  [Select Your Item]    │
└────────────────────────┴────────────────────────┘

         Value Gap Panel (appears after both selected)
         ┌────────────────────────────────────────┐
         │  Their item:  ₹1,299                   │
         │  Your item:   ₹800                     │
         │  Gap:         ₹499 (you pay this)      │
         │  Deposit:     ₹400 (refundable)        │
         │  [Submit Swap Proposal]                │
         └────────────────────────────────────────┘
```

- When user selects a target item: right panel highlights "pick your item to offer"
- When both selected: value gap calculation appears at the bottom
- Submit Swap Proposal button triggers a chat/notification to the other seller
- Proposal status: Pending / Accepted / Declined / Countered

---

### Page 5: Rental Booking (`/rental/:id`)

**Purpose:** Complete a rental booking for a specific listing.

**Entry point:** Listing Detail → Rent tab → Book Rental Dates

**Layout: Single column, centered, max-width 600px**

```
┌────────────────────────────────────┐
│  [Item image + title summary]      │
│  Silk Floral Midi Dress · S · A    │
│  from Aisha K.  [★ 98]            │
├────────────────────────────────────┤
│  Rental Dates                      │
│  From: [date picker]               │
│  To:   [date picker]               │
│  5 days                            │
├────────────────────────────────────┤
│  Price Breakdown                   │
│  Daily rate:    ₹120               │
│  × 5 days:      ₹600               │
│  Deposit:       ₹799 (refundable)  │
│  Total today:   ₹1,399             │
├────────────────────────────────────┤
│  Delivery Method                   │
│  ◉ Home Delivery (Shiprocket)      │
│  ○ Campus / Local Meetup           │
├────────────────────────────────────┤
│  Return Guidance                   │
│  Please return in original         │
│  condition. Damage deductions are  │
│  decided by admin if disputed.     │
├────────────────────────────────────┤
│  [Confirm & Pay ₹1,399]            │
└────────────────────────────────────┘
```

- Date picker should grey out unavailable dates (if the item is already rented)
- Deposit displayed clearly as "refundable on return"
- Return guidance is not a wall of text — just 3 short bullet points

---

### Page 6: Offers Inbox (`/offers`)

**Purpose:** See and respond to all buy-price negotiations.

**Layout: Full-page inbox style, similar to email client**

**Header:**
- Title: "Offers" (serif, 30px)
- Subtitle: "2 require your response"

**Tab Bar:**
- Incoming | Sent | Accepted | Expired
- Each tab shows count badge if non-zero

**Offer Cards (inside tab content):**

```
┌─────────────────────────────────────────────────────────┐
│  [Item img]  Embroidered Blazer          TL-0092        │
│  60×60       from Sneha R.               May 16, 2026   │
│              Offered ₹1,600 · Your ask ₹1,800           │
│              ─────────────────────────────────────────  │
│              [Accept ₹1,600]  [Counter]  [Decline]      │
└─────────────────────────────────────────────────────────┘
```

For seller (Incoming tab): Accept / Counter / Decline buttons
For buyer (Sent tab): Awaiting response / Cancel offer / Checkout (if accepted)
For Accepted: Checkout button (routes to escrow payment)

**Counter Offer Flow:**
- Clicking "Counter" expands a small inline input: "Your counter offer: ₹____"
- Send Counter button
- Does NOT navigate to a new page — handles inline

---

### Page 7: Orders / Vault (`/vault`)

**Purpose:** See all active transactions, escrow holds, and payment history.

**Layout:**

**Header row:**
- Title: "Orders & Vault" (serif)
- Three summary metric cards:
  - Escrow Balance (total funds held)
  - Active Orders (count)
  - Return Window (count of open windows)

**Section: Active & Pending (top priority)**

Each order row is a full-width card:

```
┌───────────────────────────────────────────────────────────────────┐
│  [Status Badge]  Item Name                 ₹799      [Action Btn] │
│                  TL-0091 · Seller · Date                          │
│                  Deposit held: ₹950 (if rental)                   │
└───────────────────────────────────────────────────────────────────┘
```

Status badges:
- `In Escrow` — yellow/amber background
- `Action Needed` — coral background (urgent)
- `Active Rental` — purple background
- `Awaiting Dispatch` — gray background

Action buttons:
- "Confirm Receipt" — releases escrow to seller
- "Release Payment" — same as confirm, for meetup transactions
- "Confirm Return" — for rentals, triggers condition check
- "Raise Dispute" — opens dispute form

**Section: Escrow Progress Bar (inside each active card)**

For every active order, show a linear escrow timeline:

```
[Paid] ──●──── [Dispatched] ──────── [Delivered] ──────── [Confirmed]
         ↑ current step highlighted in green
```

This visualisation is borrowed from how Poshmark and Mylagro display trust. It shows users exactly where their money is.

**Section: Completed Orders (below active)**

Simple table-style list. No action buttons. Sortable by date. Shows final amount and "✓ Released".

---

### Page 8: Single Order Detail (`/order/:id`)

**Purpose:** Full detail view for one specific transaction.

**Layout: Single column, max-width 680px, centered**

From top to bottom:

1. **Order ID + Status** — large status badge, order reference
2. **Escrow Progress Bar** — full visual timeline (as described above)
3. **Item Summary** — image thumbnail, title, price, condition grade, mode
4. **Escrow Status Box** — "₹799 held by ThriftLoop escrow. Released to seller when you confirm receipt."
5. **Payment Action** — Confirm Receipt button (if buyer) or awaiting confirmation (if seller)
6. **Delivery Details** — Shiprocket tracking link OR meetup time/location
7. **QR Handoff Panel** — QR code image that buyer scans at meetup (or for delivery seal verification)
8. **Return Window** — countdown: "Return window closes in 18 hrs 22 min. Raise a dispute before it closes if there's an issue."
9. **Dispute Trigger** — "Something wrong?" link → opens dispute form

---

### Page 9: Seller Dashboard (`/dashboard`)

**Purpose:** Seller's control centre. Must feel like a real analytics dashboard, not a todo list.

**Layout:**

**Header:**
- Seller name, verified badge, "Active since [date]"
- "+ New Listing" button (coral, top right)

**Metrics Row (4 cards):**

| Total Earned | Active Listings | Trust Score | CO₂ Saved |
|---|---|---|---|
| ₹14,220 | 6 | 94/100 | 312 kg |
| ↑ +₹2,100 this week | 2 with offers | Top 8% | 28 items |

Each metric card: secondary background, 11px label, 22px bold value, 11px trend sub-label.

**Two-Column Main Content:**

Left (65%): Active Listings Table
- Columns: Item name + days live | Price | Views | Saves | Status
- Status states: Live (green pill), Has offers (coral pill with count), Expiring soon (amber pill)
- Row actions (hover): Edit | Reprice | Relist | Delete
- Inline "Auto-delist reminder" notice if item has been live 28+ days with no saves

Right (35%): Offers + Activity

Offers section:
- Each offer card shows: item name, buyer, offered amount vs. your ask, Accept/Counter/Decline
- Counter opens inline input in the card

Activity feed below offers:
- Recent notifications: saved, messages, payouts
- Each row: description + time ago

**Below the two-column section:**

Rental Returns tab:
- Items currently rented out, return due dates, deposit held

Performance Analytics (simplified for minor project):
- A simple bar-style breakdown: Listing views / Saves / Sold / Swapped this week
- Optimal listing time suggestion (dummy: "Sunday 7pm gets 40% more views")

---

### Page 10: Create Listing (`/create-listing`)

**Purpose:** List an item for sale/rent/swap in a clean, step-by-step form.

**Layout: Stepped form, single column, centered, max-width 640px**

Show progress: Step 1 of 5 as a progress bar or step indicators at the top.

**Step 1 — Photos**
- Large upload zone: "Add up to 6 photos. Front view first."
- Photo slots shown as empty grid (3 × 2), click any to upload
- Required: Front view
- Optional but prompted: Back view, Defect/proof photo (shown as "Trust builder" with a green badge icon)

**Step 2 — Details**
- Title (text input, 60 char max)
- Category (dropdown)
- Brand (text input, optional)
- Size (dropdown: XS / S / M / L / XL / XXL / Free Size)
- Condition Grade (large radio buttons A / B / C / D with descriptions of each)
- AI Condition Suggestion trigger: "Let AI verify this grade" button → sends front photo to API, returns suggested grade

**Step 3 — Availability (What can buyers do with this?)**
- Toggle switches: Buy this item | Rent this item | Swap this item
- Three sections expand based on what's toggled:
  - Buy: Set price, enable/disable negotiation ("Accept offers?")
  - Rent: Set daily rate, set deposit amount
  - Swap: Set estimated item value for gap calculation, notes about swap preferences

**Step 4 — Delivery**
- Radio: Local Meetup only | Delivery via Shiprocket | Both
- If meetup: pickup location description (optional)
- If delivery: packaging responsibility note

**Step 5 — Review & Publish**
- Preview card showing how the listing will look in the Browse grid
- Checklist: "Your listing will be visible to all users · Escrow enabled for all transactions"
- Publish button (coral, large)

---

### Page 11: Style Quiz (`/style-quiz`)

**Purpose:** Personalise the Browse feed for new users.

**Layout: Full-page, one question at a time (like Typeform)**

Questions (6 total, shown one at a time with a progress bar):

1. What do you wear most? (image cards: Casual / Ethnic / Formal / Streetwear / Vintage / Mix)
2. What sizes do you usually wear? (multiselect: XS through XXL)
3. What's your typical budget per item? (3 options: Under ₹500 / ₹500–₹1,500 / ₹1,500+)
4. What cities' sellers do you prefer? (city multiselect or skip)
5. What condition is okay for you? (radio: Grade A only / A and B / Any condition)
6. Are you interested in renting for events? (Yes / No / Sometimes)

Each question: large centered text, large tap-target option cards, Next button. Skip button on every question.

Final screen: "Your feed is ready 🎉" with a CTA to Browse.

---

### Page 12: Seller Storefront (`/storefront/:id`)

**Purpose:** Public profile of a seller. Buyer uses this to assess trust before transacting.

**Layout:**

**Header Block (background: `--dark`)**
- Seller avatar (large circle, initials + background colour derived from name hash)
- Seller name (large serif)
- Member since date
- Trust score (large, prominent)
- Verified badge
- Stats row: Total sales / Total items / Avg. response time / Disputes (0)

**Vouches Section**
- Horizontal scroll of vouch cards
- Each vouch: voter avatar + "Vouched by [name]" + transaction count
- "3+ completed transactions required to vouch" shown as a platform note

**Sustainability Impact**
- "312 kg CO₂ prevented" with a simple visual bar
- "28 items kept out of landfill"
- Keep this compact — one row, not a full section

**Active Listings Grid**
- Same listing card design as Browse page
- Shows all their active listings
- Filter by mode (Buy / Rent / Swap) above the grid

**Difference from Private Profile (`/profile`):**
- Storefront: public, visible to anyone, no settings, no personal details
- Profile: private, logged-in user only, shows delivery address, saved try-ons, style preferences, account settings

---

### Page 13: User Profile (`/profile`)

**Purpose:** Private account settings and personal preferences.

**Layout: Two column (left sidebar nav + right content)**

**Left Sidebar:**
- Personal Details
- Delivery Address
- Style Preferences
- Saved Try-Ons
- Security & Login
- Notifications

**Content sections (right panel):**

- Personal Details: name, email, phone, profile photo
- Delivery Address: saved addresses (add/edit/remove), default address
- Style Preferences: same quiz answers from style quiz, editable here
- Saved Try-Ons: grid of saved virtual try-on results with download buttons
- Security: password change, connected accounts (Google OAuth), active sessions
- Notifications: toggles for each notification type (offer received, item saved, delivery update, return window, etc.)

---

### Page 14: Chat (`/chat/:id`)

**Purpose:** Real-time message thread between buyer and seller, linked to a listing.

**Layout: Standard chat UI, two-panel on desktop**

```
┌─────────────────────┬──────────────────────────────────────────┐
│  Conversations List │  Message Thread                          │
│                     │                                          │
│  [User A]           │  [Listing context card at top]           │
│  Aisha K.           │  Silk Floral Midi Dress · ₹799           │
│  re: Silk Dress     │                                          │
│  "Is the colour…"   │  [Messages...]                           │
│                     │                                          │
│  [User B]           │  [Input field + Send button]             │
│  Rohan M.           │                                          │
│  re: Cargo Pants    │                                          │
└─────────────────────┴──────────────────────────────────────────┘
```

- Listing context card at the top of the thread (not just a text reference)
- Quick action buttons in the thread: "Make an Offer", "Book Rental", "Propose Swap" — surface contextual CTAs so users don't need to go back to the listing
- Smart masking: if user types what looks like a phone number, show a gentle notice: "Keep transactions safe by staying on ThriftLoop."

---

### Page 15: Login / Register (`/login` + `/register`)

**Layout: Single centered card, 420px wide, on a `--bg` background**

Login card:
- Logo at top
- Email + Password fields
- "Forgot password?" link
- Login button (coral)
- Divider: "or"
- Google Sign In button (outlined, Google icon)
- Link to Register

Register card:
- Name, Email, Password fields
- "I agree to Terms and Privacy Policy" checkbox
- Create Account button
- Link to Login

Keep these pages clean and free of marketing copy. The logo is trust enough.

---

### Page 16: Admin Panel (`/admin`)

**Purpose:** Internal operations page. Not part of the customer flow.

**Layout: Dense dashboard, left sidebar navigation + content area**

**Sidebar Links:**
- Overview
- Disputes
- Users & Trust
- Listings
- Meetups & No-Shows
- Transactions & Refunds

**Overview Tab:**
- 6 metric cards: Total transactions, Active escrow holds, Open disputes, Users flagged, Items live, Revenue this month
- Recent activity feed (last 10 actions)

**Disputes Tab:**
This is the most important admin feature.

Each dispute shows side-by-side:
- Left: Listing's original condition photos
- Right: Buyer's complaint photo (if uploaded)
- Transaction details: item, price, escrow amount, seller, buyer
- Dispute type: condition mismatch / rental damage / swap misrepresentation
- Admin decision buttons: Release escrow to seller | Partial refund | Full refund to buyer
- Notes field for admin decision reasoning

**Users & Trust Tab:**
- User table with trust score, transaction count, disputes raised, disputes received
- Actions: Verify user, Flag user, Suspend user, Remove suspension

**Listings Tab:**
- Listings reported as misdescribed or inappropriate
- Admin can: Approve, Remove, Request re-listing, Contact seller

**Meetups & No-Shows Tab:**
- Open meetup escrows that are more than 48 hours old (potential no-shows)
- Admin can: Flag, cancel escrow, or mark resolved

**Transactions & Refunds Tab:**
- All transactions with status
- Manual override capability for escrow (edge cases)

**Design note:** Admin panel can be denser than the marketplace UI but must still use the same colour system and typography. It should feel like the same product, not a different tool.

---

## Part 5 — Key User Flows

### Flow 1: Buy an Item (P2P Meetup)

```
Browse → Apply filters → Click listing → View detail
→ Select "Buy" tab → Click "Buy Now"
→ Confirm order (show price + escrow notice)
→ Payment debited → Escrow created (TL-XXXX)
→ Buyer-seller chat opens automatically
→ Schedule meetup via chat (or Scheduled Meetup Slots feature)
→ Meetup happens → Buyer scans QR code on seller's screen
→ QR scan triggers escrow release
→ 24hr return window starts
→ Window closes → Transaction complete
```

### Flow 2: Rent an Item

```
Browse (Rent tab) → Click listing → Select "Rent" tab
→ Pick start and end dates
→ Price breakdown shown (daily × days + deposit)
→ Pay rent + deposit
→ Escrow created (rent amount + deposit)
→ Seller dispatches (Shiprocket) or arranges meetup
→ Rental period ends → Buyer returns item
→ Seller confirms return condition
→ If no dispute: deposit fully refunded, rent released to seller
→ If dispute raised: admin reviews photos, decides partial/full deduction
```

### Flow 3: Propose a Swap

```
Browse (Swap tab) → Select target item → Go to Swap page
→ Choose item from your wardrobe/listings
→ System calculates value gap
→ Lower-value party confirms they'll pay the gap amount
→ Submit proposal → Chat notification to other seller
→ Other seller accepts/declines/counters
→ If accepted: Both parties pay gap + deposit into escrow
→ Both ship/meet → Both confirm receipt
→ Escrow released to both sellers
```

### Flow 4: Make an Offer

```
Listing detail → Click "Make an Offer"
→ Type offer amount
→ Seller receives notification in Offers tab
→ Seller: Accept / Counter / Decline
→ If accepted: buyer gets "Checkout" button in Offers tab
→ Buyer pays → Escrow created → Normal buy flow continues
```

---

## Part 6 — Trust Architecture

Every platform that has succeeded in P2P commerce (Poshmark, Vinted, Airbnb) succeeds because **trust is visible, not assumed**. ThriftLoop's trust architecture works on three layers:

**Layer 1 — Seller Trust Score**
- Calculated from: transaction completion rate, dispute history, grading accuracy, response time, community vouches
- Displayed prominently on: listing cards (small), listing detail (large), storefront (hero), chat (inline)
- Never hidden. If the score is low, that is information the buyer needs.

**Layer 2 — Transaction Security (Escrow)**
- The escrow progress bar must appear on every active order
- Users should never wonder "where is my money?" — the answer is always visible
- Escrow release only happens on explicit confirmation (not auto-timed — this is the difference from Poshmark's silent 3-day auto-accept)

**Layer 3 — Condition Verification**
- Grade badge on every listing card
- Proof photos (front, back, defect) required at listing stage
- AI condition suggestion helps calibrate seller's own grading
- Dispute resolution compares original listing photos vs. complaint photos side by side

---

## Part 7 — Component Summary

These are reusable components that appear across multiple pages. Build these once.

| Component | Used on |
|---|---|
| `<ListingCard>` | Browse, Storefront, Dashboard, More from Seller |
| `<ConditionBadge>` | Listing card, Listing detail, Create listing |
| `<ModeBadge>` | Listing card, Listing detail |
| `<TrustScorePill>` | Listing card, Listing detail, Storefront, Chat |
| `<EscrowProgressBar>` | Order detail, Vault, Order row cards |
| `<OfferCard>` | Offers inbox, Dashboard |
| `<OrderCard>` | Vault, Dashboard (orders to fulfill) |
| `<SellerMiniPanel>` | Listing detail |
| `<ItemImageBlock>` | Listing detail, Try-on studio, Order detail |
| `<StatusBadge>` | Vault, Dashboard, Admin |
| `<MetricCard>` | Dashboard, Admin overview |
| `<ChatBubble>` | Chat page |

---

## Part 8 — Redesign Order (Recommended Build Sequence)

| Priority | Page | Reason |
|---|---|---|
| 1 | Homepage / Browse | First thing evaluators see |
| 2 | Listing Detail | Most feature-rich, most demo-able |
| 3 | Seller Dashboard | Shows the "seller side" to evaluators |
| 4 | Orders / Vault | Shows escrow working |
| 5 | Try-On Studio | Unique AI feature, high visual impact |
| 6 | Offers Inbox | Negotiation flow |
| 7 | Swap Page | Smart Swap Engine |
| 8 | Rental Booking | Rental flow |
| 9 | Storefront | Trust layer |
| 10 | Admin Panel | Dispute resolution |
| 11 | Create Listing | Listing creation form |
| 12 | Chat | Real-time messaging |
| 13 | Login / Register | Auth pages |
| 14 | Profile | Settings |
| 15 | Style Quiz | Onboarding personalisation |

---

## Part 9 — What NOT to Put on Each Page

| Page | Do NOT include |
|---|---|
| Homepage | Feature explanations, admin info, escrow how-it-works essay |
| Listing Detail | Unrelated listings not from the same seller |
| Dashboard | Buyer-side information (they are in seller mode here) |
| Vault | Transaction options (offer, swap) — just track, don't sell |
| Storefront | Edit/settings controls — those are on `/profile` only |
| Admin | Customer-facing promotional copy |
| Any page | The words "demo", "dummy", "test", "project", "v1" |

---

*End of document. Total pages specified: 16. Total flows documented: 4. Total components: 14.*
