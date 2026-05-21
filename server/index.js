import compression from 'compression';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { startMeetupGraceJob } from './jobs/meetupGrace.js';
import { startReturnWindowReleaseJob } from './jobs/returnWindowRelease.js';
import { errorHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/admin.js';
import analyticsRoutes from './routes/analytics.js';
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import deliveryRoutes from './routes/delivery.js';
import disputeRoutes from './routes/dispute.js';
import listingRoutes from './routes/listings.js';
import meetupRoutes from './routes/meetup.js';
import notificationRoutes from './routes/notifications.js';
import offerRoutes from './routes/offers.js';
import rentalRoutes from './routes/rental.js';
import razorpayWebhookRoutes from './routes/razorpayWebhook.js';
import storefrontRoutes from './routes/storefront.js';
import swapRoutes from './routes/swap.js';
import transactionRoutes from './routes/transactions.js';
import tryonRoutes from './routes/tryon.js';
import uploadRoutes from './routes/uploads.js';
import userPhotoRoutes from './routes/userPhotos.js';
import vaultRoutes from './routes/vault.js';
import vouchRoutes from './routes/vouches.js';
import wishlistRoutes from './routes/wishlist.js';

dotenv.config({ path: resolve(dirname(fileURLToPath(import.meta.url)), '.env') });
dotenv.config();

const app = express();

const parseOrigins = (value = '') => value
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const allowedOrigins = new Set([
  ...parseOrigins(process.env.FRONTEND_URL),
  ...parseOrigins(process.env.CORS_ORIGINS),
  'http://localhost:3000',
  'http://127.0.0.1:3000'
].filter(Boolean));

app.use(helmet());
app.use(compression());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      callback(null, true);
      return;
    }
    callback(new Error(`CORS origin not allowed: ${origin}`));
  },
  credentials: true
}));
app.use('/api/webhooks/razorpay', express.raw({ type: 'application/json', limit: '2mb' }), razorpayWebhookRoutes);
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => {
  res.json({ data: { status: 'ok', service: 'thriftloop-api' }, error: null });
});

app.use('/api/auth', authRoutes);
app.use('/api/user-photos', userPhotoRoutes);
app.use('/api/vault', vaultRoutes);
app.use('/api/storefront', storefrontRoutes);
app.use('/api/vouches', vouchRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/meetup', meetupRoutes);
app.use('/api/delivery', deliveryRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/swap', swapRoutes);
app.use('/api/tryon', tryonRoutes);
app.use('/api/rental', rentalRoutes);
app.use('/api/dispute', disputeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/offers', offerRoutes);
app.use('/api/admin', adminRoutes);

app.use((req, res) => {
  res.status(404).json({ data: null, error: { message: `Route ${req.method} ${req.path} not found` } });
});

app.use(errorHandler);

const port = process.env.PORT || 5000;
app.listen(port, () => {
  console.log(`ThriftLoop API running on port ${port}`);
  startMeetupGraceJob();
  startReturnWindowReleaseJob();
});
