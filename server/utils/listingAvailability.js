export const LISTING_AVAILABILITY_MODES = ['buy', 'swap', 'rental'];

const toMode = (mode) => String(mode || '').trim().toLowerCase();

export const normalizeAvailableFor = (availableFor) => {
  if (!Array.isArray(availableFor)) return [];
  const seen = new Set();
  const modes = [];

  for (const item of availableFor) {
    const mode = toMode(item);
    if (!mode || seen.has(mode)) continue;
    seen.add(mode);
    modes.push(mode);
  }

  return modes;
};

export const validateAvailableFor = (availableFor) => {
  const modes = normalizeAvailableFor(availableFor);
  if (!modes.length) {
    return { ok: false, message: 'Select at least one listing mode', modes };
  }

  const invalidModes = modes.filter((mode) => !LISTING_AVAILABILITY_MODES.includes(mode));
  if (invalidModes.length) {
    return {
      ok: false,
      message: `Invalid listing mode: ${invalidModes.join(', ')}`,
      modes
    };
  }

  return { ok: true, modes };
};

export const requiresRentalPricing = (availableFor) => normalizeAvailableFor(availableFor).includes('rental');

export const hasValidRentalPricing = ({ pricePerDay, deposit }) => Number(pricePerDay) > 0 && Number(deposit) > 0;
