export const listingModeError = (modes = []) => (
  Array.isArray(modes) && modes.length > 0 ? '' : 'Select at least one listing mode'
);
