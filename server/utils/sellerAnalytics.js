const roundOne = (value) => Math.round(value * 10) / 10;

const daysBetween = (start, end) => {
  if (!start || !end) return null;
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs < startMs) return null;
  return (endMs - startMs) / (24 * 60 * 60 * 1000);
};

export const buildSellerAnalytics = ({ listings = [], transactions = [], disputes = [] } = {}) => {
  const active = listings.filter((item) => item.status === 'active');
  const sold = listings.filter((item) => item.status === 'sold');
  const completed = transactions.filter((txn) => txn.status === 'completed');
  const revenue = completed.reduce((sum, txn) => sum + Number(txn.amount || 0), 0);
  const totalViews = listings.reduce((sum, item) => sum + Number(item.views || 0), 0);
  const totalSaves = listings.reduce((sum, item) => sum + Number(item.saves || 0), 0);

  const categoryBreakdown = listings.reduce((acc, listing) => ({
    ...acc,
    [listing.category]: (acc[listing.category] || 0) + 1
  }), {});

  const daysToSell = completed
    .map((txn) => daysBetween(txn.listing?.created_at, txn.completed_at))
    .filter((value) => value !== null);

  const topListing = [...listings].sort((a, b) => (
    (Number(b.views || 0) + Number(b.saves || 0) * 2)
    - (Number(a.views || 0) + Number(a.saves || 0) * 2)
  ))[0] || null;

  return {
    summary: {
      active_listings: active.length,
      sold_listings: sold.length,
      total_revenue: revenue,
      conversion_rate: active.length + sold.length ? roundOne((sold.length / (active.length + sold.length)) * 100) : 0,
      total_views: totalViews,
      total_saves: totalSaves,
      avg_days_to_sell: daysToSell.length ? roundOne(daysToSell.reduce((sum, value) => sum + value, 0) / daysToSell.length) : 0,
      open_disputes: disputes.length
    },
    top_listing: topListing,
    category_breakdown: categoryBreakdown,
    category_breakdown_items: Object.entries(categoryBreakdown)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category))
  };
};
