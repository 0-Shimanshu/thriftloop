# Project Synopsis Content

## Project Title

ThriftLoop - AI-Powered Thrift Marketplace

## Abstract

ThriftLoop is a full-stack web application designed to make second-hand fashion safer, more useful, and more engaging. The platform allows users to browse pre-loved clothing, create listings with proof photos, buy items through escrow-style order tracking, negotiate offers, propose swaps, rent clothing, chat with sellers, use virtual try-on, and file disputes with evidence when an item does not match the listing.

The project uses React and Vite for the frontend, Node.js and Express for the backend, and Supabase for authentication, PostgreSQL database, storage, realtime events, and row-level security. The application also includes integration layers for Razorpay payments, Shiprocket delivery, and virtual try-on providers. For demonstration reliability, payment and logistics can run in safe demo modes without creating real orders.

## Problem Statement

Informal thrift selling often happens through social media or messaging apps. These channels usually lack structured proof, payment protection, proper search, trust score, dispute handling, and organized seller tools. Buyers may not know whether an item is authentic or in the claimed condition, while sellers may struggle to coordinate payments, delivery, and conversations.

ThriftLoop solves this by creating a structured marketplace workflow with listing proof, escrow-style states, QR-based handoff, dispute evidence, and buyer-seller communication.

## Objectives

- Build a complete thrift marketplace web application.
- Allow users to buy, sell, swap, and rent clothing.
- Use Supabase Auth for secure authentication.
- Store user, listing, transaction, chat, and dispute data in PostgreSQL.
- Enforce a three-photo listing proof rule.
- Provide seller analytics and admin controls.
- Support escrow-style transaction tracking.
- Provide virtual try-on using saved body photos and provider abstraction.
- Provide realistic seed data for demonstration.
- Keep the system deployable with env examples, migrations, and tests.

## Scope

Included:

- Marketplace discovery
- Listing creation and lifecycle
- Wishlist
- Offers
- Buy flow
- Rental request and approval
- Swap proposal and value gap
- Chat
- Order/escrow tracking
- Disputes
- Admin command center
- Seller workspace
- Realistic dataset

Not production-complete:

- Real seller payout settlement
- Fully automated logistics pickup
- Camera QR scanning
- Production-grade fraud detection
- Native mobile app
