export const CATEGORY_PRICE_DEFAULTS = {
  tops: { min: 250, avg: 550, max: 950 },
  bottoms: { min: 400, avg: 850, max: 1500 },
  dress: { min: 650, avg: 1300, max: 2400 },
  outerwear: { min: 850, avg: 1700, max: 3200 },
  footwear: { min: 500, avg: 1100, max: 2200 },
  accessories: { min: 150, avg: 400, max: 900 }
};

export const CONDITION_MULTIPLIERS = {
  A: 1.2,
  B: 1,
  C: 0.75,
  D: 0.5
};

const quantile = (sorted, q) => {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] === undefined) return sorted[base];
  return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
};

const roundPrice = (value) => Math.max(1, Math.round(Number(value || 0)));

const currentPricePosition = (currentPrice, suggestion) => {
  const price = Number(currentPrice);
  if (!Number.isFinite(price) || price <= 0) return 'unset';
  if (price < suggestion.min) return 'below_range';
  if (price > suggestion.max) return 'above_range';
  return 'within_range';
};

export const buildPriceSuggestion = ({ category, condition, prices = [], currentPrice }) => {
  const defaults = CATEGORY_PRICE_DEFAULTS[category];
  const multiplier = CONDITION_MULTIPLIERS[condition];
  if (!defaults || !multiplier) return null;

  const cleanPrices = prices
    .map((price) => Number(price))
    .filter((price) => Number.isFinite(price) && price > 0)
    .sort((a, b) => a - b);

  const base = cleanPrices.length >= 3
    ? {
        min: quantile(cleanPrices, 0.25),
        avg: cleanPrices.reduce((sum, value) => sum + value, 0) / cleanPrices.length,
        max: quantile(cleanPrices, 0.75)
      }
    : defaults;

  const suggestion = {
    min: roundPrice(base.min * multiplier),
    avg: roundPrice(base.avg * multiplier),
    max: roundPrice(base.max * multiplier)
  };

  if (suggestion.min > suggestion.avg) suggestion.min = suggestion.avg;
  if (suggestion.max < suggestion.avg) suggestion.max = suggestion.avg;

  return {
    based_on: cleanPrices.length >= 3 ? 'historical_sales' : 'category_defaults',
    sample_size: cleanPrices.length,
    condition_multiplier: multiplier,
    suggestion,
    current_price_position: currentPricePosition(currentPrice, suggestion)
  };
};

