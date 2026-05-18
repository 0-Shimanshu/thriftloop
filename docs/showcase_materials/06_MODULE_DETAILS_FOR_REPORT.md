# Module Details For Report

## Authentication Module

Handles registration, login, session tracking, OAuth callback, and profile loading. Supabase Auth manages credentials and JWT sessions. The backend verifies tokens before protected operations.

## User And Profile Module

Stores name, avatar, bio, locality, trust score, style preferences, saved body photos, and public storefront information.

## Listings Module

Handles creation, validation, image uploads, status transitions, search, filtering, view counts, delist/relist/remove, and seller ownership.

## Transaction Module

Tracks buy, swap, and rental-related orders. It separates transaction status from escrow status so handoff, refund, release, and dispute states can be shown accurately.

## Rental Module

Uses seller approval before payment so buyers do not pay before the seller confirms availability.

## Swap Module

Supports item-to-item exchange with automatic value gap and deposit calculation.

## Chat Module

Creates conversations between buyer and seller around listings. It supports message sending and conversation-based UI.

## Dispute Module

Allows proof-based dispute filing with evidence images, reason, requested outcome, and admin resolution.

## Admin Module

Gives admin a command center to manage platform health, disputes, users, listings, and order issues.

## Analytics Module

Includes seller dashboard metrics, listing performance, sustainability totals, and trust-score signals.
