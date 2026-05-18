# Project Overview And Objectives

## Overview

ThriftLoop is a marketplace for pre-loved clothing. It gives buyers a safer way to discover and purchase used fashion, while giving sellers proper tools to list items, manage orders, respond to offers, and track performance.

The project is built as a modern full-stack system:

- React frontend for user interface
- Express backend for APIs and business rules
- Supabase for database, auth, storage, realtime, and RLS
- Razorpay service layer for payment workflow
- Shiprocket service layer for delivery workflow
- Virtual try-on provider abstraction

## User Roles

| Role | Description |
| --- | --- |
| Guest | Can browse public listings. |
| User as Buyer | Can buy, rent, wishlist, chat, offer, swap, try on, and dispute. |
| User as Seller | Can list items, accept offers, approve rentals, manage orders, and view analytics. |
| Admin | Can review disputes, users, listings, no-shows, and platform activity. |

## Main Objectives

1. Create a working marketplace, not just a static showcase.
2. Keep features separated into proper pages and workflows.
3. Use realistic images and dataset so the demo feels real.
4. Make sensitive actions server-controlled.
5. Use database migrations so the project can be recreated.
6. Use tests for important business rules.
7. Keep external APIs configurable through environment variables.

## Expected Outcome

The final system demonstrates a realistic second-hand fashion platform with safe transactions, proof-based listings, smart negotiation, virtual try-on, and a complete admin/seller workflow.
