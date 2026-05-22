export const tryOnToastMessage = (result) => {
  if (result?.cached) return 'Loaded cached try-on';
  if (result?.provider_error && /429/.test(result.provider_error)) return 'Try-on API limit reached; showing preview mode';
  if (result?.preview_only) return 'Provider unavailable; showing preview mode';
  if (result?.transient) return 'Preview generated; history save needs database policy';
  if (result?.provider?.includes('fallback')) return 'Try-on preview generated';
  if (result?.is_mock) return 'Try-on preview generated';
  return 'Try-on generated';
};

export const tryOnBadges = (result) => {
  if (!result?.result_url) return [];
  const badges = [];
  if (result.cached) badges.push({ label: 'Loaded from cache', tone: '' });
  if (result.provider_error && /429/.test(result.provider_error)) badges.push({ label: 'API limit reached', tone: 'warning' });
  else if (result.provider_error) badges.push({ label: 'Provider fallback', tone: 'warning' });
  if (result.transient) badges.push({ label: 'Preview not saved', tone: 'warning' });
  if (result.provider?.includes('fallback')) badges.push({ label: 'Preview mode', tone: 'warning' });
  else if (result.is_mock) badges.push({ label: 'Preview mode', tone: 'warning' });
  if (result.provider && !result.is_mock) badges.push({ label: `${result.provider} result`, tone: 'good' });
  return badges;
};

export const tryOnErrorMessage = (error, selectedPhoto) => {
  const message = error?.response?.data?.error?.message || error?.message || '';
  if (/saved try-on photo|could not load saved photo/i.test(message)) {
    return 'That saved photo is no longer available. Upload a fresh photo and try again.';
  }
  if (/listing image not found/i.test(message)) {
    return 'This listing does not have a usable product photo for try-on.';
  }
  if (/choose or upload/i.test(message)) {
    return 'Choose a saved photo or upload one before generating a fit.';
  }
  if (selectedPhoto?.type === 'saved' && /400/.test(message)) {
    return 'The saved photo could not be loaded. Upload a fresh photo and try again.';
  }
  return message || 'Try-on failed';
};
