import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSellerAnalytics } from '../utils/sellerAnalytics.js';

test('seller analytics calculates conversion, revenue, timing, and top listing', () => {
  const analytics = buildSellerAnalytics({
    listings: [
      { id: 'a', status: 'active', category: 'tops', views: 10, saves: 4 },
      { id: 'b', status: 'sold', category: 'tops', views: 7, saves: 8 },
      { id: 'c', status: 'sold', category: 'dress', views: 20, saves: 1 }
    ],
    transactions: [
      {
        status: 'completed',
        amount: 500,
        completed_at: '2026-05-12T00:00:00.000Z',
        listing: { created_at: '2026-05-10T00:00:00.000Z' }
      },
      {
        status: 'completed',
        amount: 700,
        completed_at: '2026-05-16T00:00:00.000Z',
        listing: { created_at: '2026-05-10T00:00:00.000Z' }
      }
    ],
    disputes: [{ id: 'd1' }]
  });

  assert.equal(analytics.summary.total_revenue, 1200);
  assert.equal(analytics.summary.conversion_rate, 66.7);
  assert.equal(analytics.summary.avg_days_to_sell, 4);
  assert.equal(analytics.summary.open_disputes, 1);
  assert.equal(analytics.top_listing.id, 'b');
  assert.deepEqual(analytics.category_breakdown, { tops: 2, dress: 1 });
});
